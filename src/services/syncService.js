import { supabase } from '@/integrations/supabase/client';
import db from './db';

/**
 * Cross-tab lock wrapper. Uses the Web Locks API when available so only one
 * tab drains sync_queue at a time. Falls back to an in-page promise chain
 * when navigator.locks is not supported (older browsers / some WebViews).
 *
 * Phase 0 guardrail — prevents two tabs from double-inserting the same
 * queued mutation into Supabase.
 */
const SYNC_LOCK_NAME = 'lookuppay-sync';
let _fallbackLockChain = Promise.resolve();

async function withSyncLock(fn) {
  if (typeof navigator !== 'undefined' && navigator.locks && navigator.locks.request) {
    return navigator.locks.request(SYNC_LOCK_NAME, { mode: 'exclusive' }, async () => {
      console.log('[sync] acquired cross-tab lock');
      try {
        return await fn();
      } finally {
        console.log('[sync] released cross-tab lock');
      }
    });
  }
  // Fallback: serialize within this tab only.
  console.warn('[sync] navigator.locks unavailable — using in-tab fallback lock');
  const run = _fallbackLockChain.then(() => fn(), () => fn());
  _fallbackLockChain = run.catch(() => {});
  return run;
}

export class SyncService {
  async getSyncStatus(enterpriseId) {
    try {
      // Clean up any stale sync records for unsupported tables
      const supportedTables = ['products', 'customers', 'receipts', 'invoices', 'enterprises', 'expenses', 'staff_members'];
      const staleItems = await db.sync_queue
        .filter(item => !supportedTables.includes(item.table_name))
        .toArray();

      if (staleItems.length > 0) {
        await db.sync_queue.bulkDelete(staleItems.map(item => item.id));
      }

      const pendingCount = await db.sync_queue.count();
      const lastSyncSetting = await db.app_settings.get('last_sync');

      // Fallback: if we don't have a local last_sync yet (e.g. the app just
      // pulled on login but never pushed), use the enterprise row's
      // last_sync_at that was populated by pullRemoteChanges. This keeps a
      // single, truthful source of state instead of two clocks that can
      // disagree.
      let lastSyncAt = lastSyncSetting?.value || null;
      if (!lastSyncAt && enterpriseId) {
        try {
          const ent = await db.enterprises.get(enterpriseId);
          if (ent?.last_sync_at) lastSyncAt = ent.last_sync_at;
        } catch (_) {}
      }

      if (pendingCount > 0) {
        // Phase 0 diagnostic: surface exactly what is stuck so we can see it
        // in the console instead of guessing from a bare count.
        const stuck = await db.sync_queue.toArray();
        console.warn(
          `[sync] ${pendingCount} pending item(s) in queue:`,
          stuck.map((it) => ({
            id: it.id,
            table: it.table_name,
            op: it.operation,
            record_id: it.record_id,
            created_at: it.created_at,
            data_keys: it.data ? Object.keys(it.data) : null,
          })),
        );
      }

      return {
        pending_changes: pendingCount,
        last_sync_at: lastSyncAt,
        is_synced: pendingCount === 0
      };
    } catch (error) {
      console.error('Error getting sync status:', error);
      return {
        pending_changes: 0,
        last_sync_at: null,
        is_synced: true
      };
    }
  }

  /**
   * Transactionally enqueue a local write. Callers should use this instead of
   * writing to a Dexie table and then appending to sync_queue in two separate
   * awaits — a crash between the two would either lose the write or produce
   * a duplicate on retry.
   *
   * @param {string} table      Dexie table name (must be in the schema)
   * @param {'create'|'update'|'delete'} operation
   * @param {object} record     Full record (for create/update) or { id } (for delete)
   */
  async enqueueWrite(table, operation, record) {
    if (!db[table]) {
      throw new Error(`enqueueWrite: unknown table "${table}"`);
    }
    const recordId = record?.id;
    if (!recordId) {
      throw new Error(`enqueueWrite: record.id is required for ${table} ${operation}`);
    }

    return db.transaction('rw', db[table], db.sync_queue, async () => {
      if (operation === 'delete') {
        await db[table].delete(recordId);
      } else {
        await db[table].put(record);
      }
      await db.sync_queue.add({
        table_name: table,
        record_id: recordId,
        operation,
        data: operation === 'delete' ? { id: recordId } : record,
        created_at: new Date().toISOString(),
      });
      console.log(`[sync] enqueued ${operation} on ${table} (${recordId})`);
    });
  }

  async syncToCloud(enterpriseId) {
    // Serialize across tabs so we never drain the queue twice concurrently.
    return withSyncLock(() => this._syncToCloudInner(enterpriseId));
  }

  async _syncToCloudInner(enterpriseId) {
    try {
      // Verify user is authenticated
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError || !user) {
        throw new Error('Authentication required to sync data');
      }

      // Verify user owns this enterprise
      if (user.id !== enterpriseId) {
        throw new Error('Unauthorized: Cannot sync another user\'s data');
      }

      // Get pending changes
      const pendingChanges = await db.sync_queue.toArray();
      
      console.log(`[sync] draining queue: ${pendingChanges.length} pending`, pendingChanges);

      // Group changes by table
      const groupedChanges = {};
      pendingChanges.forEach(change => {
        if (!groupedChanges[change.table_name]) {
          groupedChanges[change.table_name] = [];
        }
        groupedChanges[change.table_name].push(change);
      });

      const results = { synced: 0, conflicts: [], errors: [] };

      // Process each table's changes
      for (const [table, changes] of Object.entries(groupedChanges)) {
        for (const change of changes) {
          try {
            let syncSuccess = false;

            if (change.operation === 'create') {
              // Prepare data for insert (convert dates to ISO strings)
              const insertData = { ...change.data };
              if (insertData.created_at instanceof Date) insertData.created_at = insertData.created_at.toISOString();
              if (insertData.updated_at instanceof Date) insertData.updated_at = insertData.updated_at.toISOString();
              if (insertData.synced_at  instanceof Date) insertData.synced_at  = insertData.synced_at.toISOString();

              // Use upsert for enterprises (may already exist from signup)
              const isEnterprise = table === 'enterprises';
              const { error } = isEnterprise
                ? await supabase.from(table).upsert(insertData, { onConflict: 'id' })
                : await supabase.from(table).insert(insertData);

              if (error) {
                if (error.code === '23505') {
                  console.log(`Record already exists in ${table}, treating as synced`);
                  syncSuccess = true;
                } else if (error.code === '42P01' || error.message?.includes('does not exist')) {
                  console.info(`[sync] table "${table}" missing — dropping queue item.`);
                  syncSuccess = true;
                } else {
                  throw error;
                }
              } else {
                syncSuccess = true;
              }
            } else if (change.operation === 'update') {
              // Check for conflicts
              const { data: remote, error: fetchError } = await supabase
                .from(table)
                .select('version, updated_at')
                .eq('id', change.record_id)
                .single();

              if (fetchError) {
                if (fetchError.code === 'PGRST116') {
                  // Row not found — still push the update (will upsert below)
                } else if (fetchError.code === '42P01' || fetchError.message?.includes('does not exist')) {
                  console.info(`[sync] table "${table}" missing — skipping update.`);
                  syncSuccess = true;
                  // remove from queue so it doesn't block forever
                } else {
                  throw fetchError;
                }
              }

              if (!syncSuccess && remote && remote.version > (change.data.version || 1)) {
                // Conflict: Remote is newer
                results.conflicts.push({
                  table,
                  id: change.record_id,
                  resolution: 'remote_wins',
                  local_version: change.data.version,
                  remote_version: remote.version
                });
                
                // Pull the remote version to local
                const { data: remoteRecord } = await supabase
                  .from(table)
                  .select('*')
                  .eq('id', change.record_id)
                  .single();
                
                if (remoteRecord) {
                  await db[table].put(remoteRecord);
                }

                // Remove the resolved item from the queue before continuing to
                // the next change. The previous `continue` skipped the delete
                // block below, so any conflict-resolved item stayed queued
                // forever and blocked last_sync_at from ever advancing.
                await db.sync_queue.delete(change.id);
                results.synced++;
                console.log(
                  `[sync] conflict resolved (remote_wins) for ${table} ${change.record_id} — removed from queue`,
                );
                continue;
              }

              if (!syncSuccess) {
                // Prepare data for update
                const updateData = { ...change.data };
                if (updateData.updated_at instanceof Date) {
                  updateData.updated_at = updateData.updated_at.toISOString();
                }

                const { error } = await supabase
                  .from(table)
                  .update(updateData)
                  .eq('id', change.record_id);

                if (error) {
                  if (error.code === '42P01' || error.message?.includes('does not exist')) {
                    console.info(`[sync] table "${table}" missing — skipping update.`);
                  } else {
                    throw error;
                  }
                }
                syncSuccess = true;
              }
            } else if (change.operation === 'delete') {
              const { error } = await supabase
                .from(table)
                .delete()
                .eq('id', change.record_id);
              
              if (error && error.code !== 'PGRST116') {
                // If record doesn't exist, treat as success
                throw error;
              }
              syncSuccess = true;
            }

            // Remove from queue after successful sync
            if (syncSuccess) {
              await db.sync_queue.delete(change.id);
              results.synced++;
              console.log(`✅ Synced ${table} ${change.operation} for record ${change.record_id}`);
            }
          } catch (error) {
            console.error(
              `[sync] ❌ push failed for ${table} ${change.operation} ${change.record_id}:`,
              {
                code: error?.code,
                message: error?.message,
                details: error?.details,
                hint: error?.hint,
                payload_keys: change.data ? Object.keys(change.data) : null,
              },
            );
            results.errors.push({
              table,
              id: change.record_id,
              operation: change.operation,
              error: error.message,
              code: error?.code,
            });
            // Leave in queue for retry
          }
        }
      }
      
      // Verify cleanup
      const remainingItems = await db.sync_queue.toArray();
      console.log(`[sync] queue after push: ${remainingItems.length} remaining`, remainingItems);

      // Pull remote changes
      let pullOk = true;
      try {
        await this.pullRemoteChanges(enterpriseId);
      } catch (pullErr) {
        pullOk = false;
        results.errors.push({ table: 'pull', id: null, operation: 'pull', error: pullErr.message });
        console.error('[sync] pull phase failed:', pullErr);
      }

      // Phase 0 guardrail: only advance last_sync_at when the whole cycle was clean.
      // Advancing on partial failures masks stuck queue items and — once we move to
      // incremental pulls in Phase 3 — would cause us to skip rows we never received.
      const cleanCycle = results.errors.length === 0 && pullOk;
      if (cleanCycle) {
        const now = new Date().toISOString();
        try {
          await supabase.from('enterprises').update({ last_sync_at: now }).eq('id', enterpriseId);
          await db.app_settings.put({ key: 'last_sync', value: now });
        } catch (tsErr) {
          console.warn('[sync] failed to persist last_sync_at:', tsErr);
        }

        try {
          await supabase.from('sync_log').insert({
            enterprise_id: enterpriseId,
            table_name: 'bulk_sync',
            operation: 'sync',
            conflict_resolution: results.conflicts.length > 0 ? 'had_conflicts' : 'clean',
          });
        } catch (logErr) {
          console.warn('[sync] failed to write sync_log:', logErr);
        }
      } else {
        console.warn(
          `[sync] cycle finished with issues — errors=${results.errors.length}, conflicts=${results.conflicts.length}. last_sync_at NOT advanced.`,
        );
      }

      return { 
        success: cleanCycle,
        ...results,
        message: `Synced ${results.synced} changes${results.conflicts.length > 0 ? ` (${results.conflicts.length} conflicts)` : ''}${results.errors.length > 0 ? ` — ${results.errors.length} errors` : ''}`
      };
    } catch (error) {
      console.error('Sync failed:', error);
      throw error;
    }
  }

  async pullRemoteChanges(enterpriseId) {
    try {
      // Core tables — always exist
      const [
        { data: enterprise },
        { data: products },
        { data: customers },
        { data: receipts },
        { data: invoices },
      ] = await Promise.all([
        supabase.from('enterprises').select('*').eq('id', enterpriseId).single(),
        supabase.from('products').select('*').eq('enterprise_id', enterpriseId),
        supabase.from('customers').select('*').eq('enterprise_id', enterpriseId),
        supabase.from('receipts').select('*').eq('enterprise_id', enterpriseId),
        supabase.from('invoices').select('*').eq('enterprise_id', enterpriseId),
      ]);

      if (enterprise)  { await db.enterprises.put(enterprise);        console.log('✅ Enterprise synchronized'); }
      if (products)    { await db.products.bulkPut(products);         console.log(`✅ ${products.length} products`); }
      if (customers)   { await db.customers.bulkPut(customers);       console.log(`✅ ${customers.length} customers`); }
      if (receipts)    { await db.receipts.bulkPut(receipts);         console.log(`✅ ${receipts.length} receipts`); }
      if (invoices)    { await db.invoices.bulkPut(invoices);         console.log(`✅ ${invoices.length} invoices`); }

      // Optional tables — only exist after the feature migration has been run.
      // Each is pulled independently so a missing table never blocks the others.
      await this._pullOptionalTable(enterpriseId, 'expenses',      db.expenses);
      await this._pullOptionalTable(enterpriseId, 'staff_members', db.staff_members);

      console.log('🔄 Remote changes pulled successfully');
    } catch (error) {
      console.error('Error pulling remote changes:', error);
      throw error;
    }
  }

  /**
   * Pull a table that may not exist yet in Supabase (migration pending).
   * Silently skips on 42P01 (table does not exist) or any other error.
   */
  async _pullOptionalTable(enterpriseId, tableName, dexieTable) {
    try {
      const { data, error } = await supabase
        .from(tableName)
        .select('*')
        .eq('enterprise_id', enterpriseId);

      if (error) {
        // 42P01 = relation does not exist — migration not yet applied, skip silently
        if (error.code === '42P01' || error.message?.includes('does not exist')) {
          console.info(`[sync] table "${tableName}" not found in Supabase — run the migration to enable it.`);
        } else {
          console.warn(`[sync] pull warning for "${tableName}":`, error.message);
        }
        return;
      }

      if (data && data.length > 0 && dexieTable) {
        await dexieTable.bulkPut(data);
        console.log(`✅ ${data.length} ${tableName}`);
      }
    } catch (err) {
      console.warn(`[sync] skipping optional table "${tableName}":`, err.message);
    }
  }

  formatLastSync(lastSyncAt) {
    if (!lastSyncAt) return 'Never synced';
    
    const now = new Date();
    const syncDate = new Date(lastSyncAt);
    const diffMs = now - syncDate;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins} min ago`;
    if (diffHours < 24) return `${diffHours} hour${diffHours > 1 ? 's' : ''} ago`;
    if (diffDays < 7) return `${diffDays} day${diffDays > 1 ? 's' : ''} ago`;
    
    return syncDate.toLocaleDateString();
  }
}

export const syncService = new SyncService();

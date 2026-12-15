import { syncService } from './syncService';
import db from './db';
import { supabase } from '@/integrations/supabase/client';

/**
 * Background sync service that automatically syncs when device comes online
 */
class BackgroundSyncService {
  constructor() {
    this.isInitialized = false;
    this.isSyncing = false;
    this.enterpriseId = null;
    this.onSyncCallback = null;
  }

  /**
   * Initialize the background sync service
   * @param {string} enterpriseId - The enterprise ID to sync for
   * @param {Function} onSync - Callback function for sync events (success, error, start)
   */
  async initialize(enterpriseId, onSync) {
    if (this.isInitialized) {
      console.log('Background sync already initialized');
      return;
    }

    this.enterpriseId = enterpriseId;
    this.onSyncCallback = onSync;

    // Listen for online event
    window.addEventListener('online', this.handleOnline);
    
    // Listen for offline event
    window.addEventListener('offline', this.handleOffline);

    // Check if there are pending changes on initialization
    await this.checkPendingChanges();

    this.isInitialized = true;
    console.log('Background sync service initialized');
  }

  handleOnline = async () => {
    console.log('Device came online - checking for pending sync');
    
    if (this.onSyncCallback) {
      this.onSyncCallback({ type: 'online' });
    }

    // Wait a bit for connection to stabilize
    await new Promise(resolve => setTimeout(resolve, 1000));

    await this.performAutoSync();
  };

  handleOffline = () => {
    console.log('Device went offline');
    
    if (this.onSyncCallback) {
      this.onSyncCallback({ type: 'offline' });
    }
  };

  async checkPendingChanges() {
    try {
      const pendingCount = await db.sync_queue.count();
      
      if (pendingCount > 0) {
        console.log(`Found ${pendingCount} pending changes`);
        
        if (this.onSyncCallback) {
          this.onSyncCallback({ 
            type: 'pending', 
            count: pendingCount 
          });
        }

        // Only trigger auto-sync if online (don't trigger on initialization)
        // This prevents the loop on page load
      }
    } catch (error) {
      console.error('Error checking pending changes:', error);
    }
  }

  async performAutoSync() {
    if (this.isSyncing) {
      console.log('Sync already in progress, skipping');
      return null;
    }

    if (!this.enterpriseId) {
      console.warn('No enterprise ID set for background sync');
      return null;
    }

    try {
      // Check if user is still authenticated
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      
      if (authError || !user) {
        console.log('User not authenticated, skipping auto-sync');
        return null;
      }

      const pendingCount = await db.sync_queue.count();

      this.isSyncing = true;
      
      if (this.onSyncCallback) {
        this.onSyncCallback({ 
          type: 'start', 
          count: pendingCount 
        });
      }

      console.log(`Auto-syncing ${pendingCount} pending changes...`);
      
      const result = await syncService.syncToCloud(this.enterpriseId);
      
      if (this.onSyncCallback) {
        this.onSyncCallback({ 
          type: 'success', 
          result 
        });
      }

      console.log('Auto-sync completed successfully:', result);
      return result;
    } catch (error) {
      console.error('Auto-sync failed:', error);
      
      if (this.onSyncCallback) {
        this.onSyncCallback({ 
          type: 'error', 
          error: error.message 
        });
      }

      throw error;
    } finally {
      this.isSyncing = false;
    }
  }
 
  /**
   * Manually trigger a sync (can be called from UI)
   */
  async triggerSync() {
    if (!navigator.onLine) {
      throw new Error('Cannot sync while offline');
    }

    return this.performAutoSync();
  }

  /**
   * Cleanup and remove event listeners
   */
  cleanup() {
    window.removeEventListener('online', this.handleOnline);
    window.removeEventListener('offline', this.handleOffline);
    this.isInitialized = false;
    this.enterpriseId = null;
    this.onSyncCallback = null;
    console.log('Background sync service cleaned up');
  }

  /**
   * Update the enterprise ID (useful when user switches accounts)
   */
  updateEnterpriseId(enterpriseId) {
    this.enterpriseId = enterpriseId;
  }
}

export const backgroundSyncService = new BackgroundSyncService();

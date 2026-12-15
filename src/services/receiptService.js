import { v4 as uuidv4 } from 'uuid';
import { supabase } from '@/integrations/supabase/client';
import db from '@/services/db';
import { queryOptimizer } from '@/services/queryOptimizer';
import { generateReceiptNumber } from '@/utils/numberGenerator';

/**
 * Single authoritative inventory + receipt workflow.
 *
 * This is the ONLY place in the app allowed to:
 *   - validate stock availability
 *   - create a receipt record
 *   - deduct inventory
 *   - update customer purchase statistics
 *   - enqueue the resulting sync operations
 *
 * Callers: CreateReceipt (direct sale) and InvoiceList (invoice -> receipt).
 */

export class InsufficientStockError extends Error {
  constructor(message) {
    super(message);
    this.name = 'InsufficientStockError';
  }
}

/**
 * @param {object} params
 * @param {object} params.enterprise            Current enterprise (needs .id)
 * @param {Array}  params.items                 [{ product_id, name, qty, price, subtotal }]
 * @param {object} params.paymentMethod         { type, provider, account }
 * @param {object} [params.customer]            { id?, name?, phone? } phone must already be normalized
 * @param {object} [params.totals]              { subtotal, tax, discount, total_amount }
 * @param {object} [params.invoice]             Invoice being converted (marks it confirmed)
 * @returns {Promise<{ receipt: object, queuedOps: Array }>}
 */
export async function processReceipt({
  enterprise,
  items,
  paymentMethod,
  customer = null,
  totals = null,
  invoice = null,
}) {
  if (!enterprise?.id) throw new Error('Enterprise is required');
  if (!items || items.length === 0) throw new Error('At least one item is required');
  if (!paymentMethod) throw new Error('A payment method is required');

  const receiptNumber = await generateReceiptNumber(enterprise.id);
  const receiptId = uuidv4();

  const receiptItems = items.map((item) => ({
    product_id: item.product_id,
    name: item.name,
    qty: item.qty,
    price: item.price,
    subtotal: item.subtotal ?? item.price * item.qty,
  }));

  const computedSubtotal = receiptItems.reduce((sum, i) => sum + i.subtotal, 0);
  const subtotal = totals?.subtotal ?? computedSubtotal;
  const tax = totals?.tax ?? 0;
  const discount = totals?.discount ?? 0;
  const totalAmount = totals?.total_amount ?? subtotal + tax - discount;

  const paymentLabel =
    paymentMethod.label ||
    `${paymentMethod.provider || ''}${paymentMethod.account ? ` ${paymentMethod.account}` : ''}`.trim();

  let receipt = null;
  const queuedOps = [];

  const tables = [db.products, db.receipts, db.customers, db.sync_queue];
  if (invoice) tables.push(db.invoices);

  await db.transaction('rw', tables, async () => {
    const enqueue = async (table_name, record_id, operation, data) => {
      const queueId = await db.sync_queue.add({
        table_name,
        record_id,
        operation,
        data,
        created_at: new Date(),
      });
      queuedOps.push({ queueId, table_name, record_id, operation, data });
    };

    // 1. Validate stock for every item against the latest local values.
    const productUpdates = [];
    const insufficient = [];

    for (const item of receiptItems) {
      const product = await db.products.get(item.product_id);
      const available = product?.stock_quantity ?? 0;

      if (!product || !product.is_active) {
        insufficient.push(`${item.name} is no longer available`);
        continue;
      }

      if (item.qty > available) {
        insufficient.push(
          `Insufficient stock for ${product.name}.\nRequested: ${item.qty}\nAvailable: ${available}`
        );
        continue;
      }

      productUpdates.push({
        id: item.product_id,
        stock_quantity: available - item.qty,
        updated_at: new Date(),
        version: (product.version ?? 0) + 1,
      });
    }

    if (insufficient.length > 0) {
      throw new InsufficientStockError(insufficient.join('\n\n'));
    }

    // 2. Resolve / create the customer.
    let customerId = customer?.id ?? null;
    const customerPhone = customer?.phone ?? null;

    if (!customerId && customerPhone) {
      let existing = await db.customers.where('phone_number').equals(customerPhone).first();

      if (!existing) {
        existing = {
          id: uuidv4(),
          enterprise_id: enterprise.id,
          phone_number: customerPhone,
          name: customer?.name || 'Unknown',
          total_purchases_count: 0,
          total_purchases_amount: 0,
          first_seen_at: new Date(),
          last_seen_at: new Date(),
          version: 1,
          created_at: new Date(),
          updated_at: new Date(),
        };
        await db.customers.add(existing);
        await enqueue('customers', existing.id, 'create', existing);
      } else {
        const updateData = {
          last_seen_at: new Date(),
          updated_at: new Date(),
          version: (existing.version ?? 0) + 1,
        };
        await db.customers.update(existing.id, updateData);
        await enqueue('customers', existing.id, 'update', updateData);
      }
      customerId = existing.id;
    }

    // 3. Create the receipt.
    const publicToken = Math.random().toString(36).substring(2, 10) + Math.random().toString(36).substring(2, 10);
    receipt = {
      id: receiptId,
      enterprise_id: enterprise.id,
      receipt_number: receiptNumber,
      customer_id: customerId,
      customer_name: customer?.name || null,
      customer_phone: customerPhone,
      items: receiptItems,
      subtotal,
      tax,
      discount,
      total_amount: totalAmount,
      payment_method_type: paymentMethod.type,
      payment_method_label: paymentLabel,
      status: 'completed',
      public_token: publicToken,
      created_at: new Date(),
      updated_at: new Date(),
      version: 1,
    };

    await db.receipts.add(receipt);
    await enqueue('receipts', receiptId, 'create', receipt);

    // 4. Deduct inventory.
    for (const update of productUpdates) {
      await db.products.update(update.id, {
        stock_quantity: update.stock_quantity,
        updated_at: update.updated_at,
        version: update.version,
      });
      await enqueue('products', update.id, 'update', {
        stock_quantity: update.stock_quantity,
        version: update.version,
      });
    }

    // 5. Update customer statistics.
    if (customerId) {
      const current = await db.customers.get(customerId);
      if (current) {
        const newStats = {
          total_purchases_count: (current.total_purchases_count ?? 0) + 1,
          total_purchases_amount: (current.total_purchases_amount ?? 0) + totalAmount,
          last_seen_at: new Date(),
          updated_at: new Date(),
          version: (current.version ?? 0) + 1,
        };
        await db.customers.update(customerId, newStats);
        await enqueue('customers', customerId, 'update', newStats);
      }
    }

    // 6. Close out the source invoice, when converting.
    if (invoice) {
      const invoiceUpdate = {
        status: 'confirmed',
        converted_receipt_id: receiptId,
        payment_method_type: paymentMethod.type,
        payment_method_label: paymentLabel,
        updated_at: new Date(),
        version: (invoice.version ?? 0) + 1,
      };
      await db.invoices.update(invoice.id, invoiceUpdate);
      await enqueue('invoices', invoice.id, 'update', invoiceUpdate);
    }
  });

  // 7. Best-effort immediate push; anything left stays in sync_queue for background sync.
  await flushQueuedOps(queuedOps);

  queryOptimizer.invalidate('receipts', enterprise.id);
  queryOptimizer.invalidate('products', enterprise.id);
  queryOptimizer.invalidate('customers', enterprise.id);
  if (invoice) queryOptimizer.invalidate('invoices', enterprise.id);

  return { receipt, queuedOps };
}

const serializeDates = (data) => {
  const payload = { ...data };
  for (const key of Object.keys(payload)) {
    if (payload[key] instanceof Date) payload[key] = payload[key].toISOString();
  }
  return payload;
};

async function flushQueuedOps(queuedOps) {
  for (const op of queuedOps) {
    try {
      let error = null;
      const payload = serializeDates(op.data);

      if (op.operation === 'create') {
        ({ error } = await supabase.from(op.table_name).insert(payload));
      } else if (op.operation === 'update') {
        ({ error } = await supabase.from(op.table_name).update(payload).eq('id', op.record_id));
      }

      if (!error) {
        await db.sync_queue.delete(op.queueId);
      }
    } catch {
      console.log(`Offline mode: ${op.table_name} ${op.operation} will sync later`);
    }
  }
}

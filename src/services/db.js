import Dexie from 'dexie';

export const db = new Dexie('LookupPayDB');

db.version(2).stores({
  enterprises: 'id, phone_number, updated_at',
  products: 'id, enterprise_id, updated_at, is_active, [enterprise_id+is_active], [enterprise_id+updated_at]',
  customers: 'id, enterprise_id, phone_number, last_seen_at, [enterprise_id+phone_number], [enterprise_id+last_seen_at]',
  receipts: 'id, enterprise_id, customer_id, created_at, status, receipt_number, [enterprise_id+created_at], [enterprise_id+status]',
  invoices: 'id, enterprise_id, customer_id, status, created_at, invoice_number, [enterprise_id+status], [enterprise_id+created_at]',
  sync_queue: '++id, table_name, record_id, operation, created_at',
  app_settings: 'key'
});

// Version 3: products get image_url (non-indexed, just stored)
db.version(3).stores({
  enterprises: 'id, phone_number, updated_at',
  products: 'id, enterprise_id, updated_at, is_active, [enterprise_id+is_active], [enterprise_id+updated_at]',
  customers: 'id, enterprise_id, phone_number, last_seen_at, [enterprise_id+phone_number], [enterprise_id+last_seen_at]',
  receipts: 'id, enterprise_id, customer_id, created_at, status, receipt_number, [enterprise_id+created_at], [enterprise_id+status]',
  invoices: 'id, enterprise_id, customer_id, status, created_at, invoice_number, [enterprise_id+status], [enterprise_id+created_at]',
  sync_queue: '++id, table_name, record_id, operation, created_at',
  app_settings: 'key'
});

// Version 4: expenses, staff_members; products gain category; receipts gain public_token
db.version(4).stores({
  enterprises:    'id, phone_number, updated_at',
  products:       'id, enterprise_id, updated_at, is_active, category, [enterprise_id+is_active], [enterprise_id+updated_at], [enterprise_id+category]',
  customers:      'id, enterprise_id, phone_number, last_seen_at, [enterprise_id+phone_number], [enterprise_id+last_seen_at]',
  receipts:       'id, enterprise_id, customer_id, created_at, status, receipt_number, public_token, [enterprise_id+created_at], [enterprise_id+status]',
  invoices:       'id, enterprise_id, customer_id, status, created_at, invoice_number, [enterprise_id+status], [enterprise_id+created_at]',
  expenses:       'id, enterprise_id, expense_date, category, [enterprise_id+expense_date]',
  staff_members:  'id, enterprise_id, user_id, is_active, [enterprise_id+is_active]',
  sync_queue:     '++id, table_name, record_id, operation, created_at',
  app_settings:   'key'
});

// Version 5: directory pivot — products get is_published, images[], whatsapp, phone
db.version(5).stores({
  enterprises:    'id, phone_number, updated_at',
  products:       'id, enterprise_id, updated_at, is_active, is_published, category, [enterprise_id+is_active], [enterprise_id+is_published], [enterprise_id+category]',
  customers:      'id, enterprise_id, phone_number, last_seen_at, [enterprise_id+phone_number], [enterprise_id+last_seen_at]',
  receipts:       'id, enterprise_id, customer_id, created_at, status, receipt_number, public_token, [enterprise_id+created_at], [enterprise_id+status]',
  invoices:       'id, enterprise_id, customer_id, status, created_at, invoice_number, [enterprise_id+status], [enterprise_id+created_at]',
  expenses:       'id, enterprise_id, expense_date, category, [enterprise_id+expense_date]',
  staff_members:  'id, enterprise_id, user_id, is_active, [enterprise_id+is_active]',
  sync_queue:     '++id, table_name, record_id, operation, created_at',
  app_settings:   'key'
});

export default db;

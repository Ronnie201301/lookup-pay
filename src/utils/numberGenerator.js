import { db } from '../services/db';

/**
 * Generate next receipt number for an enterprise
 * @param {string} enterpriseId - Enterprise UUID
 * @returns {Promise<string>} - Receipt number in format "REC-0001"
 */
export async function generateReceiptNumber(enterpriseId) {
  try {
    // Get all receipts for this enterprise, sorted by receipt_number descending
    const receipts = await db.receipts
      .where('enterprise_id')
      .equals(enterpriseId)
      .toArray();
    
    if (receipts.length === 0) {
      return 'REC-0001';
    }
    
    // Extract the highest number
    let maxNumber = 0;
    receipts.forEach(receipt => {
      if (receipt.receipt_number && receipt.receipt_number.startsWith('REC-')) {
        const numStr = receipt.receipt_number.substring(4); // Remove "REC-"
        const num = parseInt(numStr, 10);
        if (!isNaN(num) && num > maxNumber) {
          maxNumber = num;
        }
      }
    });
    
    // Increment and format
    const nextNumber = maxNumber + 1;
    return `REC-${nextNumber.toString().padStart(4, '0')}`;
  } catch (error) {
    console.error('Error generating receipt number:', error);
    return 'REC-0001';
  }
}

/**
 * Generate next invoice number for an enterprise
 * @param {string} enterpriseId - Enterprise UUID
 * @returns {Promise<string>} - Invoice number in format "INV-0001"
 */
export async function generateInvoiceNumber(enterpriseId) {
  try {
    // Get all invoices for this enterprise
    const invoices = await db.invoices
      .where('enterprise_id')
      .equals(enterpriseId)
      .toArray();
    
    if (invoices.length === 0) {
      return 'INV-0001';
    }
    
    // Extract the highest number
    let maxNumber = 0;
    invoices.forEach(invoice => {
      if (invoice.invoice_number && invoice.invoice_number.startsWith('INV-')) {
        const numStr = invoice.invoice_number.substring(4); // Remove "INV-"
        const num = parseInt(numStr, 10);
        if (!isNaN(num) && num > maxNumber) {
          maxNumber = num;
        }
      }
    });
    
    // Increment and format
    const nextNumber = maxNumber + 1;
    return `INV-${nextNumber.toString().padStart(4, '0')}`;
  } catch (error) {
    console.error('Error generating invoice number:', error);
    return 'INV-0001';
  }
}

/**
 * Validate receipt number format
 * @param {string} receiptNumber - Receipt number to validate
 * @returns {boolean} - True if matches pattern "REC-####"
 */
export function isValidReceiptNumber(receiptNumber) {
  if (!receiptNumber || typeof receiptNumber !== 'string') {
    return false;
  }
  
  // Pattern: REC- followed by 4 digits
  const pattern = /^REC-\d{4}$/;
  return pattern.test(receiptNumber);
}

/**
 * Validate invoice number format
 * @param {string} invoiceNumber - Invoice number to validate
 * @returns {boolean} - True if matches pattern "INV-####"
 */
export function isValidInvoiceNumber(invoiceNumber) {
  if (!invoiceNumber || typeof invoiceNumber !== 'string') {
    return false;
  }
  
  // Pattern: INV- followed by 4 digits
  const pattern = /^INV-\d{4}$/;
  return pattern.test(invoiceNumber);
}

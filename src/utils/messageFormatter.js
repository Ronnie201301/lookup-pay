import { formatCurrency } from './currencyUtils';
import { format } from 'date-fns';

/**
 * Format receipt message for WhatsApp
 * @param {Object} receipt - Receipt object with items, totals, payment info
 * @param {Object} enterprise - Enterprise object with business_name
 * @returns {string} - Formatted WhatsApp message
 */
export function formatReceiptMessage(receipt, enterprise) {
  const businessName = enterprise?.business_name || 'LookUp Pay';
  
  // Format items list
  const itemsList = receipt.items
    .map(item => `• ${item.name} x${item.qty} - ${formatCurrency(item.subtotal)}`)
    .join('\n');
  
  // Build message
  const message = `📝 Receipt #${receipt.receipt_number}
${businessName}

${itemsList}

Total: ${formatCurrency(receipt.total_amount)}
Payment: ${receipt.payment_method_label}

Thank you for your business! 🙏`;

  return message;
}

/**
 * Format invoice message for WhatsApp
 * @param {Object} invoice - Invoice object with items, totals, due date
 * @param {Object} enterprise - Enterprise object with business_name and payment_methods_details
 * @returns {string} - Formatted WhatsApp message
 */
export function formatInvoiceMessage(invoice, enterprise) {
  const businessName = enterprise?.business_name || 'LookUp Pay';
  
  // Format items list
  const itemsList = invoice.items
    .map(item => `• ${item.name} x${item.qty} - ${formatCurrency(item.subtotal)}`)
    .join('\n');
  
  // Format due date
  const dueDate = invoice.due_date 
    ? format(new Date(invoice.due_date), 'MMM dd, yyyy')
    : 'Upon receipt';
  
  // Format payment methods from enterprise
  const paymentMethods = enterprise?.payment_methods_details || [];
  const enabledMethods = paymentMethods.filter(method => method.enabled);
  
  const paymentMethodsList = enabledMethods
    .map(method => {
      const provider = method.provider || method.type;
      const account = method.account || '';
      
      if (method.type === 'cash') {
        return '💵 Cash: In person';
      } else if (method.type === 'ecocash' || method.type === 'onemoney') {
        return `📱 ${provider}${account ? ': ' + account : ''}`;
      } else if (method.type === 'bank') {
        return `🏦 ${provider}${account ? ': ' + account : ''}`;
      }
      // Fallback for any other types
      return `${provider}${account ? ': ' + account : ''}`;
    })
    .filter(Boolean)
    .join('\n');
  
  // Build message
  const message = `📄 Invoice #${invoice.invoice_number}
${businessName}
Due: ${dueDate}

${itemsList}

Total: ${formatCurrency(invoice.total_amount)}

💳 Payment Methods:
${paymentMethodsList}

Please pay by due date. Thank you! 🙏`;

  return message;
}

/**
 * Format invoice reminder message for overdue invoices
 * @param {Object} invoice - Invoice object
 * @param {Object} enterprise - Enterprise object with business_name
 * @returns {string} - Formatted reminder message
 */
export function formatInvoiceReminder(invoice, enterprise) {
  const businessName = enterprise?.business_name || 'LookUp Pay';
  
  // Calculate days overdue
  const dueDate = invoice.due_date ? new Date(invoice.due_date) : null;
  const today = new Date();
  const daysOverdue = dueDate 
    ? Math.floor((today - dueDate) / (1000 * 60 * 60 * 24))
    : 0;
  
  const dueDateFormatted = dueDate 
    ? format(dueDate, 'MMM dd, yyyy')
    : 'Not specified';
  
  // Build message
  const message = `⚠️ Payment Reminder
${businessName}

Invoice #${invoice.invoice_number}
Amount Due: ${formatCurrency(invoice.total_amount)}
Due Date: ${dueDateFormatted}
${daysOverdue > 0 ? `Days Overdue: ${daysOverdue}` : ''}

Please process payment at your earliest convenience.

Thank you for your prompt attention! 🙏`;

  return message;
}

/**
 * Open WhatsApp with pre-filled message
 * @param {string} phoneNumber - Phone number in +263 format
 * @param {string} message - Message to send
 * @returns {void}
 */
export function sendWhatsAppMessage(phoneNumber, message) {
  if (!phoneNumber || !message) {
    console.error('Phone number and message are required');
    return;
  }
  
  // Remove + from phone number for WhatsApp URL
  const cleanPhone = phoneNumber.replace('+', '');
  
  // Create WhatsApp URL with pre-filled message
  const whatsappURL = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`;
  
  // Try to open WhatsApp
  try {
    window.open(whatsappURL, '_blank');
  } catch (error) {
    console.error('Error opening WhatsApp:', error);
    
    // Fallback: Copy to clipboard
    try {
      navigator.clipboard.writeText(message);
      alert('Message copied to clipboard! Please paste in WhatsApp manually.');
    } catch (clipboardError) {
      console.error('Could not copy to clipboard:', clipboardError);
      alert('Could not open WhatsApp. Please copy the message manually.');
    }
  }
}

/**
 * Format low stock alert message
 * @param {Array} products - Array of low stock products
 * @param {Object} enterprise - Enterprise object with business_name
 * @returns {string} - Formatted alert message
 */
export function formatLowStockAlert(products, enterprise) {
  const businessName = enterprise?.business_name || 'LookUp Pay';
  
  if (!Array.isArray(products) || products.length === 0) {
    return '';
  }
  
  // Format product list
  const productsList = products
    .map(product => {
      const stockLevel = product.stock_quantity;
      const threshold = product.low_stock_threshold || 5;
      const emoji = stockLevel === 0 ? '❌' : stockLevel <= 3 ? '🔴' : '🟠';
      
      return `${emoji} ${product.name}: ${stockLevel} left (threshold: ${threshold})`;
    })
    .join('\n');
  
  // Build message
  const message = `📦 Low Stock Alert
${businessName}

The following products need restocking:

${productsList}

Please reorder soon to avoid running out of stock.`;

  return message;
}

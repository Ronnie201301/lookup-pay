/**
 * Phone number utilities for Zimbabwe phone numbers
 * Handles formats: 0771234567, 771234567, 263771234567, +263771234567
 */

/**
 * Normalize phone number to +263 format
 * @param {string} phone - Phone number in any Zimbabwe format
 * @returns {string|null} - Normalized phone number or null if invalid
 */
export function normalizePhone(phone) {
  if (!phone) return null;
  
  // Remove all spaces, dashes, parentheses, and non-breaking spaces
  let cleaned = phone.replace(/[\s\-\(\)\u00A0\u202F\u2009]/g, '');
  
  // Remove any leading + sign temporarily
  cleaned = cleaned.replace(/^\+/, '');
  
  // Handle different formats
  if (cleaned.startsWith('263')) {
    // 263771234567 → 771234567
    cleaned = cleaned.substring(3);
  } else if (cleaned.startsWith('0')) {
    // 0771234567 → 771234567
    cleaned = cleaned.substring(1);
  }
  // Now cleaned should be 9 digits starting with 7
  
  // Validate it's exactly 9 digits starting with 7
  if (!/^7\d{8}$/.test(cleaned)) return null;
  
  return '+263' + cleaned;
}

/**
 * Format phone number for display
 * @param {string} phone - Phone number (preferably normalized)
 * @returns {string} - Formatted phone number "077 123 4567"
 */
export function formatPhoneDisplay(phone) {
  if (!phone) return '';
  
  // Normalize first
  const normalized = normalizePhone(phone);
  if (!normalized) return phone;
  
  // Remove +263 prefix and format as 077 123 4567
  const withoutPrefix = normalized.replace('+263', '0');
  
  // Format: 077 123 4567
  if (withoutPrefix.length === 10) {
    return withoutPrefix.replace(/(\d{3})(\d{3})(\d{4})/, '$1 $2 $3');
  }
  
  return withoutPrefix;
}

/**
 * Validate Zimbabwe mobile phone number
 * @param {string} phone - Phone number to validate
 * @returns {boolean} - True if valid Zimbabwe mobile number
 */
export function isValidPhone(phone) {
  if (!phone) return false;
  
  const normalized = normalizePhone(phone);
  if (!normalized) return false;
  
  // Must start with +2637 (Zimbabwe mobile prefix)
  // Valid formats: +26371, +26373, +26377, +26378
  // Length should be +263 + 9 digits = 13 characters
  const phoneRegex = /^\+2637[1378]\d{7}$/;
  
  return phoneRegex.test(normalized);
}

/**
 * Get validation error message for phone number
 * @param {string} phone - Phone number to validate
 * @returns {string|null} - Error message or null if valid
 */
export function getPhoneValidationError(phone) {
  if (!phone || phone.trim() === '') {
    return 'Phone number is required';
  }
  
  const normalized = normalizePhone(phone);
  if (!normalized) {
    return 'Invalid phone number format';
  }
  
  if (!normalized.startsWith('+2637')) {
    return 'Phone number must be a Zimbabwe mobile number (starting with 071, 073, 077, or 078)';
  }
  
  if (normalized.length !== 13) {
    return 'Phone number must be 9 digits after country code';
  }
  
  if (!isValidPhone(phone)) {
    return 'Invalid Zimbabwe mobile number';
  }
  
  return null;
}

/**
 * Compare two phone numbers after normalization
 * @param {string} phone1 - First phone number
 * @param {string} phone2 - Second phone number
 * @returns {boolean} - True if phones match
 */
export function phonesMatch(phone1, phone2) {
  if (!phone1 || !phone2) return false;
  
  const normalized1 = normalizePhone(phone1);
  const normalized2 = normalizePhone(phone2);
  
  if (!normalized1 || !normalized2) return false;
  
  return normalized1 === normalized2;
}

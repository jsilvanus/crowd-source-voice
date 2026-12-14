/**
 * Mask an email address so PII is not exposed on screen by default.
 * Uses a fixed-length placeholder so neither character counts nor
 * partial characters leak.
 */
export function maskEmail(email) {
  if (!email) return '';
  return '***@***';
}

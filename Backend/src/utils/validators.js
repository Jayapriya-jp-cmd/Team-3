/**
 * Input Validation Utilities
 */

/**
 * Validate email format
 * @param {string} email - Email to validate
 * @returns {boolean} - True if valid
 */
export function validateEmail(email) {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

/**
 * Validate password strength
 * @param {string} password - Password to validate
 * @returns {Object} - Validation result with isValid and message
 */
export function validatePassword(password) {
  if (!password || password.length < 6) {
    return {
      isValid: false,
      message: 'Password must be at least 6 characters long'
    };
  }
  return {
    isValid: true,
    message: 'Password is strong'
  };
}

/**
 * Validate target format (IP or domain)
 * @param {string} target - Target to validate
 * @returns {boolean} - True if valid
 */
export function validateTarget(target) {
  if (!target) return false;

  const ipv4 =
    /^(?:(?:25[0-5]|2[0-4]\d|[01]?\d\d?)\.){3}(?:25[0-5]|2[0-4]\d|[01]?\d\d?)$/;

  const ipv4WithPort =
    /^(?:(?:25[0-5]|2[0-4]\d|[01]?\d\d?)\.){3}(?:25[0-5]|2[0-4]\d|[01]?\d\d?):([1-9]\d{0,4})$/;

  const domain =
    /^([a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,}$/;

  const domainWithPort =
    /^([a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,}:([1-9]\d{0,4})$/;

  const httpUrl =
    /^https?:\/\/((?:(?:25[0-5]|2[0-4]\d|[01]?\d\d?)\.){3}|([a-zA-Z0-9-]+\.)+[a-zA-Z]{2,})(:([1-9]\d{0,4}))?(\/.*)?$/;

  return (
    ipv4.test(target) ||
    ipv4WithPort.test(target) ||
    domain.test(target) ||
    domainWithPort.test(target) ||
    httpUrl.test(target)
  );
}


/**
 * Validate targets file content
 * @param {string} content - File content
 * @returns {Object} - Validation result with valid targets and invalid targets
 */
export function validateTargetsFile(content) {
  const lines = content.split(/\r?\n/);
  const validTargets = [];
  const invalidTargets = [];

  lines.forEach((line, index) => {
    const target = line.trim();
    if (!target) return;

    if (validateTarget(target)) {
      validTargets.push(target);
    } else {
      invalidTargets.push({ line: index + 1, target });
    }
  });

  return {
    validTargets,
    invalidTargets,
    total: validTargets.length + invalidTargets.length
  };
}


/**
 * Validate scan ID format (UUID or slug)
 * @param {string} scanId - Scan ID to validate
 * @returns {boolean} - True if valid
 */
export function validateScanId(scanId) {
  // Simple validation - allow alphanumeric and hyphens
  const scanIdRegex = /^[a-zA-Z0-9\-]+$/;
  return scanIdRegex.test(scanId) && scanId.length > 0 && scanId.length <= 50;
}

export default {
  validateEmail,
  validatePassword,
  validateTarget,
  validateTargetsFile,
  validateScanId
};

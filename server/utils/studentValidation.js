/**
 * Configurable Student Registration & Login Validation Utility
 *
 * All USN rules can be customized via server/.env without changing code:
 *   USN_REGION_PREFIXES=3          (comma-separated digits, e.g. "3" or "1,2,3,4")
 *   USN_COLLEGE_CODES=BR           (comma-separated uppercase college codes, e.g. "BR" or "BR,RV")
 *   USN_ALLOWED_DEPARTMENTS=       (optional comma-separated dept allowlist; empty = any 2-4 uppercase letters)
 *   USN_ROLL_MIN_DIGITS=3          (minimum roll number digits, default 3)
 *   USN_ROLL_MAX_DIGITS=4          (maximum roll number digits, default 4)
 */

function parseList(raw, { uppercase = true } = {}) {
  if (!raw || typeof raw !== 'string') return [];
  return raw
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
    .map((item) => (uppercase ? item.toUpperCase() : item));
}

function getUsnConfig() {
  const regionPrefixes = parseList(process.env.USN_REGION_PREFIXES || '3');
  const collegeCodes = parseList(process.env.USN_COLLEGE_CODES || 'BR');
  const allowedDepartments = parseList(process.env.USN_ALLOWED_DEPARTMENTS || '');
  const rollMinDigits = Math.max(1, parseInt(process.env.USN_ROLL_MIN_DIGITS || '3', 10) || 3);
  const rollMaxDigits = Math.max(
    rollMinDigits,
    parseInt(process.env.USN_ROLL_MAX_DIGITS || '4', 10) || 4
  );

  return {
    regionPrefixes: regionPrefixes.length ? regionPrefixes : ['3'],
    collegeCodes: collegeCodes.length ? collegeCodes : ['BR'],
    allowedDepartments,
    rollMinDigits,
    rollMaxDigits,
    example: `${regionPrefixes[0] || '3'}${collegeCodes[0] || 'BR'}24${allowedDepartments[0] || 'CD'}102`,
  };
}

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function normalizeUsn(raw) {
  return String(raw || '').trim().toUpperCase();
}

function validateUsn(raw) {
  const value = normalizeUsn(raw);
  const cfg = getUsnConfig();

  if (!value) {
    return { valid: false, value, error: 'USN / Student ID is required.' };
  }

  if (/\s/.test(value)) {
    return { valid: false, value, error: 'USN must not contain spaces.' };
  }

  const regionGroup = cfg.regionPrefixes.map(escapeRegex).join('|');
  const collegeGroup = cfg.collegeCodes.map(escapeRegex).join('|');
  const pattern = new RegExp(
    `^(${regionGroup})(${collegeGroup})(\\d{2})([A-Z]{2,})(\\d{${cfg.rollMinDigits},${cfg.rollMaxDigits}})$`
  );

  const match = value.match(pattern);
  if (!match) {
    const rollDesc =
      cfg.rollMinDigits === cfg.rollMaxDigits
        ? `${cfg.rollMinDigits} digits`
        : `${cfg.rollMinDigits}-${cfg.rollMaxDigits} digits`;
    return {
      valid: false,
      value,
      error: `Invalid USN format. Use format like ${cfg.example} (prefix ${cfg.regionPrefixes.join('/')}, college ${cfg.collegeCodes.join('/')}, 2-digit year, 2+ letter department code, ${rollDesc} roll number).`,
    };
  }

  const [, region, college, yearStr, departmentCode, rollStr] = match;

  if (cfg.allowedDepartments.length > 0 && !cfg.allowedDepartments.includes(departmentCode)) {
    return {
      valid: false,
      value,
      error: `Invalid department code "${departmentCode}". Allowed codes: ${cfg.allowedDepartments.join(', ')}.`,
    };
  }

  const rollNumber = parseInt(rollStr, 10);
  if (Number.isNaN(rollNumber) || rollNumber <= 0) {
    return {
      valid: false,
      value,
      error: 'Student roll number at the end of the USN must be greater than zero.',
    };
  }

  return {
    valid: true,
    value,
    parts: { region, college, admissionYear: yearStr, departmentCode, rollNumber: rollStr },
    error: null,
  };
}

function normalizeStudentName(raw) {
  return String(raw || '').trim();
}

function validateStudentName(raw) {
  const value = normalizeStudentName(raw);

  if (!value) {
    return { valid: false, value, error: 'Full name is required.' };
  }

  if (value.length < 2) {
    return { valid: false, value, error: 'Full name must be at least 2 characters long.' };
  }

  if (value.length > 100) {
    return { valid: false, value, error: 'Full name must not exceed 100 characters.' };
  }

  if (!/^[A-Za-z]+(?:\s+[A-Za-z]+)*$/.test(value)) {
    return {
      valid: false,
      value,
      error: 'Name must contain only alphabetic characters and spaces (no numbers or special characters).',
    };
  }

  return { valid: true, value, error: null };
}

function normalizeEmail(raw) {
  return String(raw || '').trim().toLowerCase();
}

function validateEmail(raw) {
  const value = normalizeEmail(raw);

  if (!value) {
    return { valid: false, value, error: 'Email address is required.' };
  }

  if (value.length > 254) {
    return { valid: false, value, error: 'Email address is too long.' };
  }

  if (/\s/.test(value)) {
    return { valid: false, value, error: 'Email address must not contain spaces.' };
  }

  const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)*\.[a-zA-Z]{2,}$/;
  if (!emailRegex.test(value)) {
    return { valid: false, value, error: 'Please enter a valid email address.' };
  }

  const [localPart, domain] = value.split('@');
  if (
    !localPart ||
    localPart.length > 64 ||
    localPart.startsWith('.') ||
    localPart.endsWith('.') ||
    localPart.includes('..') ||
    !domain ||
    domain.includes('..')
  ) {
    return { valid: false, value, error: 'Please enter a valid email address.' };
  }

  return { valid: true, value, error: null };
}

function getPublicValidationConfig() {
  return {
    usn: getUsnConfig(),
    name: {
      minLength: 2,
      maxLength: 100,
      allowedPattern: 'Letters and spaces only',
    },
    password: {
      minLength: 6,
    },
  };
}

module.exports = {
  getUsnConfig,
  getPublicValidationConfig,
  normalizeUsn,
  validateUsn,
  normalizeStudentName,
  validateStudentName,
  normalizeEmail,
  validateEmail,
};

export const DEFAULT_USN_CONFIG = {
  regionPrefixes: ['3'],
  collegeCodes: ['BR'],
  allowedDepartments: [],
  rollMinDigits: 3,
  rollMaxDigits: 4,
  example: '3BR24CD102',
};

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function normalizeUsn(raw) {
  return String(raw || '').trim().toUpperCase();
}

export function validateUsn(raw, config = DEFAULT_USN_CONFIG) {
  const cfg = {
    ...DEFAULT_USN_CONFIG,
    ...(config || {}),
  };
  const value = normalizeUsn(raw);

  if (!value) {
    return { valid: false, value, error: 'USN / Student ID is required.' };
  }

  if (/\s/.test(value)) {
    return { valid: false, value, error: 'USN must not contain spaces.' };
  }

  const regionGroup = (cfg.regionPrefixes || ['3']).map(escapeRegex).join('|');
  const collegeGroup = (cfg.collegeCodes || ['BR']).map(escapeRegex).join('|');
  const minD = cfg.rollMinDigits || 3;
  const maxD = cfg.rollMaxDigits || 4;
  const pattern = new RegExp(`^(${regionGroup})(${collegeGroup})(\\d{2})([A-Z]{2,})(\\d{${minD},${maxD}})$`);

  const match = value.match(pattern);
  if (!match) {
    const rollDesc = minD === maxD ? `${minD} digits` : `${minD}-${maxD} digits`;
    return {
      valid: false,
      value,
      error: `Invalid USN format. Use format like ${cfg.example || '3BR24CD102'} (prefix ${(cfg.regionPrefixes || ['3']).join('/')}, college ${(cfg.collegeCodes || ['BR']).join('/')}, 2-digit year, 2+ letter department code, ${rollDesc} roll number).`,
    };
  }

  const departmentCode = match[4];
  const rollStr = match[5];

  if (
    Array.isArray(cfg.allowedDepartments) &&
    cfg.allowedDepartments.length > 0 &&
    !cfg.allowedDepartments.includes(departmentCode)
  ) {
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

  return { valid: true, value, error: null };
}

export function normalizeStudentName(raw) {
  return String(raw || '').trim();
}

export function validateStudentName(raw) {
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

export function normalizeEmail(raw) {
  return String(raw || '').trim().toLowerCase();
}

export function validateEmail(raw) {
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

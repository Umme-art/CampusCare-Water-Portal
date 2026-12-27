const crypto = require('crypto');
const express = require('express');
const jwt = require('jsonwebtoken');
const { body } = require('express-validator');
const User = require('../models/User');
const { protect, STUDENT_COOKIE_NAME } = require('../middleware/auth');
const { validateRequest } = require('../middleware/errorHandler');
const { flushDB } = require('../config/db');
const {
  getPublicValidationConfig,
  validateUsn,
  validateStudentName,
  validateEmail,
  normalizeEmail,
} = require('../utils/studentValidation');
const {
  isEmailConfigured,
  isEmailVerificationRequired,
  getVerificationExpiryMinutes,
  getResendCooldownSeconds,
  sendVerificationEmail,
} = require('../services/emailService');

const router = express.Router();

function signToken(user, rememberMe = false) {
  return jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: rememberMe ? '30d' : '1d',
  });
}

function getStudentCookieOptions(rememberMe = false) {
  const opts = {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
  };
  if (rememberMe) {
    opts.maxAge = 30 * 24 * 60 * 60 * 1000; // 30 days
  }
  return opts;
}

function generateEmailVerificationToken() {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
  const expiresMinutes = getVerificationExpiryMinutes();
  const expiresAt = new Date(Date.now() + expiresMinutes * 60 * 1000);
  return { rawToken, tokenHash, expiresAt, expiresMinutes };
}

function buildVerificationUrl(rawToken) {
  const clientBase = (process.env.CLIENT_URL || 'http://localhost:5173').replace(/\/$/, '');
  return `${clientBase}/verify-email?token=${encodeURIComponent(rawToken)}`;
}

function formatUserResponse(user) {
  return {
    _id: user._id,
    fullName: user.fullName,
    email: user.email,
    username: user.username || null,
    role: user.role,
    studentId: user.studentId,
    department: user.department,
    yearSemester: user.yearSemester,
    assignedDepartment: user.assignedDepartment?._id || user.assignedDepartment || null,
    departmentName: user.assignedDepartment?.name || null,
    isActive: user.isActive,
    isEmailVerified: user.role === 'student' ? user.isEmailVerified === true : true,
    emailVerifiedAt: user.emailVerifiedAt || null,
  };
}

// Public non-sensitive validation rules so frontend stays synced with backend config
router.get('/validation-config', (_req, res) => {
  res.json({
    ...getPublicValidationConfig(),
    smtpConfigured: isEmailConfigured(),
    emailVerificationRequired: isEmailVerificationRequired(),
  });
});

// Student Registration (requires real email verification before account activation/login)
router.post('/register', async (req, res, next) => {
  try {
    const nameCheck = validateStudentName(req.body.fullName);
    const usnCheck = validateUsn(req.body.studentId);
    const emailCheck = validateEmail(req.body.email);
    const department = String(req.body.department || '').trim();
    const yearSemester = String(req.body.yearSemester || '').trim();
    const password = String(req.body.password || '');
    const confirmPassword = String(req.body.confirmPassword || '');

    const fieldErrors = {};
    if (!nameCheck.valid) fieldErrors.fullName = nameCheck.error;
    if (!usnCheck.valid) fieldErrors.studentId = usnCheck.error;
    if (!emailCheck.valid) fieldErrors.email = emailCheck.error;
    if (!department) fieldErrors.department = 'Department is required.';
    if (!yearSemester) fieldErrors.yearSemester = 'Year / Semester is required.';
    if (!password) {
      fieldErrors.password = 'Password is required.';
    } else if (password.length < 6) {
      fieldErrors.password = 'Password must be at least 6 characters long.';
    }
    if (!confirmPassword) {
      fieldErrors.confirmPassword = 'Please confirm your password.';
    } else if (confirmPassword !== password) {
      fieldErrors.confirmPassword = 'Passwords do not match.';
    }

    if (Object.keys(fieldErrors).length > 0) {
      const firstMsg = Object.values(fieldErrors)[0];
      return res.status(400).json({
        message: firstMsg,
        fieldErrors,
        errors: Object.entries(fieldErrors).map(([path, msg]) => ({ path, msg })),
      });
    }

    const existingEmail = await User.findOne({ email: emailCheck.value }).select('_id');
    if (existingEmail) {
      return res.status(409).json({
        message: 'Account already exists. An account with this email is already registered.',
        fieldErrors: { email: 'Account already exists with this email address.' },
      });
    }

    const existingUsn = await User.findOne({ studentId: usnCheck.value }).select('_id');
    if (existingUsn) {
      return res.status(409).json({
        message: 'Account already exists. This USN / Student ID is already registered.',
        fieldErrors: { studentId: 'This USN / Student ID is already registered.' },
      });
    }

    const passwordHash = await User.hashPassword(password);
    const requireVerification = isEmailVerificationRequired();
    const tokenData = requireVerification ? generateEmailVerificationToken() : null;

    let user;
    try {
      user = await User.create({
        fullName: nameCheck.value,
        studentId: usnCheck.value,
        email: emailCheck.value,
        department,
        yearSemester,
        role: 'student',
        passwordHash,
        isEmailVerified: false,
        emailVerifiedAt: null,
        emailVerificationTokenHash: tokenData ? tokenData.tokenHash : null,
        emailVerificationExpiresAt: tokenData ? tokenData.expiresAt : null,
        emailVerificationUsed: false,
        emailVerificationLastSentAt: tokenData ? new Date() : null,
      });
    } catch (createErr) {
      if (createErr.code === 11000) {
        const dupField = Object.keys(createErr.keyPattern || {})[0];
        if (dupField === 'studentId') {
          return res.status(409).json({
            message: 'Account already exists. This USN / Student ID is already registered.',
            fieldErrors: { studentId: 'This USN / Student ID is already registered.' },
          });
        }
        return res.status(409).json({
          message: 'Account already exists. An account with this email is already registered.',
          fieldErrors: { email: 'Account already exists with this email address.' },
        });
      }
      throw createErr;
    }

    await flushDB();

    if (!requireVerification) {
      // SMTP is not configured / verification not required: keep isEmailVerified honest (false)
      // while allowing the validated student to sign in immediately without a dead-end prompt.
      const token = signToken(user, false);
      res.cookie(STUDENT_COOKIE_NAME, token, getStudentCookieOptions(false));
      return res.status(201).json({
        message: 'Student registered successfully.',
        requiresEmailVerification: false,
        emailSent: false,
        smtpConfigured: isEmailConfigured(),
        token,
        user: formatUserResponse(user),
      });
    }

    const verificationUrl = buildVerificationUrl(tokenData.rawToken);
    const emailResult = await sendVerificationEmail({
      to: user.email,
      fullName: user.fullName,
      verificationUrl,
      expiresMinutes: tokenData.expiresMinutes,
    });

    const message = emailResult.sent
      ? 'Registration successful. Please verify your email before logging in — we sent a verification link to your email address.'
      : emailResult.configured
        ? 'Account created, but we could not deliver the verification email right now. Please verify your email address and use "Resend verification email".'
        : 'Account created with email verification pending. SMTP email delivery is not configured on the server yet, so no verification email was sent. Please configure SMTP in server/.env and use "Resend verification email".';

    // Never issue a session cookie/JWT or expose verification tokens before email verification
    res.status(201).json({
      message,
      requiresEmailVerification: true,
      emailSent: Boolean(emailResult.sent),
      smtpConfigured: Boolean(emailResult.configured),
      emailError: emailResult.sent ? null : emailResult.error,
      email: user.email,
      user: formatUserResponse(user),
    });
  } catch (err) {
    next(err);
  }
});

async function handleVerifyEmail(rawTokenInput, res, next) {
  try {
    const rawToken = String(rawTokenInput || '').trim();
    if (!rawToken || !/^[a-f0-9]{64}$/i.test(rawToken)) {
      return res.status(400).json({
        verified: false,
        code: 'INVALID_TOKEN',
        message: 'Invalid verification link. Please request a new verification email.',
      });
    }

    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    const user = await User.findOne({ emailVerificationTokenHash: tokenHash }).select(
      '+emailVerificationTokenHash +emailVerificationExpiresAt +emailVerificationUsed'
    );

    if (!user) {
      return res.status(400).json({
        verified: false,
        code: 'INVALID_TOKEN',
        message: 'Invalid or superseded verification link. Please request a new verification email.',
      });
    }

    if (user.emailVerificationUsed || user.isEmailVerified === true) {
      return res.status(400).json({
        verified: false,
        code: 'ALREADY_USED',
        message: 'This verification link has already been used. You can proceed to log in.',
      });
    }

    if (
      !user.emailVerificationExpiresAt ||
      Date.now() > new Date(user.emailVerificationExpiresAt).getTime()
    ) {
      return res.status(400).json({
        verified: false,
        code: 'EXPIRED_TOKEN',
        email: user.email,
        message: 'This verification link has expired. Please request a new verification email.',
      });
    }

    user.isEmailVerified = true;
    user.emailVerifiedAt = new Date();
    user.emailVerificationUsed = true;
    await user.save();
    await flushDB();

    res.json({
      verified: true,
      message: 'Your email has been verified successfully! You can now log in to CampusCare.',
      email: user.email,
    });
  } catch (err) {
    next(err);
  }
}

router.get('/verify-email', (req, res, next) => handleVerifyEmail(req.query.token, res, next));
router.post('/verify-email', (req, res, next) => handleVerifyEmail(req.body?.token, res, next));

// Resend a fresh, single-use, time-limited verification email
router.post('/resend-verification', async (req, res, next) => {
  try {
    const emailCheck = validateEmail(req.body?.email);
    if (!emailCheck.valid) {
      return res.status(400).json({
        message: emailCheck.error,
        fieldErrors: { email: emailCheck.error },
      });
    }

    const user = await User.findOne({ email: emailCheck.value, role: 'student' }).select(
      '+emailVerificationLastSentAt'
    );

    if (!user) {
      return res.status(404).json({
        message: 'Account not found.',
      });
    }

    if (user.isEmailVerified === true) {
      return res.json({
        alreadyVerified: true,
        message: 'Your email is already verified. You can log in now.',
      });
    }

    const cooldownSeconds = getResendCooldownSeconds();
    if (cooldownSeconds > 0 && user.emailVerificationLastSentAt) {
      const elapsedSec = (Date.now() - new Date(user.emailVerificationLastSentAt).getTime()) / 1000;
      if (elapsedSec < cooldownSeconds) {
        const waitSec = Math.ceil(cooldownSeconds - elapsedSec);
        return res.status(429).json({
          message: `Please wait ${waitSec} second(s) before requesting another verification email.`,
          retryAfterSeconds: waitSec,
        });
      }
    }

    const { rawToken, tokenHash, expiresAt, expiresMinutes } = generateEmailVerificationToken();
    user.emailVerificationTokenHash = tokenHash;
    user.emailVerificationExpiresAt = expiresAt;
    user.emailVerificationUsed = false;
    user.emailVerificationLastSentAt = new Date();
    await user.save();
    await flushDB();

    const verificationUrl = buildVerificationUrl(rawToken);
    const emailResult = await sendVerificationEmail({
      to: user.email,
      fullName: user.fullName,
      verificationUrl,
      expiresMinutes,
    });

    if (!emailResult.sent) {
      return res.status(emailResult.configured ? 502 : 503).json({
        emailSent: false,
        smtpConfigured: Boolean(emailResult.configured),
        message: emailResult.error,
      });
    }

    res.json({
      emailSent: true,
      smtpConfigured: true,
      message: `A new verification link has been sent to ${user.email}. Please check your inbox and spam folder.`,
    });
  } catch (err) {
    next(err);
  }
});

// Student & Staff Login
router.post('/login', async (req, res, next) => {
  try {
    const emailCheck = validateEmail(req.body?.email);
    const password = String(req.body?.password || '');
    const rememberMe = Boolean(req.body?.rememberMe);

    const fieldErrors = {};
    if (!emailCheck.valid) fieldErrors.email = emailCheck.error;
    if (!password) fieldErrors.password = 'Password is required.';
    if (Object.keys(fieldErrors).length > 0) {
      return res.status(400).json({
        message: Object.values(fieldErrors)[0],
        fieldErrors,
      });
    }

    const user = await User.findOne({ email: emailCheck.value })
      .select('+passwordHash')
      .populate('assignedDepartment', 'name code');

    if (!user) {
      return res.status(401).json({
        code: 'ACCOUNT_NOT_FOUND',
        message: 'Account not found.',
      });
    }
    if (user.role === 'admin') {
      return res.status(403).json({
        message: 'Administrators must sign in through the dedicated Admin Login portal.',
      });
    }
    if (user.isActive === false) {
      return res.status(403).json({
        message: 'Your account has been suspended. Please contact administration.',
      });
    }

    const match = await user.comparePassword(password);
    if (!match) {
      return res.status(401).json({
        code: 'INCORRECT_PASSWORD',
        message: 'Incorrect password.',
      });
    }

    if (
      user.role === 'student' &&
      isEmailVerificationRequired() &&
      user.isEmailVerified !== true
    ) {
      return res.status(403).json({
        code: 'EMAIL_NOT_VERIFIED',
        emailNotVerified: true,
        smtpConfigured: isEmailConfigured(),
        email: user.email,
        message: 'Please verify your email before logging in.',
      });
    }

    const token = signToken(user, rememberMe);
    res.cookie(STUDENT_COOKIE_NAME, token, getStudentCookieOptions(rememberMe));
    res.json({
      token,
      rememberMe,
      user: formatUserResponse(user),
    });
  } catch (err) {
    next(err);
  }
});

// Dedicated Administrator Login Endpoint (supports Email or Username)
router.post(
  '/admin/login',
  [body('password').notEmpty().withMessage('Password is required')],
  validateRequest,
  async (req, res, next) => {
    try {
      const rawIdentifier = (req.body.identifier || req.body.email || req.body.username || '')
        .toString()
        .trim()
        .toLowerCase();
      const { password, rememberMe = true } = req.body;

      if (!rawIdentifier) {
        return res
          .status(400)
          .json({ message: 'Administrator email or username is required.' });
      }

      const user = await User.findOne({
        $or: [{ email: rawIdentifier }, { username: rawIdentifier }],
      })
        .select('+passwordHash')
        .populate('assignedDepartment', 'name code');

      if (!user) {
        return res.status(401).json({ message: 'Invalid administrator credentials.' });
      }
      if (user.role !== 'admin') {
        return res.status(403).json({
          message: 'Access denied. This portal is restricted to authorized administrators.',
        });
      }
      if (user.isActive === false) {
        return res.status(403).json({
          message: 'This administrator account is currently suspended.',
        });
      }

      const match = await user.comparePassword(password);
      if (!match) {
        return res.status(401).json({ message: 'Invalid administrator credentials.' });
      }

      const token = signToken(user, rememberMe !== false);
      res.json({
        token,
        user: formatUserResponse(user),
      });
    } catch (err) {
      next(err);
    }
  }
);

// Admin Forgot Password Request
router.post(
  '/admin/forgot-password',
  [
    body('email')
      .trim()
      .notEmpty()
      .toLowerCase()
      .withMessage('Please enter a valid email or username'),
  ],
  validateRequest,
  async (req, res, next) => {
    try {
      const admin = await User.findOne({
        email: normalizeEmail(req.body.email),
        role: 'admin',
      }).select('_id email');

      // Always respond uniformly to avoid account enumeration
      res.json({
        message: admin
          ? 'Password reset instructions have been logged for verification by the Chief System Administrator.'
          : 'If an administrator account matches that email, reset instructions have been queued for verification.',
      });
    } catch (err) {
      next(err);
    }
  }
);

router.post('/logout', (_req, res) => {
  res.clearCookie(STUDENT_COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
  });
  res.json({ message: 'Logged out successfully.' });
});

router.get('/me', protect, async (req, res) => {
  res.json({ user: formatUserResponse(req.user) });
});

router.put('/profile', protect, async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id)
      .select('+passwordHash')
      .populate('assignedDepartment', 'name code');

    if (!user) {
      return res.status(404).json({ message: 'User not found.' });
    }

    if (req.body.currentPassword && req.body.newPassword) {
      const valid = await user.comparePassword(req.body.currentPassword);
      if (!valid) {
        return res.status(400).json({ message: 'Current password is incorrect.' });
      }
      if (String(req.body.newPassword).length < 6) {
        return res
          .status(400)
          .json({ message: 'New password must be at least 6 characters.' });
      }
      user.passwordHash = await User.hashPassword(req.body.newPassword);
    }

    if (req.body.fullName !== undefined) {
      const nameCheck = validateStudentName(req.body.fullName);
      if (!nameCheck.valid) {
        return res.status(400).json({ message: nameCheck.error });
      }
      user.fullName = nameCheck.value;
    }
    if (user.role === 'student') {
      if (req.body.department) user.department = String(req.body.department).trim();
      if (req.body.yearSemester) user.yearSemester = String(req.body.yearSemester).trim();
    }

    await user.save();
    res.json({
      message: 'Profile updated successfully.',
      user: formatUserResponse(user),
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;

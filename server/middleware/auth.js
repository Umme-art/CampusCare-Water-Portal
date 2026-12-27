const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { isEmailVerificationRequired } = require('../services/emailService');

const STUDENT_COOKIE_NAME = 'campuscare_student_session';

function parseCookies(cookieHeader) {
  const result = {};
  if (!cookieHeader || typeof cookieHeader !== 'string') return result;
  cookieHeader.split(';').forEach((part) => {
    const idx = part.indexOf('=');
    if (idx === -1) return;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        result[key] = decodeURIComponent(val);
      } catch {
        result[key] = val;
      }
    }
  });
  return result;
}

function extractToken(req) {
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    return header.slice(7).trim();
  }
  const cookies = parseCookies(req.headers.cookie);
  if (cookies[STUDENT_COOKIE_NAME]) {
    return cookies[STUDENT_COOKIE_NAME];
  }
  return null;
}

async function protect(req, res, next) {
  try {
    const token = extractToken(req);
    if (!token) {
      return res.status(401).json({ message: 'Authentication required. Please sign in.' });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id).populate('assignedDepartment', 'name code');

    if (!user) {
      return res.status(401).json({ message: 'Session is no longer valid.' });
    }
    if (user.isActive === false) {
      return res.status(403).json({
        message: 'Your account has been suspended. Please contact college administration.',
      });
    }
    if (
      user.role === 'student' &&
      isEmailVerificationRequired() &&
      user.isEmailVerified !== true
    ) {
      return res.status(403).json({
        message: 'Please verify your email before logging in.',
        emailNotVerified: true,
      });
    }

    req.user = user;
    next();
  } catch (err) {
    return res.status(401).json({ message: 'Invalid or expired authentication token.' });
  }
}

async function optionalAuth(req, _res, next) {
  try {
    const token = extractToken(req);
    if (token) {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(decoded.id);
      if (
        user &&
        user.isActive !== false &&
        (user.role !== 'student' || !isEmailVerificationRequired() || user.isEmailVerified === true)
      ) {
        req.user = user;
      }
    }
  } catch {
    // proceed unauthenticated
  }
  next();
}

function authorize(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({
        message: 'Access denied. You do not have permission to perform this action.',
      });
    }
    next();
  };
}

module.exports = { protect, optionalAuth, authorize, STUDENT_COOKIE_NAME };

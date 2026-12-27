const nodemailer = require('nodemailer');

function getSmtpConfig() {
  const host = (process.env.SMTP_HOST || '').trim();
  const port = parseInt(process.env.SMTP_PORT || '587', 10) || 587;
  const secure =
    String(process.env.SMTP_SECURE || '').toLowerCase() === 'true' || port === 465;
  const user = (process.env.SMTP_USER || '').trim();
  const pass = (process.env.SMTP_PASS || '').trim();
  const from = (process.env.EMAIL_FROM || (user ? `CampusCare <${user}>` : '')).trim();

  return { host, port, secure, user, pass, from };
}

function isEmailConfigured() {
  const cfg = getSmtpConfig();
  return Boolean(cfg.host && cfg.user && cfg.pass);
}

function isEmailVerificationRequired() {
  const flag = String(process.env.REQUIRE_EMAIL_VERIFICATION || '').trim().toLowerCase();
  if (flag === 'true') return true;
  if (flag === 'false') return false;
  // Automatically enforce email verification only when SMTP delivery is configured
  return isEmailConfigured();
}

function getVerificationExpiryMinutes() {
  const parsed = parseInt(process.env.EMAIL_VERIFICATION_EXPIRES_MINUTES || '60', 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 60;
}

function getResendCooldownSeconds() {
  const parsed = parseInt(process.env.EMAIL_RESEND_COOLDOWN_SECONDS || '60', 10);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 60;
}

function createTransporter() {
  const cfg = getSmtpConfig();
  return nodemailer.createTransport({
    host: cfg.host,
    port: cfg.port,
    secure: cfg.secure,
    auth: {
      user: cfg.user,
      pass: cfg.pass,
    },
  });
}

function escapeHtml(text) {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

async function sendVerificationEmail({ to, fullName, verificationUrl, expiresMinutes }) {
  if (!isEmailConfigured()) {
    return {
      sent: false,
      configured: false,
      error:
        'SMTP email service is not configured. Set SMTP_HOST, SMTP_PORT, SMTP_USER, and SMTP_PASS in server/.env to enable real email verification.',
    };
  }

  const cfg = getSmtpConfig();
  const transporter = createTransporter();
  const safeName = escapeHtml(fullName);
  const safeUrl = escapeHtml(verificationUrl);

  const subject = 'Verify your CampusCare student email address';
  const text = [
    `Hello ${fullName},`,
    '',
    'Thank you for registering on CampusCare.',
    'Please verify your email address by opening the link below:',
    verificationUrl,
    '',
    `This verification link expires in ${expiresMinutes} minutes and can only be used once.`,
    '',
    'If you did not create a CampusCare account, please ignore this email.',
  ].join('\n');

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; color: #0f172a; line-height: 1.6;">
      <h2 style="color: #0f2942; margin-bottom: 8px;">Verify Your CampusCare Account</h2>
      <p>Hello <strong>${safeName}</strong>,</p>
      <p>Thank you for registering with CampusCare. Please verify your email address to activate your student account:</p>
      <p style="margin: 24px 0;">
        <a href="${safeUrl}" style="background-color: #0d9488; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 8px; font-weight: 600; display: inline-block;">
          Verify Email Address
        </a>
      </p>
      <p style="font-size: 13px; color: #475569;">Or copy and paste this link into your browser:</p>
      <p style="font-size: 13px; word-break: break-all; color: #0d9488;">${safeUrl}</p>
      <p style="font-size: 12px; color: #64748b; margin-top: 24px;">
        This link expires in ${expiresMinutes} minutes and can only be used once. If you did not create this account, you can safely ignore this email.
      </p>
    </div>
  `;

  try {
    const info = await transporter.sendMail({
      from: cfg.from,
      to,
      subject,
      text,
      html,
    });
    return {
      sent: true,
      configured: true,
      messageId: info.messageId || null,
    };
  } catch (err) {
    console.error('Failed to send verification email:', err.message);
    return {
      sent: false,
      configured: true,
      error: `Verification email could not be delivered: ${err.message}`,
    };
  }
}

module.exports = {
  isEmailConfigured,
  isEmailVerificationRequired,
  getVerificationExpiryMinutes,
  getResendCooldownSeconds,
  sendVerificationEmail,
};

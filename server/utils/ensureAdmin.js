const User = require('../models/User');
const { flushDB } = require('../config/db');

/**
 * Ensures a single initial Administrator account exists in MongoDB using
 * environment configuration (never hardcoded in frontend code).
 * If an older admin account exists with a different email, updates it rather
 * than creating duplicate admin accounts.
 */
async function ensureInitialAdmin() {
  const adminEmail = (process.env.ADMIN_EMAIL || '').toLowerCase().trim();
  const adminUsername = (process.env.ADMIN_USERNAME || 'admin').toLowerCase().trim();
  const adminName = (process.env.ADMIN_NAME || 'Campus Administrator').trim();
  const adminPassword = process.env.ADMIN_PASSWORD;

  if (!adminEmail) {
    console.warn('ADMIN_EMAIL is not configured in server/.env.');
    return null;
  }

  let admin = await User.findOne({ email: adminEmail, role: 'admin' });
  if (admin) {
    if (!admin.username && adminUsername) {
      admin.username = adminUsername;
      await admin.save();
      await flushDB();
    }
    return admin;
  }

  if (!adminPassword) {
    console.warn(
      'No matching admin account found and ADMIN_PASSWORD is not set in server/.env.'
    );
    return null;
  }

  const passwordHash = await User.hashPassword(adminPassword);

  // If an existing admin account exists under a prior email, update it instead of creating a duplicate
  const existingAdmin = await User.findOne({ role: 'admin' });
  const existingEmailOwner = await User.findOne({ email: adminEmail });

  if (existingEmailOwner && existingEmailOwner.role !== 'admin') {
    existingEmailOwner.fullName = adminName;
    existingEmailOwner.username = existingAdmin ? undefined : adminUsername;
    existingEmailOwner.role = 'admin';
    existingEmailOwner.department = 'Campus Administration';
    existingEmailOwner.passwordHash = passwordHash;
    existingEmailOwner.isActive = true;
    await existingEmailOwner.save();
    await flushDB();
    console.log(`Updated account ${existingEmailOwner.email} to administrator role.`);
    return existingEmailOwner;
  }

  if (existingAdmin) {
    existingAdmin.fullName = adminName;
    existingAdmin.email = adminEmail;
    existingAdmin.username = adminUsername;
    existingAdmin.passwordHash = passwordHash;
    existingAdmin.isActive = true;
    await existingAdmin.save();
    await flushDB();
    console.log(`Updated existing administrator account to ${existingAdmin.email}`);
    return existingAdmin;
  }

  admin = await User.create({
    fullName: adminName,
    email: adminEmail,
    username: adminUsername,
    role: 'admin',
    department: 'Campus Administration',
    passwordHash,
    isActive: true,
  });

  await flushDB();
  console.log(`Initial administrator account created (${admin.email} / username: ${admin.username})`);
  return admin;
}

module.exports = { ensureInitialAdmin };

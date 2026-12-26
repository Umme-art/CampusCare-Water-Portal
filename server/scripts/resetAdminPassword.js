require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const { connectDB, disconnectDB, flushDB } = require('../config/db');
const User = require('../models/User');

async function resetAdminPassword() {
  const argEmail = process.argv[2];
  const argPassword = process.argv[3];

  const targetEmail = (argEmail && argEmail.includes('@') ? argEmail : process.env.ADMIN_EMAIL || '')
    .toLowerCase()
    .trim();
  const newPassword =
    argEmail && !argEmail.includes('@') ? argEmail : argPassword || process.env.ADMIN_PASSWORD;

  if (!newPassword || newPassword.length < 6) {
    console.error(
      'Usage: npm run admin:reset -- [email] <newPassword> (minimum 6 characters, or set ADMIN_PASSWORD in server/.env)'
    );
    process.exit(1);
  }

  await connectDB();

  let admin =
    (targetEmail ? await User.findOne({ email: targetEmail, role: 'admin' }) : null) ||
    (await User.findOne({ role: 'admin' }));

  const passwordHash = await User.hashPassword(newPassword);

  if (admin) {
    if (targetEmail) admin.email = targetEmail;
    admin.passwordHash = passwordHash;
    admin.isActive = true;
    await admin.save();
    await flushDB();
    console.log(`Administrator password securely reset for: ${admin.email}`);
  } else {
    if (!targetEmail) {
      console.error('No admin account found and no target email specified.');
      await disconnectDB();
      process.exit(1);
    }
    admin = await User.create({
      fullName: process.env.ADMIN_NAME || 'Campus Administrator',
      email: targetEmail,
      username: (process.env.ADMIN_USERNAME || 'admin').toLowerCase().trim(),
      role: 'admin',
      department: 'Campus Administration',
      passwordHash,
      isActive: true,
    });
    await flushDB();
    console.log(`Administrator account created for: ${admin.email}`);
  }

  await disconnectDB();
}

resetAdminPassword().catch((err) => {
  console.error('Admin password reset failed:', err);
  process.exit(1);
});

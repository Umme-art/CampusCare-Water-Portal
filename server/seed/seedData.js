require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const { connectDB, disconnectDB, flushDB } = require('../config/db');
const User = require('../models/User');
const Department = require('../models/Department');
const Complaint = require('../models/Complaint');
const Notification = require('../models/Notification');
const Feedback = require('../models/Feedback');
const Settings = require('../models/Settings');
const AuditLog = require('../models/AuditLog');
const { ensureInitialAdmin } = require('../utils/ensureAdmin');
const { ensureWaterDefaults } = require('../utils/ensureWaterDefaults');

/**
 * Seeds baseline configuration (global settings, campus service departments,
 * initial administrator account, and department staff accounts).
 * Does NOT insert any dummy, sample, or mock complaints.
 */
async function seedDatabase({ force = false } = {}) {
  const existingDepts = await Department.countDocuments();
  if (existingDepts > 0 && !force) {
    await ensureInitialAdmin();
    await ensureWaterDefaults();
    return { seeded: false };
  }

  if (force) {
    await Promise.all([
      AuditLog.deleteMany({}),
      Feedback.deleteMany({}),
      Notification.deleteMany({}),
      Complaint.deleteMany({}),
      User.deleteMany({}),
      Department.deleteMany({}),
      Settings.deleteMany({}),
    ]);
  }

  await Settings.findOneAndUpdate(
    { key: 'global' },
    {
      $setOnInsert: {
        key: 'global',
        campusName: 'CampusCare Institute of Technology',
        supportEmail: 'support@campuscare.edu',
        supportPhone: '+91 80 2345 6789',
        campusAddress: 'Administrative Block, Ground Floor, Campus Care Cell',
        allowAnonymousComplaints: true,
        autoMoveToReviewOnAssign: true,
        duplicateSimilarityThreshold: 0.55,
      },
    },
    { upsert: true }
  );

  const departments = await Department.insertMany([
    {
      name: 'IT & Network Support',
      code: 'IT',
      headName: 'Mr. Vikram Rao',
      contactEmail: 'it.support@campuscare.edu',
      description: 'Campus Wi-Fi, smart boards, computer labs, and LMS infrastructure.',
    },
    {
      name: 'Electrical & Maintenance',
      code: 'ELEC',
      headName: 'Mr. Rajesh Menon',
      contactEmail: 'electrical@campuscare.edu',
      description: 'Lighting, air conditioning, backup generators, and classroom power.',
    },
    {
      name: 'Hostel & Mess Administration',
      code: 'HOSTEL',
      headName: 'Dr. Kavita Deshmukh',
      contactEmail: 'hostel@campuscare.edu',
      description: 'Hostel rooms, plumbing, drinking water, dining hygiene, and laundry.',
    },
    {
      name: 'Sanitation & Campus Housekeeping',
      code: 'SAN',
      headName: 'Ms. Sunita Hegde',
      contactEmail: 'housekeeping@campuscare.edu',
      description: 'Restrooms, corridors, waste management, and campus cleanliness.',
    },
    {
      name: 'Library & Academic Facilities',
      code: 'LIB',
      headName: 'Dr. Prakash Iyer',
      contactEmail: 'library@campuscare.edu',
      description: 'Central library reading rooms, seating, lab equipment, and classrooms.',
    },
  ]);

  const deptByCode = Object.fromEntries(departments.map((d) => [d.code, d]));
  await ensureInitialAdmin();
  await ensureWaterDefaults();

  const staffPass = process.env.SEED_DEMO_PASSWORD || 'Password@123';
  const staffPassHash = await User.hashPassword(staffPass);

  const staffUsers = [
    {
      fullName: 'Karthik Reddy',
      email: 'itstaff@campuscare.edu',
      role: 'staff',
      department: deptByCode.IT.name,
      assignedDepartment: deptByCode.IT._id,
      passwordHash: staffPassHash,
    },
    {
      fullName: 'Ananya Verma',
      email: 'hostelstaff@campuscare.edu',
      role: 'staff',
      department: deptByCode.HOSTEL.name,
      assignedDepartment: deptByCode.HOSTEL._id,
      passwordHash: staffPassHash,
    },
    {
      fullName: 'Suresh Nair',
      email: 'elecstaff@campuscare.edu',
      role: 'staff',
      department: deptByCode.ELEC.name,
      assignedDepartment: deptByCode.ELEC._id,
      passwordHash: staffPassHash,
    },
  ];
  for (const staff of staffUsers) {
    await User.findOneAndUpdate(
      { email: staff.email },
      { $setOnInsert: staff },
      { upsert: true }
    );
  }

  const demoStudentEmail = (process.env.DEMO_STUDENT_EMAIL || 'student@campuscare.edu')
    .toLowerCase()
    .trim();
  const demoStudentPass = process.env.DEMO_STUDENT_PASSWORD || 'Student@2026';
  const demoStudentHash = await User.hashPassword(demoStudentPass);
  await User.findOneAndUpdate(
    { email: demoStudentEmail },
    {
      $setOnInsert: {
        fullName: 'Campus Student',
        studentId: '3BR26CS001',
        email: demoStudentEmail,
        department: 'Computer Science',
        yearSemester: '3rd Year / 5th Sem',
        role: 'student',
        passwordHash: demoStudentHash,
        isActive: true,
        isEmailVerified: false,
      },
    },
    { upsert: true }
  );

  await flushDB();
  console.log(
    `CampusCare baseline initialized (${departments.length} departments, 0 dummy complaints).`
  );
  return { seeded: true };
}

if (require.main === module) {
  (async () => {
    try {
      await connectDB();
      await seedDatabase({ force: true });
      await disconnectDB();
      process.exit(0);
    } catch (err) {
      console.error('Seeding failed:', err);
      process.exit(1);
    }
  })();
}

module.exports = { seedDatabase };

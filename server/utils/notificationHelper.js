const Notification = require('../models/Notification');
const User = require('../models/User');

async function createNotification({ recipient, complaint, complaintCode, title, message, type }) {
  if (!recipient) return null;
  try {
    return await Notification.create({
      recipient,
      complaint: complaint || null,
      complaintCode: complaintCode || '',
      title,
      message,
      type: type || 'status_change',
    });
  } catch (err) {
    console.error('Notification creation error:', err.message);
    return null;
  }
}

async function notifyAdmins({ complaint, complaintCode, title, message, type }) {
  try {
    const admins = await User.find({ role: 'admin', isActive: { $ne: false } }).select('_id');
    if (admins.length === 0) return;
    await Notification.insertMany(
      admins.map((a) => ({
        recipient: a._id,
        complaint: complaint || null,
        complaintCode: complaintCode || '',
        title,
        message,
        type: type || 'registered',
      }))
    );
  } catch (err) {
    console.error('Admin notification error:', err.message);
  }
}

module.exports = { createNotification, notifyAdmins };

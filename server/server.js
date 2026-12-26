require('dotenv').config();
const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');

const { connectDB, disconnectDB } = require('./config/db');
const { seedDatabase } = require('./seed/seedData');
const { ensureInitialAdmin } = require('./utils/ensureAdmin');
const { ensureWaterDefaults } = require('./utils/ensureWaterDefaults');
const { errorHandler } = require('./middleware/errorHandler');

const publicRoutes = require('./routes/publicRoutes');
const authRoutes = require('./routes/authRoutes');
const complaintRoutes = require('./routes/complaintRoutes');
const departmentRoutes = require('./routes/departmentRoutes');
const adminRoutes = require('./routes/adminRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const feedbackRoutes = require('./routes/feedbackRoutes');
const aiRoutes = require('./routes/aiRoutes');
const waterCategoryRoutes = require('./routes/waterCategoryRoutes');
const waterStationRoutes = require('./routes/waterStationRoutes');
const agentRoutes = require('./routes/agentRoutes');

const app = express();

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);
app.use(
  cors({
    origin: process.env.CLIENT_URL || true,
    credentials: true,
  })
);
app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true }));

// Static folder for uploaded complaint evidence images
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'CampusCare API', timestamp: new Date().toISOString() });
});

app.use('/api/public', publicRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/complaints', complaintRoutes);
app.use('/api/departments', departmentRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/feedback', feedbackRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/categories', waterCategoryRoutes);
app.use('/api/water-stations', waterStationRoutes);
app.use('/api/agent', agentRoutes);

app.use((_req, res) => {
  res.status(404).json({ message: 'API endpoint not found.' });
});

app.use(errorHandler);

const PORT = process.env.PORT || 5000;

async function startServer() {
  try {
    if (!process.env.JWT_SECRET || !process.env.JWT_SECRET.trim()) {
      throw new Error(
        'JWT_SECRET is missing in server/.env. Copy server/.env.example to server/.env and set a strong JWT_SECRET.'
      );
    }
    await connectDB();
    if (process.env.AUTO_SEED === 'true') {
      await seedDatabase();
    }
    await ensureInitialAdmin();
    await ensureWaterDefaults();
    const server = app.listen(PORT, () => {
      console.log(`CampusCare API server listening on http://localhost:${PORT}`);
    });

    const shutdown = async () => {
      server.close(async () => {
        await disconnectDB();
        process.exit(0);
      });
    };
    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
    process.on('SIGBREAK', shutdown);
  } catch (err) {
    console.error('Failed to start server:', err);
    process.exit(1);
  }
}

startServer();

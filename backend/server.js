
const dns = require('dns');

// Use public DNS resolvers to fix MongoDB Atlas SRV lookup failures.
dns.setServers(['1.1.1.1', '8.8.8.8']);

const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const rateLimit = require('express-rate-limit');

require('dotenv').config({ path: './.env' });

const app = express();

// ==========================================
// SECURITY MIDDLEWARE
// ==========================================

app.use(helmet());
app.use(compression());

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10000,
  message: 'Too many requests from this IP, please try again later.'
});

app.use(limiter);

// ==========================================
// CORS CONFIGURATION
// ==========================================

app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:5173',
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  exposedHeaders: ['Content-Type', 'Authorization']
}));

app.options('*', cors());

// ==========================================
// BODY PARSING
// ==========================================

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ==========================================
// DATABASE CONNECTION
// ==========================================

let connecting = null;

async function connectDB() {
  if (mongoose.connection.readyState === 1) {
    return;
  }

  if (mongoose.connection.readyState === 0) {
    connecting = null;
  }

  if (!connecting) {
    if (!process.env.MONGODB_URI) {
      throw new Error('MONGODB_URI is missing from backend .env');
    }

    connecting = mongoose
      .connect(process.env.MONGODB_URI, {
        serverSelectionTimeoutMS: 20000,
        maxPoolSize: 5
      })
      .then(() => {
        console.log('MongoDB connected successfully');
      })
      .catch((err) => {
        connecting = null;
        console.error('MongoDB connection error:', err.message);
        throw err;
      });
  }

  await connecting;
}

// ==========================================
// DATABASE MIDDLEWARE
// ==========================================

app.use(async (req, res, next) => {
  try {
    await connectDB();
    next();
  } catch (err) {
    res.status(500).json({
      success: false,
      message: 'Database connection failed',
      error: err.message
    });
  }
});

// ==========================================
// API ROUTES
// ==========================================

app.use('/api/auth', require('./routes/auth'));
app.use('/api/patients', require('./routes/patients'));
app.use('/api/doctors', require('./routes/doctors'));
app.use('/api/appointments', require('./routes/appointments'));
app.use('/api/medical-records', require('./routes/medicalRecords'));
app.use('/api/health-cards', require('./routes/healthCards'));
app.use('/api/notifications', require('./routes/notifications'));
app.use('/api/users', require('./routes/users'));
app.use('/api/scheduling', require('./routes/scheduling'));
app.use('/api/billing', require('./routes/billing'));
app.use('/api/dashboard', require('./routes/dashboard'));
app.use('/api/catalog', require('./routes/catalog'));

// ==========================================
// HEALTH CHECK
// ==========================================

app.get('/api/health', (req, res) => {
  res.status(200).json({
    status: 'success',
    message: 'Hospital Management API is running',
    database: mongoose.connection.readyState === 1
      ? 'connected'
      : 'disconnected',
    timestamp: new Date().toISOString()
  });
});

// ==========================================
// ERROR HANDLING
// ==========================================

app.use((err, req, res, next) => {
  console.error(err.stack);

  res.status(500).json({
    status: 'error',
    message: 'Something went wrong!',
    error: process.env.NODE_ENV === 'development'
      ? err.message
      : 'Internal server error'
  });
});

// ==========================================
// 404 HANDLER
// ==========================================

app.use('*', (req, res) => {
  res.status(404).json({
    status: 'error',
    message: 'Route not found'
  });
});

// ==========================================
// START SERVER
// ==========================================

const PORT = process.env.PORT || 5000;

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Hospital Patient API running on port ${PORT}`);
  console.log('Network access enabled');
  console.log('DNS resolvers: Cloudflare and Google');
});

module.exports = app;

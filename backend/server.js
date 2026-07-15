require('dotenv').config();
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const passport = require('passport');

const connectDB = require('./config/db');
require('./config/passport')(passport);

const authRoutes = require('./routes/auth.routes');
const incidentRoutes = require('./routes/incident.routes');

const app = express();
const server = http.createServer(app);

// ── Socket.io ─────────────────────────────────────────────────────────────
const io = new Server(server, {
  cors: {
    origin: process.env.FRONTEND_URL || 'http://localhost:5173',
    methods: ['GET', 'POST'],
    credentials: true,
  },
});

app.set('io', io);

io.on('connection', (socket) => {
  console.log(`[Socket] Client connected: ${socket.id}`);
  socket.on('disconnect', () => {
    console.log(`[Socket] Client disconnected: ${socket.id}`);
  });
});

// ── Middleware ────────────────────────────────────────────────────────────
app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' },
  crossOriginOpenerPolicy: false,
  contentSecurityPolicy: false,
}));

app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:5173',
  credentials: true,
}));
app.use(express.json({ limit: '20mb' }));
app.use(express.urlencoded({ extended: true, limit: '20mb' }));
app.use(morgan(process.env.NODE_ENV === 'development' ? 'dev' : 'combined'));
app.use(passport.initialize());

// ── Routes ────────────────────────────────────────────────────────────────
app.use('/api/auth', authRoutes);
app.use('/api/incidents', incidentRoutes);

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// ── 404 & Error Handlers ──────────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ success: false, message: 'Route not found' });
});

app.use((err, req, res, next) => {
  console.error('[Error]', err.stack);
  res.status(err.status || 500).json({
    success: false,
    message: err.message || 'Internal server error',
  });
});

// ── Start ─────────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 3000;

// FIX: Catch DB connection failure gracefully instead of crashing
connectDB()
  .then(() => {
    server.listen(PORT, () => {
      console.log(`\n[Server] ✅  Running on http://localhost:${PORT}`);
      console.log(`[Env]    NODE_ENV = ${process.env.NODE_ENV || 'development'}`);
      console.log(`[ML]     Python API expected at ${process.env.PYTHON_API_URL || 'http://localhost:8000'}`);
      console.log(`[OAuth]  Google callback: ${process.env.GOOGLE_CALLBACK_URL || '(not set)'}\n`);
    });
  })
  .catch((err) => {
    console.error('\n[DB] ❌  MongoDB connection failed:', err.message);
    console.error('[DB]    Check your MONGODB_URI in backend/.env');
    console.error('[DB]    Is MongoDB running? Is your Atlas cluster accessible?\n');
    process.exit(1);   // Exit cleanly so nodemon can show the real error
  });

// ── Unhandled errors — prevent silent crashes ─────────────────────────────
process.on('unhandledRejection', (reason) => {
  console.error('[Process] Unhandled Promise Rejection:', reason);
});

process.on('uncaughtException', (err) => {
  console.error('[Process] Uncaught Exception:', err.message);
  process.exit(1);
});
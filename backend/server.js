// backend/server.js
'use strict';

require('dotenv').config();

const express = require('express');
const cors    = require('cors');

// Pool must be required AFTER dotenv so env vars are loaded
const pool = require('./config/db');

const app = express();

app.use(cors());
app.use(express.json({ limit: '10mb' }));

// ── API routes ──────────────────────────────────────────────────────────────
app.use('/api/employees', require('./routes/Employees'));
app.use('/api/colleges',  require('./routes/Colleges'));
app.use('/api/payroll',   require('./routes/Payroll'));
app.use('/api/excel',     require('./routes/excel'));
app.use('/api/email',     require('./routes/email'));

// ── Health check ────────────────────────────────────────────────────────────
app.get('/', (_req, res) => res.json({ status: 'ok', uptime: process.uptime() }));

// ── DB connectivity check on startup ────────────────────────────────────────
pool.query('SELECT 1')
  .then(() => console.log('PostgreSQL connected'))
  .catch((err) => {
    console.error('PostgreSQL connection failed on startup:', err.message);
  });

// ── Start server ────────────────────────────────────────────────────────────
const PORT   = parseInt(process.env.PORT || '5000');
const server = app.listen(PORT, () => {
  console.log(`Backend server listening on port ${PORT}`);
});

// ── Graceful shutdown ───────────────────────────────────────────────────────
process.on('unhandledRejection', (err) => {
  console.error('Unhandled Rejection:', err && err.message ? err.message : err);
});

process.on('uncaughtException', (err) => {
  console.error('Uncaught Exception:', err && err.stack ? err.stack : err);
  // Allow a short delay for logs to flush, then exit with non-zero code
  setTimeout(() => process.exit(1), 100);
});

process.on('SIGINT', () => {
  console.log('SIGINT received, shutting down gracefully.');
  server.close(() => {
    pool.end(() => {
      console.log('Pool closed. Exiting.');
      process.exit(0);
    });
  });
});

process.on('SIGTERM', () => {
  console.log('SIGTERM received, shutting down gracefully.');
  server.close(() => {
    pool.end(() => process.exit(0));
  });
});

module.exports = app;
// backend/config/db.js
'use strict';

const { Pool } = require('pg');

// If essential DB credentials are missing, export a stub that throws clear errors when used.
if (!process.env.DATABASE_URL && !process.env.DB_PASSWORD) {
  console.error('WARNING: DB credentials not found (DATABASE_URL or DB_PASSWORD). Database calls will fail.');
  const err = new Error('DB credentials missing. Set DATABASE_URL or DB_PASSWORD in backend/.env or environment');
  module.exports = {
    query: async () => { throw err; },
    connect: async () => { throw err; },
    end: async () => {},
    on: () => {},
  };
  return;
}

const pool = process.env.DATABASE_URL
  ? new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: false,
      max: 10,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 5_000,
      statement_timeout: 60_000,
    })
  : new Pool({
      host:     process.env.DB_HOST     || 'localhost',
      port:     parseInt(process.env.DB_PORT || '5432'),
      user:     process.env.DB_USER     || 'postgres',
      password: process.env.DB_PASSWORD,
      database: process.env.DB_NAME     || 'payroll_db',
      ssl: false,
      max: 10,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 5_000,
      statement_timeout: 60_000,
    });

pool.on('error', (err) => {
  console.error('Unexpected PostgreSQL pool error:', err.message);
});

module.exports = pool;
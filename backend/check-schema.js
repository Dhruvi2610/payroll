require('dotenv').config();
const { Pool } = require('pg');
const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: process.env.DB_PORT || 5432,
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME || 'payroll_db',
});

async function run() {
  // Get all columns of payroll_records
  const { rows } = await pool.query(`
    SELECT column_name, data_type
    FROM information_schema.columns
    WHERE table_name = 'payroll_records'
    ORDER BY ordinal_position
  `);
  console.log('\npayroll_records columns:');
  rows.forEach(r => console.log(' ', r.column_name, '-', r.data_type));

  // Also check employees table
  const { rows: emp } = await pool.query(`
    SELECT column_name FROM information_schema.columns
    WHERE table_name = 'employees' ORDER BY ordinal_position
  `);
  console.log('\nemployees columns:');
  emp.forEach(r => console.log(' ', r.column_name));

  await pool.end();
}
run().catch(e => { console.error(e.message); pool.end(); });

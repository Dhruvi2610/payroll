require('dotenv').config();
const { Pool } = require('pg');
const pool = new Pool({
  host: process.env.DB_HOST, port: process.env.DB_PORT,
  user: process.env.DB_USER, password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
});
pool.query(`
  SELECT column_name, is_nullable, column_default
  FROM information_schema.columns
  WHERE table_name IN ('payroll_records','employees')
    AND is_nullable = 'NO'
    AND column_default IS NULL
  ORDER BY table_name, column_name
`).then(r => {
  console.log('NOT NULL columns with no default:');
  r.rows.forEach(row => console.log(' ', row.table_name, '-', row.column_name));
  pool.end();
}).catch(e => { console.error(e.message); pool.end(); });

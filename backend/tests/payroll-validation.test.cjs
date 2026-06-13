const path = require('node:path');
const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
require('dotenv').config({ path: path.resolve(__dirname, '..', '.env') });

async function postInvalidMonth() {
  const app = express();
  app.use(express.json());
  app.use('/api/payroll', require('../routes/Payroll.js'));

  const server = app.listen(0);
  try {
    const port = server.address().port;
    const response = await fetch(`http://127.0.0.1:${port}/api/payroll/save-records`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        college_id: 1,
        month: 0,
        year: 2026,
        employees: [{ id: 1 }],
      }),
    });

    const body = await response.json();
    return { status: response.status, body };
  } finally {
    server.close();
  }
}

test('save-records rejects invalid month values before touching the database', async () => {
  const result = await postInvalidMonth();

  assert.equal(result.status, 400);
  assert.deepEqual(result.body, { error: 'month must be a number between 1 and 12' });
});

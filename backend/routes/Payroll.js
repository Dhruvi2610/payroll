// backend/routes/Payroll.js
const express = require('express');
const { param, validationResult } = require('express-validator');
const pool = require('../config/db');
const router = express.Router();

const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
  next();
};

function validateMonthValue(month) {
  const parsed = parseInt(month, 10);
  if (Number.isNaN(parsed) || parsed < 1 || parsed > 12) {
    return { ok: false, error: 'month must be a number between 1 and 12' };
  }
  return { ok: true, value: parsed };
}

// ── GET /api/payroll/saved-months ──
router.get('/saved-months', async (req, res) => {
  const { college_id } = req.query;
  if (!college_id)
    return res.status(400).json({ error: 'college_id is required' });
  try {
    const { rows } = await pool.query(
      `SELECT DISTINCT month, year, COUNT(*) AS employee_count
       FROM payroll_records
       WHERE college_id = $1
       GROUP BY month, year
       ORDER BY year DESC, month DESC`,
      [college_id]
    );
    res.json(rows.map(r => ({
      month: parseInt(r.month),
      year:  parseInt(r.year),
      employeeCount: parseInt(r.employee_count),
    })));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch saved months' });
  }
});

// ── GET /api/payroll/dashboard ──
router.get('/dashboard', async (req, res) => {
  const { college_id, month, year } = req.query;
  if (!college_id || !month || !year)
    return res.status(400).json({ error: 'college_id, month and year are required' });
  try {
    const summary = await pool.query(
      `SELECT
         COUNT(*)                                                                                                                   AS total_employees,
         COALESCE(SUM(gross_total), 0)                                                                                             AS total_gross,
         COALESCE(SUM(total_govt_deduction + other_deduction + lic + smes_advance + recovery + society_credit + jr_college_credit), 0) AS total_deductions,
         COALESCE(SUM(net_salary), 0)                                                                                              AS total_net,
         COALESCE(SUM(da), 0)                                                                                                      AS total_da,
         COALESCE(SUM(hra), 0)                                                                                                     AS total_hra,
         COALESCE(SUM(nps14 + nps10), 0)                                                                                           AS total_nps,
         COALESCE(SUM(gpf_subscription), 0)                                                                                        AS total_gpf,
         COALESCE(SUM(income_tax), 0)                                                                                              AS total_income_tax,
         COALESCE(SUM(professional_tax), 0)                                                                                        AS total_professional_tax
       FROM payroll_records
       WHERE college_id=$1 AND month=$2 AND year=$3`,
      [college_id, month, year]
    );

    const selMonth  = parseInt(month);
    const selYear   = parseInt(year);
    const startDate = new Date(selYear, selMonth - 1 - 11, 1);
    const startMonth = startDate.getMonth() + 1;
    const startYear  = startDate.getFullYear();

    const trend = await pool.query(
      `SELECT month, year,
              COALESCE(SUM(gross_total),0) AS total_gross,
              COALESCE(SUM(net_salary),0)  AS total_net,
              COALESCE(SUM(total_govt_deduction + other_deduction + lic + smes_advance + recovery + society_credit + jr_college_credit),0) AS total_deductions
       FROM payroll_records
       WHERE college_id=$1
         AND (year * 100 + month) >= ($2::int * 100 + $3::int)
         AND (year * 100 + month) <= ($4::int * 100 + $5::int)
       GROUP BY month, year ORDER BY year, month`,
      [college_id, startYear, startMonth, selYear, selMonth]
    );

    const deductions = await pool.query(
      `SELECT
         COALESCE(SUM(nps14+nps10),0)      AS nps,
         COALESCE(SUM(gpf_subscription),0)  AS gpf,
         COALESCE(SUM(income_tax),0)        AS income_tax,
         COALESCE(SUM(professional_tax),0)  AS professional_tax
       FROM payroll_records WHERE college_id=$1 AND year=$2`,
      [college_id, year]
    );

    res.json({
      summary: {
        ...summary.rows[0],
        total_employees: parseInt(summary.rows[0].total_employees),
        total_gross:      parseFloat(summary.rows[0].total_gross),
        total_deductions: parseFloat(summary.rows[0].total_deductions),
        total_net:        parseFloat(summary.rows[0].total_net),
      },
      trend: trend.rows.map(r => ({
        month: r.month, year: r.year,
        salary:     parseFloat(r.total_gross),
        deductions: parseFloat(r.total_deductions),
        net:        parseFloat(r.total_net),
      })),
      deductionBreakdown: [
        { name: 'NPS',              value: parseFloat(deductions.rows[0].nps) },
        { name: 'GPF',              value: parseFloat(deductions.rows[0].gpf) },
        { name: 'Income Tax',       value: parseFloat(deductions.rows[0].income_tax) },
        { name: 'Professional Tax', value: parseFloat(deductions.rows[0].professional_tax) },
      ].map((d, _, arr) => {
        const total = arr.reduce((s, x) => s + x.value, 0);
        return { ...d, percentage: total > 0 ? Math.round((d.value / total) * 100) : 0 };
      }),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch dashboard data' });
  }
});

// ── GET /api/payroll/yearly ──
router.get('/yearly', async (req, res) => {
  const { college_id, year } = req.query;
  if (!college_id || !year)
    return res.status(400).json({ error: 'college_id and year are required' });
  try {
    const { rows } = await pool.query(
      `SELECT month,
              COALESCE(SUM(gross_total),0)                                                                                             AS salary,
              COALESCE(SUM(total_govt_deduction + other_deduction + lic + smes_advance + recovery + society_credit + jr_college_credit),0) AS deductions,
              COALESCE(SUM(net_salary),0)                                                                                              AS net
       FROM payroll_records
       WHERE college_id=$1 AND year=$2
       GROUP BY month ORDER BY month`,
      [college_id, year]
    );
    const MONTHS_SHORT = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
    const monthly = MONTHS_SHORT.map((name, i) => {
      const found = rows.find(r => parseInt(r.month) === i + 1);
      return {
        month:      name,
        salary:     found ? parseFloat(found.salary)     : 0,
        deductions: found ? parseFloat(found.deductions) : 0,
        net:        found ? parseFloat(found.net)        : 0,
      };
    });
    res.json({ monthly });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch yearly report' });
  }
});

// ── GET /api/payroll — paginated list ──
router.get('/', async (req, res) => {
  const { college_id, month, year, payment_status, search, page = 1, limit = 200 } = req.query;
  const conditions = [], params = [];
  if (college_id)     { params.push(parseInt(college_id)); conditions.push(`pr.college_id=$${params.length}`); }
  if (month)          { params.push(parseInt(month));      conditions.push(`pr.month=$${params.length}`); }
  if (year)           { params.push(parseInt(year));       conditions.push(`pr.year=$${params.length}`); }
  if (payment_status) { params.push(payment_status);       conditions.push(`pr.payment_status=$${params.length}`); }
  if (search)         { params.push(`%${search}%`);        conditions.push(`e.name ILIKE $${params.length}`); }
  const where  = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const offset = (parseInt(page) - 1) * parseInt(limit);
  try {
    const countRes = await pool.query(
      `SELECT COUNT(*) FROM payroll_records pr JOIN employees e ON e.id=pr.employee_id ${where}`, params
    );
    params.push(parseInt(limit), offset);
    const { rows } = await pool.query(
      `SELECT pr.*, e.name AS employee_name, e.designation, e.pay_scale,
              e.date_of_appointment, e.date_of_increment, e.date_of_birth,
              e.date_of_retirement, e.email, e.bank_account_no,
              e.sno, e.is_manual_override
       FROM payroll_records pr
       JOIN employees e ON e.id=pr.employee_id
       ${where}
       ORDER BY e.sno ASC
       LIMIT $${params.length-1} OFFSET $${params.length}`,
      params
    );
    res.json({
      data: rows.map(r => ({
        id: r.id, collegeId: r.college_id, employeeId: r.employee_id,
        sno: r.sno, name: r.employee_name, designation: r.designation,
        payScale: r.pay_scale,
        dateOfAppointment: r.date_of_appointment, dateOfIncrement: r.date_of_increment,
        dateOfBirth: r.date_of_birth, dateOfRetirement: r.date_of_retirement,
        email: r.email, month: r.month, year: r.year,
        basicPay:            parseFloat(r.basic_pay           || 0),
        gradePay:            parseFloat(r.grade_pay           || 0),
        daArrears:           parseFloat(r.da_arrears          || 0),
        da:                  parseFloat(r.da                  || 0),
        hra:                 parseFloat(r.hra                 || 0),
        hraArrears:          parseFloat(r.hra_arrears         || 0),
        cla:                 parseFloat(r.cla                 || 0),
        ta:                  parseFloat(r.ta                  || 0),
        otherAllowances:     parseFloat(r.other_allowances    || 0),
        nps14Basic:          parseFloat(r.nps14_basic         || 0),
        nps14DaArrears:      parseFloat(r.nps14_da_arrears    || 0),
        grossTotal:          parseFloat(r.gross_total         || 0),
        gpfSubscription:     parseFloat(r.gpf_subscription    || 0),
        nps14:               parseFloat(r.nps14               || 0),
        nps14DArrears:       parseFloat(r.nps14_d_arrears     || 0),
        nps10:               parseFloat(r.nps10               || 0),
        nps10DArrears:       parseFloat(r.nps10_d_arrears     || 0),
        totalGpfDcps:        parseFloat(r.total_gpf_dcps      || 0),
        incomeTax:           parseFloat(r.income_tax          || 0),
        professionalTax:     parseFloat(r.professional_tax    || 0),
        totalGovtDeduction:  parseFloat(r.total_govt_deduction|| 0),
        otherDeduction:      parseFloat(r.other_deduction     || 0),
        lic:                 parseFloat(r.lic                 || 0),
        smesAdvance:         parseFloat(r.smes_advance        || 0),
        recovery:            parseFloat(r.recovery            || 0),
        societyCredit:       parseFloat(r.society_credit      || 0),
        jrCollegeCredit:     parseFloat(r.jr_college_credit   || 0),
        netSalary:           parseFloat(r.net_salary          || 0),
        bankAccountNo:       r.bank_account_no || '',
        paymentStatus: r.payment_status, paymentDate: r.payment_date,
        isManualOverride: r.is_manual_override ?? {},
      })),
      total: parseInt(countRes.rows[0].count),
      page: parseInt(page), limit: parseInt(limit),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch payroll records' });
  }
});

// ── POST /api/payroll/save-records ──
router.post('/save-records', async (req, res) => {
  const { college_id, month, year, employees } = req.body;

  if (college_id == null || month == null || year == null)
    return res.status(400).json({ error: 'college_id, month and year are required' });
  const monthCheck = validateMonthValue(month);
  if (!monthCheck.ok)
    return res.status(400).json({ error: monthCheck.error });
  if (!Array.isArray(employees) || employees.length === 0)
    return res.status(400).json({ error: 'employees array is required and must not be empty' });

  // FIX #15: guard against unreasonably large payloads
  if (employees.length > 1000)
    return res.status(400).json({ error: 'Too many records in one request (max 1000)' });

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    let count = 0;
    for (const e of employees) {
      // FIX #12: guard against missing employeeId
      const employeeId = e.employeeId ?? e.id;
      if (!employeeId) throw new Error(`Missing employeeId for record: ${JSON.stringify(e)}`);

      await client.query(
        `INSERT INTO payroll_records (
           college_id, employee_id, month, year,
           basic_pay, grade_pay, da_arrears, da, hra, hra_arrears,
           cla, ta, other_allowances, nps14_basic, nps14_da_arrears,
           gross_total, gpf_subscription, nps14, nps14_d_arrears,
           nps10, nps10_d_arrears, total_gpf_dcps, income_tax,
           professional_tax, total_govt_deduction, other_deduction,
           lic, smes_advance, recovery, society_credit, jr_college_credit,
           net_salary
         ) VALUES (
           $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,
           $16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27,$28,$29,$30,$31,$32
         )
         ON CONFLICT (employee_id, month, year)
         DO UPDATE SET
           basic_pay=$5, grade_pay=$6, da_arrears=$7, da=$8, hra=$9, hra_arrears=$10,
           cla=$11, ta=$12, other_allowances=$13, nps14_basic=$14, nps14_da_arrears=$15,
           gross_total=$16, gpf_subscription=$17, nps14=$18, nps14_d_arrears=$19,
           nps10=$20, nps10_d_arrears=$21, total_gpf_dcps=$22, income_tax=$23,
           professional_tax=$24, total_govt_deduction=$25, other_deduction=$26,
           lic=$27, smes_advance=$28, recovery=$29, society_credit=$30,
           jr_college_credit=$31, net_salary=$32, updated_at=NOW()`,
        [
          college_id, employeeId, month, year,
          e.basicPay    || 0, e.gradePay       || 0, e.daArrears      || 0,
          e.da          || 0, e.hra            || 0, e.hraArrears     || 0,
          e.cla         || 0, e.ta             || 0, e.otherAllowances|| 0,
          e.nps14Basic  || 0, e.nps14DaArrears || 0,
          e.grossTotal  || 0, e.gpfSubscription|| 0,
          e.nps14       || 0, e.nps14DArrears  || 0,
          e.nps10       || 0, e.nps10DArrears  || 0,
          e.totalGpfDcps|| 0, e.incomeTax      || 0,
          e.professionalTax   || 0,
          e.totalGovtDeduction|| 0,
          e.otherDeduction    || 0,
          e.lic               || 0,
          e.smesAdvance       || 0,
          e.recovery          || 0,
          e.societyCredit     || 0,
          e.jrCollegeCredit   || 0,
          e.netSalary         || 0,
        ]
      );
      count++;
    }
    await client.query('COMMIT');
    res.status(201).json({ message: `${count} payroll records saved for ${month}/${year}`, count });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('save-records error:', err);
    res.status(500).json({ error: 'Failed to save payroll records', detail: err.message });
  } finally {
    client.release();
  }
});

// ── shared helper used by /snapshot and /bulk-generate ──
// FIX #4: employee fetch moved INSIDE the transaction to prevent race condition
async function performSnapshot(college_id, month, year) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // fetch employees inside the transaction so the read is consistent
    const { rows: employees } = await client.query(
      `SELECT * FROM employees WHERE college_id=$1 AND status='active'`,
      [college_id]
    );
    if (!employees.length) {
      await client.query('ROLLBACK');
      return { message: 'No active employees found', count: 0 };
    }

    let count = 0;
    for (const e of employees) {
      await client.query(
        `INSERT INTO payroll_records (
           college_id, employee_id, month, year,
           basic_pay, grade_pay, da_arrears, da, hra, hra_arrears,
           cla, ta, other_allowances, nps14_basic, nps14_da_arrears,
           gross_total, gpf_subscription, nps14, nps14_d_arrears,
           nps10, nps10_d_arrears, total_gpf_dcps, income_tax,
           professional_tax, total_govt_deduction, other_deduction,
           lic, smes_advance, recovery, society_credit, jr_college_credit,
           net_salary
         ) VALUES (
           $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,
           $16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27,$28,$29,$30,$31,$32
         )
         ON CONFLICT (employee_id, month, year)
         DO UPDATE SET
           basic_pay=$5, grade_pay=$6, da_arrears=$7, da=$8, hra=$9, hra_arrears=$10,
           cla=$11, ta=$12, other_allowances=$13, nps14_basic=$14, nps14_da_arrears=$15,
           gross_total=$16, gpf_subscription=$17, nps14=$18, nps14_d_arrears=$19,
           nps10=$20, nps10_d_arrears=$21, total_gpf_dcps=$22, income_tax=$23,
           professional_tax=$24, total_govt_deduction=$25, other_deduction=$26,
           lic=$27, smes_advance=$28, recovery=$29, society_credit=$30,
           jr_college_credit=$31, net_salary=$32, updated_at=NOW()`,
        [
          e.college_id, e.id, month, year,
          e.basic_pay    || 0, e.grade_pay        || 0, e.da_arrears       || 0,
          e.da           || 0, e.hra              || 0, e.hra_arrears      || 0,
          e.cla          || 0, e.ta               || 0, e.other_allowances || 0,
          e.nps14_basic  || 0, e.nps14_da_arrears || 0,
          e.gross_total  || 0, e.gpf_subscription || 0,
          e.nps14        || 0, e.nps14_d_arrears  || 0,
          e.nps10        || 0, e.nps10_d_arrears  || 0,
          e.total_gpf_dcps       || 0, e.income_tax          || 0,
          e.professional_tax     || 0,
          e.total_govt_deduction || 0,
          e.other_deduction      || 0,
          e.lic                  || 0, e.smes_advance        || 0,
          e.recovery             || 0, e.society_credit      || 0,
          e.jr_college_credit    || 0,
          e.net_salary           || 0,
        ]
      );
      count++;
    }
    await client.query('COMMIT');
    return { message: `${count} payroll records saved for ${month}/${year}`, count };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

// ── POST /api/payroll/snapshot ──
router.post('/snapshot', async (req, res) => {
  const { college_id, month, year } = req.body;
  if (college_id == null || month == null || year == null)
    return res.status(400).json({ error: 'college_id, month and year are required' });
  const monthCheck = validateMonthValue(month);
  if (!monthCheck.ok)
    return res.status(400).json({ error: monthCheck.error });
  try {
    const result = await performSnapshot(college_id, month, year);
    res.status(201).json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to save payroll snapshot' });
  }
});

// ── POST /api/payroll/bulk-generate ──
router.post('/bulk-generate', async (req, res) => {
  const { college_id, month, year } = req.body;
  if (college_id == null || month == null || year == null)
    return res.status(400).json({ error: 'college_id, month and year are required' });
  const monthCheck = validateMonthValue(month);
  if (!monthCheck.ok)
    return res.status(400).json({ error: monthCheck.error });
  try {
    const result = await performSnapshot(college_id, month, year);
    res.status(201).json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to bulk generate payroll' });
  }
});

// ── PUT /api/payroll/:id ──
// FIX #9: added console.error so update failures appear in logs
router.put('/:id', param('id').isInt(), validate, async (req, res) => {
  const { payment_status, payment_date } = req.body;
  try {
    const { rows } = await pool.query(
      `UPDATE payroll_records
       SET payment_status=COALESCE($1,payment_status),
           payment_date=COALESCE($2,payment_date)
       WHERE id=$3 RETURNING id, payment_status, payment_date`,
      [payment_status, payment_date, parseInt(req.params.id)]
    );
    if (!rows.length) return res.status(404).json({ error: 'Record not found' });
    res.json(rows[0]);
  } catch (err) {
    console.error(err); // FIX #9
    res.status(500).json({ error: 'Failed to update payroll record' });
  }
});

module.exports = router;
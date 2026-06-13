// backend/routes/Employees.js

const express = require('express');
const { body, param, validationResult } = require('express-validator');
const pool = require('../config/db');
const router = express.Router();

const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
  next();
};

function toEmployee(row) {
  return {
    id: row.id,
    collegeId: row.college_id,
    sno: row.sno,
    name: row.name,
    designation: row.designation,
    payScale: row.pay_scale,
    dateOfAppointment: row.date_of_appointment,
    dateOfIncrement:   row.date_of_increment,
    dateOfBirth:       row.date_of_birth,
    dateOfRetirement:  row.date_of_retirement,
    email: row.email,
    bankAccountNo: row.bank_account_no || '',
    status: row.status,
    retiredMonth: row.retired_month ?? null,
    retiredYear:  row.retired_year  ?? null,
    basicPay:            parseFloat(row.basic_pay            || 0),
    gradePay:            parseFloat(row.grade_pay            || 0),
    daArrears:           parseFloat(row.da_arrears           || 0),
    da:                  parseFloat(row.da                   || 0),
    hra:                 parseFloat(row.hra                  || 0),
    hraArrears:          parseFloat(row.hra_arrears          || 0),
    cla:                 parseFloat(row.cla                  || 0),
    ta:                  parseFloat(row.ta                   || 0),
    otherAllowances:     parseFloat(row.other_allowances     || 0),
    nps14Basic:          parseFloat(row.nps14_basic          || 0),
    nps14DaArrears:      parseFloat(row.nps14_da_arrears     || 0),
    grossTotal:          parseFloat(row.gross_total          || 0),
    gpfSubscription:     parseFloat(row.gpf_subscription     || 0),
    nps14:               parseFloat(row.nps14                || 0),
    nps14DArrears:       parseFloat(row.nps14_d_arrears      || 0),
    nps10:               parseFloat(row.nps10                || 0),
    nps10DArrears:       parseFloat(row.nps10_d_arrears      || 0),
    totalGpfDcps:        parseFloat(row.total_gpf_dcps       || 0),
    incomeTax:           parseFloat(row.income_tax           || 0),
    professionalTax:     parseFloat(row.professional_tax     || 0),
    totalGovtDeduction:  parseFloat(row.total_govt_deduction || 0),
    otherDeduction:      parseFloat(row.other_deduction      || 0),
    lic:                 parseFloat(row.lic                  || 0),
    smesAdvance:         parseFloat(row.smes_advance         || 0),
    recovery:            parseFloat(row.recovery             || 0),
    societyCredit:       parseFloat(row.society_credit       || 0),
    jrCollegeCredit:     parseFloat(row.jr_college_credit    || 0),
    netSalary:           parseFloat(row.net_salary           || 0),
    isManualOverride:    row.is_manual_override ?? {},
  };
}

// ── GET /api/employees ──────────────────────────────────────────────────────
router.get('/', async (req, res) => {
  const {
    college_id, status, page = 1, limit = 200,
    active_for_month, active_for_year,
  } = req.query;

  const conditions = [], params = [];

  if (college_id) {
    params.push(parseInt(college_id));
    conditions.push(`college_id = $${params.length}`);
  }
  if (status) {
    params.push(status);
    conditions.push(`status = $${params.length}`);
  }
  if (active_for_month && active_for_year) {
    const m = parseInt(active_for_month);
    const y = parseInt(active_for_year);
    params.push(y * 100 + m);
    conditions.push(
      `(retired_month IS NULL OR retired_year IS NULL OR (retired_year * 100 + retired_month) > $${params.length})`
    );
  }

  const where  = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const offset = (parseInt(page) - 1) * parseInt(limit);

  try {
    const countRes = await pool.query(
      `SELECT COUNT(*) FROM employees ${where}`, params
    );
    params.push(parseInt(limit), offset);
    const { rows } = await pool.query(
      `SELECT * FROM employees ${where} ORDER BY sno ASC LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params
    );
    res.json({
      data: rows.map(toEmployee),
      total: parseInt(countRes.rows[0].count),
      page: parseInt(page),
      limit: parseInt(limit),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch employees' });
  }
});

// ── PUT /api/employees/:id/retire ─────────────────────────────────────────────
// CRITICAL: must be registered BEFORE /:id routes so Express doesn't
// match "retire" as an id parameter.
router.put('/:id/retire', param('id').isInt(), validate, async (req, res) => {
  const { retiredMonth, retiredYear } = req.body;

  // Parse and validate inputs
  const parsedMonth = retiredMonth != null ? parseInt(retiredMonth) : null;
  const parsedYear  = retiredYear  != null ? parseInt(retiredYear)  : null;

  if (parsedMonth !== null) {
    if (isNaN(parsedMonth) || parsedMonth < 1 || parsedMonth > 12)
      return res.status(400).json({ error: 'retiredMonth must be 1–12 or null' });
    if (parsedYear == null || isNaN(parsedYear))
      return res.status(400).json({ error: 'retiredYear is required when retiredMonth is set' });
  }

  try {
    const { rows } = await pool.query(
      `UPDATE employees
       SET
         retired_month = $1,
         retired_year  = $2,
         status        = CASE
                           WHEN $1::integer IS NOT NULL THEN 'retired'
                           ELSE 'active'
                         END
       WHERE id = $3
       RETURNING id, name, status, retired_month, retired_year`,
      [parsedMonth, parsedYear, parseInt(req.params.id)]
    );

    if (!rows.length) return res.status(404).json({ error: 'Employee not found' });

    const r = rows[0];
    res.json({
      id:           r.id,
      name:         r.name,
      status:       r.status,
      retiredMonth: r.retired_month,
      retiredYear:  r.retired_year,
      message:      parsedMonth
        ? `Employee will be retired from ${parsedMonth}/${parsedYear}`
        : 'Employee retirement cancelled',
    });
  } catch (err) {
    console.error('RETIRE ERROR:', err.message, '| code:', err.code, '| detail:', err.detail);
    res.status(500).json({
      error:  'Failed to update retirement status',
      detail: err.message,
      code:   err.code,
    });
  }
});

// ── GET /api/employees/:id ───────────────────────────────────────────────────
router.get('/:id', param('id').isInt(), validate, async (req, res) => {
  try {
    const { rows } = await pool.query(
      'SELECT * FROM employees WHERE id = $1', [parseInt(req.params.id)]
    );
    if (!rows.length) return res.status(404).json({ error: 'Employee not found' });
    res.json(toEmployee(rows[0]));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch employee' });
  }
});

// ── POST /api/employees ──────────────────────────────────────────────────────
router.post('/', body('collegeId').isInt(), body('name').trim().notEmpty(), validate, async (req, res) => {
  const e = req.body;
  try {
    const { rows } = await pool.query(
      `INSERT INTO employees (
        college_id, sno, name, designation, pay_scale,
        date_of_appointment, date_of_increment, date_of_birth, date_of_retirement,
        email, bank_account_no, status,
        basic_pay, grade_pay, da_arrears, da, hra, hra_arrears, cla, ta, other_allowances,
        nps14_basic, nps14_da_arrears, gross_total,
        gpf_subscription, nps14, nps14_d_arrears, nps10, nps10_d_arrears,
        total_gpf_dcps, income_tax, professional_tax, total_govt_deduction, other_deduction,
        lic, smes_advance, recovery, society_credit, jr_college_credit,
        net_salary, is_manual_override
      ) VALUES (
        $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,
        $12,$13,$14,$15,$16,$17,$18,$19,$20,$21,
        $22,$23,$24,$25,$26,$27,$28,$29,$30,$31,$32,$33,$34,
        $35,$36,$37,$38,$39,
        $40,$41
      ) RETURNING *`,
      [
        e.collegeId,                              // $1
        e.sno ?? 1,                               // $2
        e.name,                                   // $3
        e.designation ?? '',                      // $4
        e.payScale ?? '',                         // $5
        e.dateOfAppointment ?? '',                // $6
        e.dateOfIncrement ?? '',                  // $7
        e.dateOfBirth ?? '',                      // $8
        e.dateOfRetirement ?? '',                 // $9
        e.email ?? '',                            // $10
        e.bankAccountNo ?? '',                    // $11
        e.status ?? 'active',                     // $12
        e.basicPay ?? 0,                          // $13
        e.gradePay ?? 0,                          // $14
        e.daArrears ?? 0,                         // $15
        e.da ?? 0,                                // $16
        e.hra ?? 0,                               // $17
        e.hraArrears ?? 0,                        // $18
        e.cla ?? 0,                               // $19
        e.ta ?? 0,                                // $20
        e.otherAllowances ?? 0,                   // $21
        e.nps14Basic ?? 0,                        // $22
        e.nps14DaArrears ?? 0,                    // $23
        e.grossTotal ?? 0,                        // $24
        e.gpfSubscription ?? 0,                   // $25
        e.nps14 ?? 0,                             // $26
        e.nps14DArrears ?? 0,                     // $27
        e.nps10 ?? 0,                             // $28
        e.nps10DArrears ?? 0,                     // $29
        e.totalGpfDcps ?? 0,                      // $30
        e.incomeTax ?? 0,                         // $31
        e.professionalTax ?? 0,                   // $32
        e.totalGovtDeduction ?? 0,                // $33
        e.otherDeduction ?? 0,                    // $34
        e.lic ?? 0,                               // $35
        e.smesAdvance ?? 0,                       // $36
        e.recovery ?? 0,                          // $37
        e.societyCredit ?? 0,                     // $38
        e.jrCollegeCredit ?? 0,                   // $39
        e.netSalary ?? 0,                         // $40
        JSON.stringify(e.isManualOverride ?? {}),  // $41
      ]
    );
    res.status(201).json(toEmployee(rows[0]));
  } catch (err) {
    if (err.code === '23505' && err.constraint === 'employees_email_unique')
      return res.status(409).json({ error: 'An employee with this email already exists' });
    console.error(err);
    res.status(500).json({ error: 'Failed to create employee' });
  }
});

// ── PUT /api/employees/:id ───────────────────────────────────────────────────
router.put('/:id', param('id').isInt(), validate, async (req, res) => {
  const e = req.body;
  const empId = parseInt(req.params.id);

  try {
    const currentRes = await pool.query(
      'SELECT status, retired_month, retired_year FROM employees WHERE id = $1', [empId]
    );
    if (!currentRes.rows.length) return res.status(404).json({ error: 'Employee not found' });
    const currentEmp = currentRes.rows[0];

    const targetStatus       = e.status       || currentEmp.status        || 'active';
    const targetRetiredMonth = e.retiredMonth !== undefined ? e.retiredMonth : currentEmp.retired_month;
    const targetRetiredYear  = e.retiredYear  !== undefined ? e.retiredYear  : currentEmp.retired_year;

    const { rows } = await pool.query(
      `UPDATE employees SET
        sno=$1, name=$2, designation=$3, pay_scale=$4,
        date_of_appointment=$5, date_of_increment=$6,
        date_of_birth=$7, date_of_retirement=$8,
        email=$9, bank_account_no=$10,
        status=$11, retired_month=$12, retired_year=$13,
        basic_pay=$14, grade_pay=$15, da_arrears=$16, da=$17, hra=$18, hra_arrears=$19,
        cla=$20, ta=$21, other_allowances=$22,
        nps14_basic=$23, nps14_da_arrears=$24, gross_total=$25,
        gpf_subscription=$26, nps14=$27, nps14_d_arrears=$28, nps10=$29, nps10_d_arrears=$30,
        total_gpf_dcps=$31, income_tax=$32, professional_tax=$33, total_govt_deduction=$34,
        other_deduction=$35,
        lic=$36, smes_advance=$37, recovery=$38, society_credit=$39,
        jr_college_credit=$40,
        net_salary=$41, is_manual_override=$42
      WHERE id=$43 RETURNING *`,
      [
        e.sno ?? 1,                               // $1
        e.name,                                   // $2
        e.designation ?? '',                      // $3
        e.payScale ?? '',                         // $4
        e.dateOfAppointment ?? '',                // $5
        e.dateOfIncrement ?? '',                  // $6
        e.dateOfBirth ?? '',                      // $7
        e.dateOfRetirement ?? '',                 // $8
        e.email ?? '',                            // $9
        e.bankAccountNo ?? '',                    // $10
        targetStatus,                             // $11
        targetRetiredMonth,                       // $12
        targetRetiredYear,                        // $13
        e.basicPay ?? 0,                          // $14
        e.gradePay ?? 0,                          // $15
        e.daArrears ?? 0,                         // $16
        e.da ?? 0,                                // $17
        e.hra ?? 0,                               // $18
        e.hraArrears ?? 0,                        // $19
        e.cla ?? 0,                               // $20
        e.ta ?? 0,                                // $21
        e.otherAllowances ?? 0,                   // $22
        e.nps14Basic ?? 0,                        // $23
        e.nps14DaArrears ?? 0,                    // $24
        e.grossTotal ?? 0,                        // $25
        e.gpfSubscription ?? 0,                   // $26
        e.nps14 ?? 0,                             // $27
        e.nps14DArrears ?? 0,                     // $28
        e.nps10 ?? 0,                             // $29
        e.nps10DArrears ?? 0,                     // $30
        e.totalGpfDcps ?? 0,                      // $31
        e.incomeTax ?? 0,                         // $32
        e.professionalTax ?? 0,                   // $33
        e.totalGovtDeduction ?? 0,                // $34
        e.otherDeduction ?? 0,                    // $35
        e.lic ?? 0,                               // $36
        e.smesAdvance ?? 0,                       // $37
        e.recovery ?? 0,                          // $38
        e.societyCredit ?? 0,                     // $39
        e.jrCollegeCredit ?? 0,                   // $40
        e.netSalary ?? 0,                         // $41
        JSON.stringify(e.isManualOverride ?? {}),  // $42
        empId,                                    // $43
      ]
    );
    res.json(toEmployee(rows[0]));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update employee' });
  }
});

// ── DELETE /api/employees/:id ────────────────────────────────────────────────
router.delete('/:id', param('id').isInt(), validate, async (req, res) => {
  try {
    const { rowCount } = await pool.query(
      'DELETE FROM employees WHERE id = $1', [parseInt(req.params.id)]
    );
    if (!rowCount) return res.status(404).json({ error: 'Employee not found' });
    res.json({ message: 'Employee deleted' });
  } catch (err) {
    if (err.code === '23503')
      return res.status(409).json({ error: 'Cannot delete employee with existing payroll records' });
    console.error(err);
    res.status(500).json({ error: 'Failed to delete employee' });
  }
});

module.exports = router;
// backend/routes/email.js
'use strict';

const express    = require('express');
const nodemailer = require('nodemailer');
const puppeteer  = require('puppeteer');
const router     = express.Router();

function getTransporter() {
  return nodemailer.createTransport({
    host:   'smtp.gmail.com',
    port:   465,
    secure: true,
    auth: {
      user: process.env.GMAIL_USER,
      pass: process.env.GMAIL_PASS,
    },
  });
}

const MONTHS = [
  'January','February','March','April','May','June',
  'July','August','September','October','November','December',
];

const delay = (ms) => new Promise(resolve => setTimeout(resolve, ms));

function buildPayslipHTML(employee, college, month, year) {
  const monthName = MONTHS[month] ?? '';
  const fmt = (n) => '₹' + Number(n || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2, maximumFractionDigits: 2,
  });

  const lic             = Number(employee.lic             || 0);
  const smesAdvance     = Number(employee.smesAdvance     || employee.smes_advance     || 0);
  const recovery        = Number(employee.recovery        || 0);
  const societyCredit   = Number(employee.societyCredit   || employee.society_credit   || 0);
  const jrCollegeCredit = Number(employee.jrCollegeCredit || employee.jr_college_credit || 0);

  // FIX: gpfAccountNo — support both camelCase (frontend) and snake_case (DB row)
  const gpfAccountNo = employee.gpfAccountNo || employee.gpf_account_no || '—';

  const totalDeductions =
    (Number(employee.totalGovtDeduction) || 0) +
    (Number(employee.otherDeduction)     || 0) +
    lic + smesAdvance + recovery + societyCredit + jrCollegeCredit;

  const CSS = `
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: Arial, sans-serif; font-size: 12px; color: #000; background: #fff; padding: 24px; }
    .payslip { max-width: 780px; margin: 0 auto; }
    .header { text-align: center; border-bottom: 2px solid #000; padding-bottom: 10px; margin-bottom: 14px; }
    .header h1 { font-size: 16px; font-weight: bold; text-transform: uppercase; letter-spacing: 0.5px; }
    .header h2 { font-size: 13px; font-weight: normal; margin-top: 4px; }
    .header p  { font-size: 12px; margin-top: 2px; font-weight: 600; }
    .emp-details { display: grid; grid-template-columns: 1fr 1fr; gap: 6px 24px; margin-bottom: 14px;
                   border: 1px solid #ccc; padding: 10px; border-radius: 4px; background: #f9f9f9; }
    .emp-details .row { display: flex; gap: 6px; font-size: 11.5px; padding: 2px 0; }
    .emp-details .lbl { color: #555; min-width: 140px; }
    .emp-details .val { font-weight: 600; }
    .cols { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 14px; }
    .section-title { font-weight: bold; font-size: 11px; text-transform: uppercase; letter-spacing: 0.5px;
                     padding-bottom: 4px; margin-bottom: 6px; border-bottom: 1px solid #999; }
    .earn .section-title { color: #166534; border-color: #166534; }
    .ded  .section-title { color: #991b1b; border-color: #991b1b; }
    .item { display: flex; justify-content: space-between; padding: 3px 0;
            border-bottom: 1px solid #eee; font-size: 11.5px; }
    .item-extra { display: flex; justify-content: space-between; padding: 3px 4px;
                  border-bottom: 1px solid #ffe4e6; font-size: 11.5px; background: #fff1f2; }
    .subtotal { display: flex; justify-content: space-between; padding: 6px 0 2px;
                font-weight: 700; font-size: 12px; border-top: 1px solid #ccc; margin-top: 4px; }
    .earn .subtotal { color: #166534; }
    .ded  .subtotal { color: #991b1b; }
    .extra-label { font-size: 10px; font-weight: 700; color: #9f1239; text-transform: uppercase;
                   letter-spacing: 0.5px; margin: 8px 0 4px; }
    .summary { border: 1px solid #ccc; border-radius: 4px; overflow: hidden; margin-bottom: 14px; }
    .summary-row { display: flex; justify-content: space-between; padding: 7px 14px;
                   border-bottom: 1px solid #e5e7eb; font-size: 12px; }
    .summary-row:last-child { border-bottom: none; }
    .summary-row.gross  { background: #f0fdf4; color: #166534; font-weight: 700; font-size: 13px; }
    .summary-row.deduct { background: #fef2f2; color: #991b1b; font-weight: 700; font-size: 13px; }
    .summary-row.net    { background: #eff6ff; color: #1e3a8a; font-weight: 800; font-size: 15px; }
    .footer { text-align: center; font-size: 10px; color: #777; border-top: 1px solid #e5e7eb;
              padding-top: 10px; margin-top: 4px; }
    @media print { body { padding: 10px; } @page { margin: 10mm; } }
  `;

  const CONTENT = `
    <div class="header">
      <h1>${college.name}</h1>
      <h2>College Code: ${college.code}</h2>
      <p>Salary Payslip — ${monthName} ${year}</p>
    </div>

    <div class="emp-details">
      <div class="row"><span class="lbl">Name</span><span class="val">${employee.name}</span></div>
      <div class="row"><span class="lbl">Designation</span><span class="val">${employee.designation || '—'}</span></div>
      <div class="row"><span class="lbl">Pay Scale</span><span class="val">${employee.payScale || employee.pay_scale || '—'}</span></div>
      <div class="row"><span class="lbl">Date of Appointment</span><span class="val">${employee.dateOfAppointment || employee.date_of_appointment || '—'}</span></div>
      <div class="row"><span class="lbl">Date of Increment</span><span class="val">${employee.dateOfIncrement || employee.date_of_increment || '—'}</span></div>
      <div class="row"><span class="lbl">Date of Birth</span><span class="val">${employee.dateOfBirth || employee.date_of_birth || '—'}</span></div>
      <div class="row"><span class="lbl">Date of Retirement</span><span class="val">${employee.dateOfRetirement || employee.date_of_retirement || '—'}</span></div>
      <div class="row"><span class="lbl">Email</span><span class="val">${employee.email || '—'}</span></div>
    </div>

    <div class="cols">
      <div class="earn">
        <div class="section-title">Earnings / Allowances</div>
        <div class="item"><span>Basic Pay</span><span>${fmt(employee.basicPay || employee.basic_pay)}</span></div>
        <div class="item"><span>Grade Pay / D.Pay</span><span>${fmt(employee.gradePay || employee.grade_pay)}</span></div>
        <div class="item"><span>DA Arrears</span><span>${fmt(employee.daArrears || employee.da_arrears)}</span></div>
        <div class="item"><span>D.A (58%)</span><span>${fmt(employee.da)}</span></div>
        <div class="item"><span>H.R.A (30%)</span><span>${fmt(employee.hra)}</span></div>
        <div class="item"><span>HRA Arrears</span><span>${fmt(employee.hraArrears || employee.hra_arrears)}</span></div>
        <div class="item"><span>C.L.A</span><span>${fmt(employee.cla)}</span></div>
        <div class="item"><span>T.A</span><span>${fmt(employee.ta)}</span></div>
        <div class="item"><span>Other Allowances</span><span>${fmt(employee.otherAllowances || employee.other_allowances)}</span></div>
        <div class="item"><span>NPS 14% (Basic+DA)</span><span>${fmt(employee.nps14Basic || employee.nps14_basic)}</span></div>
        <div class="item"><span>NPS 14% (DA Arr.)</span><span>${fmt(employee.nps14DaArrears || employee.nps14_da_arrears)}</span></div>
        <div class="subtotal"><span>Gross Total</span><span>${fmt(employee.grossTotal || employee.gross_total)}</span></div>
      </div>

      <div class="ded">
        <div class="section-title">Government Deductions</div>
        <!-- FIX: gpfAccountNo now resolved from both camelCase and snake_case -->
        <div class="item"><span>GPF/DCPS A/c No</span><span>${gpfAccountNo}</span></div>
        <div class="item"><span>GPF Subscription</span><span>${fmt(employee.gpfSubscription || employee.gpf_subscription)}</span></div>
        <div class="item"><span>NPS 14%</span><span>${fmt(employee.nps14)}</span></div>
        <div class="item"><span>NPS 14% DA Arrears</span><span>${fmt(employee.nps14DArrears || employee.nps14_d_arrears)}</span></div>
        <div class="item"><span>NPS 10%</span><span>${fmt(employee.nps10)}</span></div>
        <div class="item"><span>NPS 10% DA Arrears</span><span>${fmt(employee.nps10DArrears || employee.nps10_d_arrears)}</span></div>
        <div class="item"><span>Total GPF/DCPS</span><span>${fmt(employee.totalGpfDcps || employee.total_gpf_dcps)}</span></div>
        <div class="item"><span>Income Tax</span><span>${fmt(employee.incomeTax || employee.income_tax)}</span></div>
        <div class="item"><span>Professional Tax</span><span>${fmt(employee.professionalTax || employee.professional_tax)}</span></div>
        <div class="subtotal"><span>Total Govt. Deduction</span><span>${fmt(employee.totalGovtDeduction || employee.total_govt_deduction)}</span></div>

        <div class="item" style="margin-top:6px"><span>Other Deduction</span><span>${fmt(employee.otherDeduction || employee.other_deduction)}</span></div>

        <div class="extra-label">Extra Deductions</div>
        <div class="item-extra"><span>LIC</span><span>${fmt(lic)}</span></div>
        <div class="item-extra"><span>SMES Advance</span><span>${fmt(smesAdvance)}</span></div>
        <div class="item-extra"><span>Recovery</span><span>${fmt(recovery)}</span></div>
        <div class="item-extra"><span>Society Credit</span><span>${fmt(societyCredit)}</span></div>
        <div class="item-extra"><span>JR College Credit</span><span>${fmt(jrCollegeCredit)}</span></div>
      </div>
    </div>

    <div class="summary">
      <div class="summary-row gross"><span>Gross Earnings</span><span>${fmt(employee.grossTotal || employee.gross_total)}</span></div>
      <div class="summary-row deduct"><span>Total Deductions (Govt + Other + Extra)</span><span>${fmt(totalDeductions)}</span></div>
      <div class="summary-row net"><span>Net Salary</span><span>${fmt(employee.netSalary || employee.net_salary)}</span></div>
    </div>

    <div class="footer">
      This is a computer-generated payslip from ${college.name}. Please do not reply to this email.
    </div>
  `;

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8"/>
  <title>Payslip - ${employee.name} - ${monthName} ${year}</title>
  <style>${CSS}</style>
</head>
<body>
  <div class="payslip">${CONTENT}</div>
</body>
</html>`;
}

// ── Shared: generate PDF buffer from HTML ──────────────────────────────────
async function generatePdfBuffer(html, browser) {
  const page = await browser.newPage();
  try {
    await page.setContent(html, { waitUntil: 'networkidle0' });
    const pdfBuffer = await page.pdf({
      format:          'A4',
      printBackground: true,
      margin: { top: '10mm', bottom: '10mm', left: '10mm', right: '10mm' },
    });
    return pdfBuffer;
  } finally {
    await page.close();
  }
}

// ── POST /api/email/send-payslip ──────────────────────────────────────────
router.post('/send-payslip', async (req, res) => {
  const { employee, college, month, year } = req.body;

  if (!employee?.email || !employee.email.includes('@'))
    return res.status(400).json({ success: false, message: 'Invalid email address' });

  if (!process.env.GMAIL_USER || !process.env.GMAIL_PASS)
    return res.status(500).json({
      success: false,
      message: 'Email not configured — add GMAIL_USER and GMAIL_PASS to .env',
    });

  const browser = await puppeteer.launch({
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });

  try {
    const monthName   = MONTHS[month] ?? '';
    const html        = buildPayslipHTML(employee, college, month, year);
    const pdfBuffer   = await generatePdfBuffer(html, browser);
    const transporter = getTransporter();
    const filename    = `Payslip_${employee.name.replace(/\s+/g, '_')}_${monthName}_${year}.pdf`;

    await transporter.sendMail({
      from:        `"${college.name}" <${process.env.GMAIL_USER}>`,
      to:          employee.email,
      subject:     `Salary Payslip - ${monthName} ${year} | ${college.name}`,
      html,
      attachments: [{ filename, content: pdfBuffer, contentType: 'application/pdf' }],
    });

    res.json({ success: true, message: `Email sent to ${employee.email}` });
  } catch (err) {
    console.error('Email send error:', err.message);
    res.status(500).json({ success: false, message: err.message ?? 'Failed to send email' });
  } finally {
    await browser.close();
  }
});

// ── POST /api/email/send-bulk ─────────────────────────────────────────────
router.post('/send-bulk', async (req, res) => {
  const { employees, college, month, year } = req.body;

  if (!Array.isArray(employees) || !employees.length)
    return res.status(400).json({ error: 'No employees provided' });

  if (!process.env.GMAIL_USER || !process.env.GMAIL_PASS)
    return res.status(500).json({
      error: 'Email not configured — add GMAIL_USER and GMAIL_PASS to .env',
    });

  const validEmployees   = employees.filter(e => e.email && e.email.includes('@'));
  const invalidEmployees = employees.filter(e => !e.email || !e.email.includes('@'));

  if (!validEmployees.length)
    return res.status(400).json({ error: 'No employees with valid email addresses' });

  const monthName   = MONTHS[month] ?? '';
  const transporter = getTransporter();

  const browser = await puppeteer.launch({
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });

  let success = 0;
  let failed  = invalidEmployees.length;
  const messages = invalidEmployees.map(e => `${e.name}: Invalid or missing email`);

  try {
    for (const employee of validEmployees) {
      try {
        const html      = buildPayslipHTML(employee, college, month, year);
        const filename  = `Payslip_${employee.name.replace(/\s+/g, '_')}_${monthName}_${year}.pdf`;
        const pdfBuffer = await generatePdfBuffer(html, browser);

        await transporter.sendMail({
          from:        `"${college.name}" <${process.env.GMAIL_USER}>`,
          to:          employee.email,
          subject:     `Salary Payslip - ${monthName} ${year} | ${college.name}`,
          html,
          attachments: [{ filename, content: pdfBuffer, contentType: 'application/pdf' }],
        });
        success++;
        await delay(300); // avoid Gmail SMTP throttle
      } catch (err) {
        failed++;
        messages.push(`${employee.name}: ${err.message}`);
      }
    }
  } finally {
    await browser.close();
  }

  res.json({ success, failed, messages });
});

module.exports = router;
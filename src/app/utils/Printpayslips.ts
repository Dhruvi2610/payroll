// src/app/utils/printPayslips.ts
// FIX: societyCredit removed from totalDeductions and extra deductions section
// FIX: jrCollegeCredit replaces societyCredit throughout

import { Employee, College } from '../types/payroll';

const MONTHS = [
  'January','February','March','April','May','June',
  'July','August','September','October','November','December',
];

function fmt(n: number): string {
  return '₹' + Number(n || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2, maximumFractionDigits: 2,
  });
}

function buildSinglePayslip(employee: Employee, college: College, month: number, year: number): string {
  const monthName = MONTHS[month] ?? '';

  const lic             = Number((employee as any).lic             || 0);
  const smesAdvance     = Number((employee as any).smesAdvance     || 0);
  const recovery        = Number((employee as any).recovery        || 0);
  // FIX: societyCredit removed, jrCollegeCredit used instead
  const jrCollegeCredit = Number((employee as any).jrCollegeCredit || 0);

  const totalDeductions =
    (employee.totalGovtDeduction || 0) +
    (employee.otherDeduction     || 0) +
    lic + smesAdvance + recovery + jrCollegeCredit;

  return `
<div class="payslip">
  <div class="header">
    <h1>${college.name}</h1>
    <h2>College Code: ${college.code}</h2>
    <p>Salary Payslip — ${monthName} ${year}</p>
  </div>

  <div class="emp-details">
    <div class="row"><span class="lbl">Name</span><span class="val">${employee.name}</span></div>
    <div class="row"><span class="lbl">Designation</span><span class="val">${employee.designation || '—'}</span></div>
    <div class="row"><span class="lbl">Pay Scale</span><span class="val">${employee.payScale || '—'}</span></div>
    <div class="row"><span class="lbl">Date of Appointment</span><span class="val">${employee.dateOfAppointment || '—'}</span></div>
    <div class="row"><span class="lbl">Date of Increment</span><span class="val">${employee.dateOfIncrement || '—'}</span></div>
    <div class="row"><span class="lbl">Date of Birth</span><span class="val">${employee.dateOfBirth || '—'}</span></div>
    <div class="row"><span class="lbl">Date of Retirement</span><span class="val">${employee.dateOfRetirement || '—'}</span></div>
  </div>

  <div class="cols">
    <div class="earn">
      <div class="section-title">Earnings / Allowances</div>
      <div class="item"><span>Basic Pay</span><span>${fmt(employee.basicPay)}</span></div>
      <div class="item"><span>Grade Pay / D.Pay</span><span>${fmt(employee.gradePay)}</span></div>
      <div class="item"><span>D.A</span><span>${fmt(employee.da)}</span></div>
      <div class="item"><span>DA Arrears</span><span>${fmt(employee.daArrears)}</span></div>
      <div class="item"><span>H.R.A</span><span>${fmt(employee.hra)}</span></div>
      <div class="item"><span>HRA Arrears</span><span>${fmt(employee.hraArrears)}</span></div>
      <div class="item"><span>C.L.A</span><span>${fmt(employee.cla)}</span></div>
      <div class="item"><span>T.A</span><span>${fmt(employee.ta)}</span></div>
      <div class="item"><span>Other Allowances</span><span>${fmt(employee.otherAllowances)}</span></div>
      <div class="item"><span>NPS 14% (Basic+DA)</span><span>${fmt(employee.nps14Basic)}</span></div>
      <div class="item"><span>NPS 14% (DA Arr.)</span><span>${fmt(employee.nps14DaArrears)}</span></div>
      <div class="subtotal"><span>Gross Total</span><span>${fmt(employee.grossTotal)}</span></div>
    </div>
    <div class="ded">
      <div class="section-title">Government Deductions</div>
      <div class="item"><span>GPF Subscription</span><span>${fmt(employee.gpfSubscription)}</span></div>
      <div class="item"><span>NPS 14%</span><span>${fmt(employee.nps14)}</span></div>
      <div class="item"><span>NPS 14% DA Arrears</span><span>${fmt(employee.nps14DArrears)}</span></div>
      <div class="item"><span>NPS 10%</span><span>${fmt(employee.nps10)}</span></div>
      <div class="item"><span>NPS 10% DA Arrears</span><span>${fmt(employee.nps10DArrears)}</span></div>
      <div class="item"><span>Total GPF/DCPS</span><span>${fmt(employee.totalGpfDcps)}</span></div>
      <div class="item"><span>Income Tax</span><span>${fmt(employee.incomeTax)}</span></div>
      <div class="item"><span>Professional Tax</span><span>${fmt(employee.professionalTax)}</span></div>
      <div class="item"><span>Other Deduction</span><span>${fmt(employee.otherDeduction)}</span></div>
      <div class="subtotal"><span>Total Govt. Deduction</span><span>${fmt(employee.totalGovtDeduction)}</span></div>
      ${lic || smesAdvance || recovery || jrCollegeCredit ? `
      <div class="extra-label">Extra Deductions</div>
      ${lic             ? `<div class="item-extra"><span>LIC</span><span>${fmt(lic)}</span></div>` : ''}
      ${smesAdvance     ? `<div class="item-extra"><span>SMES Advance</span><span>${fmt(smesAdvance)}</span></div>` : ''}
      ${recovery        ? `<div class="item-extra"><span>Recovery</span><span>${fmt(recovery)}</span></div>` : ''}
      ${jrCollegeCredit ? `<div class="item-extra"><span>JR College Credit</span><span>${fmt(jrCollegeCredit)}</span></div>` : ''}
      ` : ''}
    </div>
  </div>

  <div class="summary">
    <div class="srow gross"><span>Gross Earnings</span><span>${fmt(employee.grossTotal)}</span></div>
    <div class="srow deduct"><span>Total Deductions (Govt + Other + Extra)</span><span>${fmt(totalDeductions)}</span></div>
    <div class="srow net"><span>Net Salary — ${monthName} ${year}</span><span>${fmt(employee.netSalary)}</span></div>
  </div>

  <div class="footer">This is a computer-generated payslip. Does not require a signature.</div>
</div>`;
}

export function printPayslips(
  employees: Employee[],
  college: College,
  month: number,
  year: number
): void {
  const printWindow = window.open('', '_blank', 'width=1000,height=800');
  if (!printWindow) {
    alert('Please allow popups to print payslips');
    return;
  }

  const pages: string[] = [];
  for (let i = 0; i < employees.length; i += 2) {
    const first  = buildSinglePayslip(employees[i],     college, month, year);
    const second = employees[i + 1]
      ? buildSinglePayslip(employees[i + 1], college, month, year)
      : '';
    pages.push(`
<div class="page">
  ${first}
  ${second ? `<div class="divider"></div>${second}` : ''}
</div>`);
  }

  printWindow.document.write(`<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8"/>
  <title>Payslips — ${MONTHS[month]} ${year} — ${college.name}</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: Arial, sans-serif; font-size: 10.5px; color: #000; background: #fff; }
    .page {
      width: 190mm; min-height: 277mm; margin: 0 auto;
      padding: 6mm 8mm; page-break-after: always;
      display: flex; flex-direction: column;
    }
    .page:last-child { page-break-after: avoid; }
    .divider { border-top: 1.5px dashed #999; margin: 5mm 0; }
    .payslip { flex: 1; }
    .header { text-align: center; border-bottom: 1.5px solid #000; padding-bottom: 5px; margin-bottom: 6px; }
    .header h1 { font-size: 12px; font-weight: bold; text-transform: uppercase; letter-spacing: 0.3px; }
    .header h2 { font-size: 10px; font-weight: normal; margin-top: 2px; }
    .header p  { font-size: 10px; margin-top: 2px; font-weight: 600; }
    .emp-details {
      display: grid; grid-template-columns: 1fr 1fr;
      gap: 2px 16px; margin-bottom: 6px;
      border: 1px solid #ccc; padding: 5px 7px;
      border-radius: 3px; background: #f9f9f9;
    }
    .emp-details .row { display: flex; gap: 4px; font-size: 9.5px; }
    .emp-details .lbl { color: #555; min-width: 100px; }
    .emp-details .val { font-weight: 600; }
    .cols { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-bottom: 6px; }
    .section-title {
      font-weight: bold; font-size: 8.5px; text-transform: uppercase; letter-spacing: 0.3px;
      padding-bottom: 2px; margin-bottom: 3px; border-bottom: 1px solid #999;
    }
    .earn .section-title { color: #166534; border-color: #166534; }
    .ded  .section-title { color: #991b1b; border-color: #991b1b; }
    .item {
      display: flex; justify-content: space-between;
      padding: 1.5px 0; border-bottom: 1px solid #eee; font-size: 9.5px;
    }
    .item-extra {
      display: flex; justify-content: space-between;
      padding: 1.5px 3px; border-bottom: 1px solid #ffe4e6;
      font-size: 9.5px; background: #fff1f2;
    }
    .extra-label {
      font-size: 8px; font-weight: 700; color: #9f1239;
      text-transform: uppercase; letter-spacing: 0.5px; margin: 4px 0 2px;
    }
    .subtotal {
      display: flex; justify-content: space-between;
      padding: 3px 0 1px; font-weight: 700; font-size: 10px;
      border-top: 1px solid #bbb; margin-top: 2px;
    }
    .earn .subtotal { color: #166534; }
    .ded  .subtotal { color: #991b1b; }
    .summary { border: 1px solid #ccc; border-radius: 3px; overflow: hidden; margin-bottom: 4px; }
    .srow {
      display: flex; justify-content: space-between;
      padding: 3px 8px; border-bottom: 1px solid #e5e7eb; font-size: 10px;
    }
    .srow:last-child { border-bottom: none; }
    .srow.gross  { background: #f0fdf4; color: #166534; font-weight: 700; }
    .srow.deduct { background: #fef2f2; color: #991b1b; font-weight: 700; }
    .srow.net    { background: #eff6ff; color: #1e3a8a; font-weight: 800; font-size: 11.5px; }
    .footer {
      text-align: center; font-size: 8px; color: #777;
      border-top: 1px solid #e5e7eb; padding-top: 3px; margin-top: 2px;
    }
    @media print {
      @page { size: A4 portrait; margin: 6mm; }
      body { print-color-adjust: exact; -webkit-print-color-adjust: exact; }
      .page { page-break-after: always; }
      .page:last-child { page-break-after: avoid; }
    }
  </style>
</head>
<body>
  ${pages.join('\n')}
  <script>
    window.onload = function() {
      setTimeout(function() { window.print(); }, 400);
    };
  <\/script>
</body>
</html>`);

  printWindow.document.close();
}
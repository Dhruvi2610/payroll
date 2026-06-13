import { Employee, College } from '../types/payroll';

const MONTHS = [
  'January','February','March','April','May','June',
  'July','August','September','October','November','December',
];

const BASE = (import.meta as any).env?.VITE_API_BASE_URL ?? 'http://localhost:5000/api';

function n(v: any): number { return Number(v || 0); }

// ════════════════════════════════════════════════════════════════
// REUSABLE PRINT WINDOW
// ════════════════════════════════════════════════════════════════
let _printWindow: Window | null = null;

function getPrintWindow(): Window | null {
  if (_printWindow && !_printWindow.closed) {
    _printWindow.close();
  }
  const uniqueName = 'print_' + Date.now();
  _printWindow = window.open('about:blank', uniqueName, 'width=1587,height=1123');
  return _printWindow;
}

// ════════════════════════════════════════════════════════════════
// EXCEL
// ════════════════════════════════════════════════════════════════
export async function exportToExcel(
  employees: Employee[],
  collegeName: string,
  month: number,
  year: number,
  college?: College
): Promise<void> {
  const monthName = MONTHS[month] ?? '';
  try {
    const res = await fetch(`${BASE}/excel/salary-sheet`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        employees,
        college: college ?? { name: collegeName, code: '' },
        month,
        year,
      }),
    });
    if (!res.ok) throw new Error(`Server error ${res.status}`);
    const blob = await res.blob();
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href     = url;
    a.download = `Salary_Sheet_${monthName}_${year}_${collegeName.replace(/\s+/g,'_')}.xlsx`;
    a.click();
    URL.revokeObjectURL(url);
  } catch (err) {
    console.error('Excel export error:', err);
    _exportCSV(employees, collegeName, month, year);
  }
}

function _exportCSV(employees: Employee[], collegeName: string, month: number, year: number) {
  const monthName = MONTHS[month] ?? '';
  const HDR = [
    'S.N.','Name of Employee','Designation','Pay Scale',
    'Date of Appnt.','Date of Incre.','Basic Pay','G.Pay/D.Pay',
    'DA','DA Arrears','HRA','HRA Arrears','CLA','TA',
    'Other Allowances','NPS 14% Basic+DA','NPS 14% DA Arr.','Gross Total',
    'GPF Subscription','NPS 14%','NPS 14% DA Arr.','NPS 10%','NPS 10% DA Arr.',
    'Total GPF/DCPS','Income Tax','Prof. Tax','Total Govt. Deduction',
    'Other Deduction','JR College Credit','Net Salary','Email',
  ];
  const rows = [
    [`"STATEMENT SHOWING THE SALARY FOR THE MONTH OF ${monthName.toUpperCase()} ${year}"`],
    [`"Name of the College :- ${collegeName}"`],
    [''],
    HDR.map(h => `"${h}"`).join(','),
    ...employees.map((e, i) => [
      i+1, `"${e.name}"`, `"${e.designation}"`, `"${e.payScale||''}"`,
      `"${e.dateOfAppointment||''}"`, `"${e.dateOfIncrement||''}"`,
      n(e.basicPay), n(e.gradePay),
      n(e.da), n(e.daArrears),
      n(e.hra), n(e.hraArrears),
      n(e.cla), n(e.ta), n(e.otherAllowances),
      n(e.nps14Basic), n(e.nps14DaArrears), n(e.grossTotal),
      n(e.gpfSubscription), n(e.nps14), n(e.nps14DArrears),
      n(e.nps10), n(e.nps10DArrears), n(e.totalGpfDcps),
      n(e.incomeTax), n(e.professionalTax), n(e.totalGovtDeduction),
      n(e.otherDeduction), n((e as any).jrCollegeCredit||0), n(e.netSalary), `"${e.email||''}"`,
    ].join(',')),
    [
      '', '"TOTAL"', '', '', '', '',
      ...(['basicPay','gradePay','da','daArrears','hra','hraArrears','cla','ta',
           'otherAllowances','nps14Basic','nps14DaArrears','grossTotal',
           'gpfSubscription','nps14','nps14DArrears','nps10','nps10DArrears',
           'totalGpfDcps','incomeTax','professionalTax','totalGovtDeduction',
           'otherDeduction','netSalary'] as (keyof Employee)[])
        .map(f => employees.reduce((s, e) => s + n(e[f] as number), 0)),
      '',
    ].join(','),
  ];
  const blob = new Blob(['\uFEFF' + rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href     = url;
  a.download = `Salary_Sheet_${monthName}_${year}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

// ════════════════════════════════════════════════════════════════
// PDF — A3 landscape (simple version)
// ════════════════════════════════════════════════════════════════
export function exportToPDF(
  employees: Employee[],
  collegeName: string,
  month: number,
  year: number
): void {
  const monthName = MONTHS[month] ?? '';
  const fmt = (v: any) => Number(v||0).toLocaleString('en-IN', { maximumFractionDigits: 0 });
  const tot = (f: keyof Employee) => employees.reduce((s, e) => s + n(e[f] as number), 0);

  const dataRows = employees.map((e, i) => `
    <tr class="${i%2===0?'':'alt'}">
      <td class="c">${i+1}</td>
      <td>${e.name}</td><td>${e.designation}</td><td>${e.payScale||''}</td>
      <td class="c">${e.dateOfAppointment||''}</td><td class="c">${e.dateOfIncrement||''}</td>
      <td class="r">${fmt(e.basicPay)}</td><td class="r">${fmt(e.gradePay)}</td>
      <td class="r">${fmt(e.da)}</td><td class="r">${fmt(e.daArrears)}</td>
      <td class="r">${fmt(e.hra)}</td><td class="r">${fmt(e.hraArrears)}</td>
      <td class="r">${fmt(e.cla)}</td><td class="r">${fmt(e.ta)}</td>
      <td class="r">${fmt(e.otherAllowances)}</td>
      <td class="r">${fmt(e.nps14Basic)}</td><td class="r">${fmt(e.nps14DaArrears)}</td>
      <td class="r">${fmt(e.grossTotal)}</td>
      <td class="r">${fmt(e.gpfSubscription)}</td><td class="r">${fmt(e.nps14)}</td>
      <td class="r">${fmt(e.nps14DArrears)}</td><td class="r">${fmt(e.nps10)}</td>
      <td class="r">${fmt(e.nps10DArrears)}</td><td class="r">${fmt(e.totalGpfDcps)}</td>
      <td class="r">${fmt(e.incomeTax)}</td><td class="r">${fmt(e.professionalTax)}</td>
      <td class="r">${fmt(e.totalGovtDeduction)}</td>
      <td class="r">${fmt(e.otherDeduction)}</td><td class="r">${fmt(e.netSalary)}</td>
    </tr>`).join('');

  const pw = getPrintWindow();
  if (!pw) { alert('Please allow popups'); return; }
  pw.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8"/>
<title>Salary Sheet ${monthName} ${year}</title>
<style>
*{margin:0;padding:0;box-sizing:border-box;}
body{font-family:Arial,sans-serif;font-size:6px;padding:4mm;}
.title{text-align:center;font-size:9px;font-weight:bold;margin-bottom:2px;}
.sub{text-align:center;font-size:7px;margin-bottom:4px;}
table{width:100%;border-collapse:collapse;}
th,td{border:1px solid #aaa;padding:2px 3px;white-space:nowrap;}
th{font-size:6px;text-align:center;background:#D9E1F2;}
td.r{text-align:right;}td.c{text-align:center;}
tr.alt td{background-color:#f7f7f7;}
.tot td{background:#D9E1F2!important;font-weight:bold;}
@media print{@page{size:A3 landscape;margin:4mm;}body{padding:0;}}
</style></head><body>
<div class="title">STATEMENT SHOWING THE SALARY FOR THE MONTH OF ${monthName.toUpperCase()} ${year}</div>
<div class="sub">Name of the College :- ${collegeName}</div>
<table><thead><tr>
<th>S.N.</th><th>Name</th><th>Designation</th><th>Pay Scale</th>
<th>Date Appnt</th><th>Date Incr</th>
<th>Basic Pay</th><th>G.Pay</th>
<th>DA</th><th>DA Arr.</th>
<th>HRA</th><th>HRA Arr.</th>
<th>CLA</th><th>TA</th><th>Other Allow.</th>
<th>NPS14 Basic</th><th>NPS14 DA</th><th>Gross Total</th>
<th>GPF Subscr.</th><th>NPS 14%</th><th>NPS14 DA</th>
<th>NPS 10%</th><th>NPS10 DA</th><th>Total GPF</th>
<th>Inc.Tax</th><th>Prof.Tax</th><th>Total Govt.</th>
<th>Other Ded.</th><th>Net Salary</th>
</tr></thead><tbody>${dataRows}
<tr class="tot"><td></td><td colspan="5"><strong>TOTAL</strong></td>
<td class="r">${fmt(tot('basicPay'))}</td><td class="r">${fmt(tot('gradePay'))}</td>
<td class="r">${fmt(tot('da'))}</td><td class="r">${fmt(tot('daArrears'))}</td>
<td class="r">${fmt(tot('hra'))}</td><td class="r">${fmt(tot('hraArrears'))}</td>
<td class="r">${fmt(tot('cla'))}</td><td class="r">${fmt(tot('ta'))}</td>
<td class="r">${fmt(tot('otherAllowances'))}</td>
<td class="r">${fmt(tot('nps14Basic'))}</td><td class="r">${fmt(tot('nps14DaArrears'))}</td>
<td class="r">${fmt(tot('grossTotal'))}</td>
<td class="r">${fmt(tot('gpfSubscription'))}</td><td class="r">${fmt(tot('nps14'))}</td>
<td class="r">${fmt(tot('nps14DArrears'))}</td><td class="r">${fmt(tot('nps10'))}</td>
<td class="r">${fmt(tot('nps10DArrears'))}</td><td class="r">${fmt(tot('totalGpfDcps'))}</td>
<td class="r">${fmt(tot('incomeTax'))}</td><td class="r">${fmt(tot('professionalTax'))}</td>
<td class="r">${fmt(tot('totalGovtDeduction'))}</td>
<td class="r">${fmt(tot('otherDeduction'))}</td>
<td class="r">${fmt(tot('netSalary'))}</td>
</tr></tbody></table>
<script>window.onload=function(){setTimeout(function(){window.print();},400);}<\/script>
</body></html>`);
  pw.document.close();
}

// ════════════════════════════════════════════════════════════════
// PAYSLIP HELPERS
// ════════════════════════════════════════════════════════════════
export function generatePayslipPDF(
  _employee: Employee,
  _college: College,
  _month: number,
  _year: number
): Blob {
  return new Blob([], { type: 'application/pdf' });
}

export function downloadPayslipPDF(
  employee: Employee,
  college: College,
  month: number,
  year: number
): void {
  import('./printPayslips').then(({ printPayslips }) => {
    printPayslips([employee], college, month, year);
  });
}

export function printPayslips(
  employees: Employee[],
  college: College,
  month: number,
  year: number
): void {
  import('./printPayslips').then(({ printPayslips: pp }) => {
    pp(employees, college, month, year);
  });
}

// ════════════════════════════════════════════════════════════════
// SALARY STATEMENT CSV
// ════════════════════════════════════════════════════════════════
export function exportSalaryStatement(
  employees: Employee[],
  collegeName: string,
  month: number,
  year: number
): void {
  const monthName = MONTHS[month] ?? '';
  const HEADERS = [
    'S.No','Name of Employee','Designation','Pay Scale',
    'Date of Appnt','Date of Incr','Basic Pay','G.Pay',
    'DA','DA Arrears','HRA','HRA Arrears','CLA','TA',
    'Other Allowances','NPS 14% on Basic+DA','NPS 14% on DA Arrears','Gross Total',
    'GPF monthly subscription','NPS 14%','NPS 14% DA Arrears',
    'NPS 10%','NPS 10% DA Arrears','Total GPF/DCPS',
    'Income Tax','Prof. Tax','Total Govt Deduction',
    'Non Govt Deductions','Other Deductions','JR College Credit','Net Salary',
  ];
  const rows: string[] = [];
  rows.push(`STATEMENT SHOWING THE SALARY FOR THE MONTH OF ${monthName.toUpperCase()} ${year}`);
  rows.push(`Name of the College: ${collegeName}`);
  rows.push('');
  rows.push(HEADERS.map(h => `"${h}"`).join(','));
  employees.forEach((emp, idx) => {
    rows.push([
      idx + 1,
      `"${emp.name||''}"`, `"${emp.designation||''}"`, `"${emp.payScale||''}"`,
      `"${emp.dateOfAppointment||''}"`, `"${emp.dateOfIncrement||''}"`,
      n(emp.basicPay), n(emp.gradePay),
      n(emp.da), n(emp.daArrears),
      n(emp.hra), n(emp.hraArrears),
      n(emp.cla), n(emp.ta), n(emp.otherAllowances),
      n(emp.nps14Basic), n(emp.nps14DaArrears), n(emp.grossTotal),
      n(emp.gpfSubscription), n(emp.nps14), n(emp.nps14DArrears),
      n(emp.nps10), n(emp.nps10DArrears), n(emp.totalGpfDcps),
      n(emp.incomeTax), n(emp.professionalTax), n(emp.totalGovtDeduction),
      n(emp.otherDeduction || 0),
      n((emp as any).lic||0) + n((emp as any).smesAdvance||0) + n((emp as any).recovery||0) + n((emp as any).jrCollegeCredit||0),
      n(emp.netSalary),
    ].join(','));
  });
  const csv = '\uFEFF' + rows.join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `Salary_Statement_${monthName}_${year}_${collegeName.replace(/\s+/g, '_')}.xlsx`;
  link.click();
  URL.revokeObjectURL(url);
}

// ════════════════════════════════════════════════════════════════
// PRINT SALARY STATEMENT
// FIX: Government Deductions colspan corrected from 6 → 8
//      (covers GPF, NPS14%, NPS14DAArr, NPS10%, NPS10DAArr, TotalGPF, IncomeTax, ProfTax)
//      This was causing all data cells after col 22 to shift left by 2,
//      making Net Salary land outside the table and render blank.
// FIX: societyCredit removed from salDed calculation
// ════════════════════════════════════════════════════════════════
export function printSalaryStatement(
  employees: Employee[],
  collegeName: string,
  month: number,
  year: number,
  collegeCode?: string
): void {
  const monthName = MONTHS[month] ?? '';

  // fmt: shows blank for 0 (cleaner print output)
  const fmt  = (v: any) => { const x = Number(v||0); return x===0 ? '' : x.toLocaleString('en-IN',{maximumFractionDigits:0}); };
  // fmtZ: always shows a number, even 0 (for totals and mandatory fields)
  const fmtZ = (v: any) => Number(v||0).toLocaleString('en-IN',{maximumFractionDigits:0});

  const tot  = (f: keyof Employee) => employees.reduce((s,e) => s + n(e[f] as number), 0);
  const totX = (f: string)         => employees.reduce((s,e) => s + n((e as any)[f]||0), 0);
  const totalNetSalary = tot('netSalary');

  const DESIG_RANK: Record<string,number> = {
    'principal':1,'vice principal':2,'hod':3,'head of department':3,
    'professor':4,'associate professor':5,'assistant professor':6,
    'lecturer':7,'librarian':8,
  };
  const getRank = (d: string) => {
    const key = (d||'').toLowerCase().trim();
    for (const [k,v] of Object.entries(DESIG_RANK)) { if (key.includes(k)) return v; }
    return 99;
  };
  const sorted = [...employees].sort((a,b) => {
    const ra = getRank(a.designation), rb = getRank(b.designation);
    return ra !== rb ? ra-rb : (a.sno||0)-(b.sno||0);
  });

  // 28 <td> per data row:
  // 1:sn 2:name 3:desig 4:payScale 5:basicPay 6:gradePay
  // 7:da 8:daArrears 9:hra 10:hraArrears 11:cla 12:ta 13:otherAllowances
  // 14:nps14Basic 15:nps14DaArrears 16:grossTotal
  // 17:gpfSubscription 18:nps14 19:nps14DArrears 20:nps10 21:nps10DArrears
  // 22:totalGpfDcps 23:incomeTax 24:professionalTax 25:totalGovtDeduction
  // 26:otherDeduction(nonGovt) 27:salDed 28:netSalary
  const dataRows = sorted.map((e,i) => {
    const nonGovt = n(e.otherDeduction);
    // FIX: societyCredit removed — only lic + smesAdvance + recovery + jrCollegeCredit
    const salDed  = n((e as any).lic||0) + n((e as any).smesAdvance||0)
                  + n((e as any).recovery||0) + n((e as any).jrCollegeCredit||0);
    const rowClass = i%2===0 ? 'row-even' : 'row-odd';
    return `<tr class="${rowClass}">
      <td class="c">${i+1}</td>
      <td class="name">${e.name}<span class="acno">${(e as any).bankAccountNo||''}</span></td>
      <td class="desig">${e.designation||''}</td>
      <td class="ps">${e.payScale||''}</td>
      <td class="num">${fmt(e.basicPay)}</td>
      <td class="num">${fmt(e.gradePay)}</td>
      <td class="num">${fmt(e.da)}</td>
      <td class="num">${fmt(e.daArrears)}</td>
      <td class="num">${fmt(e.hra)}</td>
      <td class="num">${fmt(e.hraArrears)}</td>
      <td class="num">${fmt(e.cla)}</td>
      <td class="num">${fmt(e.ta)}</td>
      <td class="num">${fmt(e.otherAllowances)}</td>
      <td class="num">${fmt(e.nps14Basic)}</td>
      <td class="num">${fmt(e.nps14DaArrears)}</td>
      <td class="num bold gross">${fmtZ(e.grossTotal)}</td>
      <td class="num">${fmt(e.gpfSubscription)}</td>
      <td class="num">${fmt(e.nps14)}</td>
      <td class="num">${fmt(e.nps14DArrears)}</td>
      <td class="num">${fmt(e.nps10)}</td>
      <td class="num">${fmt(e.nps10DArrears)}</td>
      <td class="num">${fmtZ(e.totalGpfDcps)}</td>
      <td class="num">${fmt(e.incomeTax)}</td>
      <td class="num">${fmt(e.professionalTax)}</td>
      <td class="num bold">${fmtZ(e.totalGovtDeduction)}</td>
      <td class="num">${fmt(nonGovt)}</td>
      <td class="num">${fmt(salDed)}</td>
      <td class="num bold net">${fmtZ(e.netSalary)}</td>
    </tr>`;
  }).join('');

  const pw = getPrintWindow();
  if (!pw) { alert('Please allow popups for printing'); return; }

  pw.document.write(`<!DOCTYPE html>
<html><head>
<meta charset="utf-8"/>
<title></title>
<style>
*, *::before, *::after { margin:0; padding:0; box-sizing:border-box; }

@page {
  size: A3 landscape;
  margin: 8mm 6mm;
}

html {
  -webkit-print-color-adjust: exact !important;
  print-color-adjust: exact !important;
  width: 100%;
}

body {
  font-family: Arial, Helvetica, sans-serif;
  color: #000;
  background: #fff;
  margin: 0;
  padding: 0;
  width: 100%;
  max-width: 100%;
}

.hdr { text-align:center; margin-bottom:14px; }
.hdr-title   { font-size:18px; font-weight:bold; text-transform:uppercase; margin-bottom:5px; letter-spacing: 0.5px; }
.hdr-college { font-size:15px; font-weight: 600; margin-bottom:3px; }
.hdr-code    { font-size:13px; color:#222; }

table {
  width: 100%;
  border-collapse: collapse;
  table-layout: fixed;
  font-size: 11px;
  margin-bottom: 20px;
}

th, td {
  border: 1px solid #444;
  padding: 6px 4px;
  vertical-align: middle;
  overflow: hidden;
}

col.sn     { width: 2.2%; }
col.name   { width: 11.5%; }
col.desig  { width: 6.5%; }
col.ps     { width: 7.8%; }
col.bp     { width: 4.8%; }
col.gp     { width: 2.5%; }
col.num-sm { width: 3.4%; }
col.num-md { width: 4.3%; }

/* Group header row */
tr.h1 th {
  background: #b8cce4;
  font-weight: bold;
  text-align: center;
  font-size: 11.5px;
  padding: 7px 2px;
  border: 1px solid #444;
  white-space: nowrap;
}

/* Column name row */
tr.h2 th {
  background: #d6e4f0;
  font-weight: bold;
  text-align: center;
  font-size: 10.5px;
  line-height: 1.2;
  padding: 6px 2px;
  word-break: break-word;
}

/* Column number row */
tr.h3 th {
  background: #ebf3f9;
  font-weight: normal;
  text-align: center;
  font-size: 10px;
  padding: 3px 2px;
  color: #333;
}

td.c     { text-align:center; font-size:11.5px; }
td.num   { text-align:right; white-space:nowrap; font-family: Arial, sans-serif; font-size:11.5px; padding:6px 5px; }
td.bold  { font-weight:bold; }
td.gross { background:#e2efda !important; font-weight:bold; }
td.net   { background:#c6efce !important; font-weight:bold; }
td.name  { font-weight:bold; text-align:left; font-size:11.5px; padding:6px 6px; line-height:1.3; }
.acno    { display:block; font-size:9.5px; font-weight:normal; color:#444; margin-top:2px; font-family: monospace; }
td.desig { text-align:left; font-size:11px; padding:6px 4px; }
td.ps    { text-align:center; font-size:10.5px; white-space:nowrap; }

tr.row-even td { background-color:#ffffff; }
tr.row-odd  td { background-color:#f9fbfd; }

tr.tot td {
  font-weight: bold;
  background: #b8cce4 !important;
  text-align: right;
  font-size: 11.5px;
  border-top: 2px solid #000;
  border-bottom: 2px solid #000;
  padding: 8px 5px;
}
tr.tot td.lbl {
  text-align: center;
  font-family: Arial, sans-serif;
  font-size: 12px;
  letter-spacing: 1px;
}

.footer {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-top: 15px;
  width: 100%;
}
.advice {
  display: block;
  border: 1.5px solid #000;
  padding: 10px 16px;
  font-size: 12.5px;
  line-height: 1.8;
  width: 450px;
}
.advice b { font-size:13.5px; }
.signs {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding-right: 40px;
  margin-top: 35px;
}
.sign { text-align:center; min-width:240px; }
.sign-line { border-top:1.5px solid #000; margin-bottom:6px; }
.sign-name { font-size:13.5px; font-weight:bold; text-transform:uppercase; letter-spacing: 0.5px; }
.sign-sub { font-size:11.5px; margin-top:3px; color: #333; }
</style>
</head>
<body>

<div class="hdr">
  <div class="hdr-title">Statement Showing the Salary for the Month of ${monthName} ${year}</div>
  <div class="hdr-college">Name of the College :- ${collegeName}</div>
  <div class="hdr-code">College Code :- ${collegeCode||''}</div>
</div>

<table>
<colgroup>
  <col class="sn">
  <col class="name">
  <col class="desig">
  <col class="ps">
  <col class="bp">
  <col class="gp">
  <col class="num-sm" span="7">
  <col class="num-sm" span="2">
  <col class="num-md">
  <col class="num-sm" span="8">
  <col class="num-md">
  <col class="num-sm">
  <col class="num-sm">
  <col class="num-md">
</colgroup>
<thead>
  <tr class="h1">
    <th rowspan="3">S.N</th>
    <th rowspan="3">Name of the<br/>Employee</th>
    <th rowspan="3">Designation</th>
    <th rowspan="3">Pay Scale</th>
    <th colspan="2">Source Pay</th>
    <th colspan="7">Pay &amp; Allowances</th>
    <th colspan="2">NPS (Gross)</th>
    <th rowspan="3">Gross<br/>Total</th>
    <!-- FIX: colspan changed from 6 to 8 — now correctly covers all 8 govt deduction sub-cols:
         GPF, NPS14%, NPS14DAArr, NPS10%, NPS10DAArr, TotalGPF/DCPS, IncomeTax, ProfTax -->
    <th colspan="8">Government Deductions</th>
    <th rowspan="3">Total<br/>Govt.<br/>Deduct.</th>
    <th rowspan="3">Non<br/>Govt.</th>
    <th rowspan="3">Salary<br/>Deduct.</th>
    <th rowspan="3">Net<br/>Salary</th>
  </tr>
  <tr class="h2">
    <th>Basic<br/>Pay</th><th>G.Pay/<br/>D.Pay</th>
    <th>D.A</th><th>D.A<br/>Arrears</th>
    <th>H.R.A</th><th>HRA<br/>Arrears</th>
    <th>C.L.A</th><th>T.A</th><th>Other<br/>Allow.</th>
    <th>NPS 14%<br/>Basic+DA</th><th>NPS 14%<br/>DA Arr.</th>
    <th>G.P.F<br/>Subscr.</th><th>NPS<br/>14%</th><th>NPS 14%<br/>DA Arr.</th>
    <th>NPS<br/>10%</th><th>NPS 10%<br/>DA Arr.</th><th>Total<br/>GPF/DCPS</th>
    <th>Income<br/>Tax</th><th>Prof.<br/>Tax</th>
  </tr>
  <tr class="h3">
    <th>5</th><th>6</th>
    <th>7</th><th>8</th><th>9</th><th>10</th><th>11</th><th>12</th><th>13</th>
    <th>14</th><th>15</th>
    <th>17</th><th>18</th><th>19</th><th>20</th><th>21</th><th>22</th>
    <th>23</th><th>24</th>
  </tr>
</thead>
<tbody>
${dataRows}
<tr class="tot">
  <td colspan="4" class="lbl">TOTAL</td>
  <td>${fmtZ(tot('basicPay'))}</td><td>${fmtZ(tot('gradePay'))}</td>
  <td>${fmtZ(tot('da'))}</td><td>${fmtZ(tot('daArrears'))}</td>
  <td>${fmtZ(tot('hra'))}</td><td>${fmtZ(tot('hraArrears'))}</td>
  <td>${fmtZ(tot('cla'))}</td><td>${fmtZ(tot('ta'))}</td>
  <td>${fmtZ(tot('otherAllowances'))}</td>
  <td>${fmtZ(tot('nps14Basic'))}</td><td>${fmtZ(tot('nps14DaArrears'))}</td>
  <td class="gross">${fmtZ(tot('grossTotal'))}</td>
  <td>${fmtZ(tot('gpfSubscription'))}</td><td>${fmtZ(tot('nps14'))}</td>
  <td>${fmtZ(tot('nps14DArrears'))}</td><td>${fmtZ(tot('nps10'))}</td>
  <td>${fmtZ(tot('nps10DArrears'))}</td><td>${fmtZ(tot('totalGpfDcps'))}</td>
  <td>${fmtZ(tot('incomeTax'))}</td><td>${fmtZ(tot('professionalTax'))}</td>
  <td>${fmtZ(tot('totalGovtDeduction'))}</td>
  <td>${fmtZ(tot('otherDeduction'))}</td>
  <td>${fmtZ(totX('lic')+totX('smesAdvance')+totX('recovery')+totX('jrCollegeCredit'))}</td>
  <td class="net">${fmtZ(tot('netSalary'))}</td>
</tr>
</tbody>
</table>

<div class="footer">
  <div class="advice">
    <b>ADVICE TO</b><br/>
    <b>MAHARASHTRA BANK,</b><br/>
    KINDLY CREDIT A SUM OF RS. <b>${fmtZ(totalNetSalary)}.00</b> FROM OUR SALARY<br/>
    STAFF A/C NO. 6000160111-8 AND CREDIT THE SAME TO THE INDV. STAFF A/C.
  </div>
  <div class="signs">
    <div class="sign">
      <div class="sign-line"></div>
      <div class="sign-name">Principal</div>
      <div class="sign-sub">Dr.Bhanuben Mahendra Nanavati College of Home Science</div>
    </div>
  </div>
</div>

<script>
document.title = '';
window.onload = function () {
  setTimeout(function () { window.print(); }, 500);
};
<\/script>
</body></html>`);
  pw.document.close();
}
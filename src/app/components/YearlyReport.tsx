// src/app/components/YearlyReport.tsx
// UPDATED: Two new tabs added:
//   4. "Salary Register"  → SalaryRegisterAllTab  (all employees, annual totals)
//   5. "Employee-wise"    → EmployeeWiseRegisterTab (click employee → month-by-month)
// Print styles fixed: clear A3/A4 font sizes, crisp borders

import { useEffect, useState, useMemo } from 'react';
import {
  ArrowLeft, TrendingUp, TrendingDown, Minus,
  IndianRupee, Calendar, BarChart2, RefreshCw, Printer, FileText,
  Users, ChevronDown, ChevronUp, Search, User, TableProperties, UserCheck,
} from 'lucide-react';
import { Employee, College } from '../types/payroll';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  ResponsiveContainer, PieChart, Pie, Cell, Area, AreaChart,
} from 'recharts';
import { SalaryRegisterAllTab }   from './SalaryRegisterAllTab';
import { EmployeeWiseRegisterTab } from './EmployeeWiseRegisterTab';

const BASE = (import.meta as any).env?.VITE_API_BASE_URL ?? 'http://localhost:5000/api';

interface YearlyReportProps {
  college: College;
  year:    number;
  onBack:  () => void;
}

const FY_MONTHS    = [4,5,6,7,8,9,10,11,12,1,2,3];
const MONTH_LABELS = ['Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec','Jan','Feb','Mar'];
const MONTH_NAMES  = [
  'January','February','March','April','May','June',
  'July','August','September','October','November','December',
];

const PALETTE = {
  gross:      '#6366f1',
  deductions: '#f43f5e',
  net:        '#10b981',
  pie:        ['#6366f1','#10b981','#f59e0b','#f43f5e','#a855f7'],
};

const fmt  = (n: number) => '₹' + Math.round(n).toLocaleString('en-IN');
const fmtN = (n: number) => n === 0 ? '0' : Math.round(n).toLocaleString('en-IN');
const fmtL = (n: number) => {
  if (n >= 1_00_00_000) return `₹${(n / 1_00_00_000).toFixed(2)} Cr`;
  if (n >= 1_00_000)    return `₹${(n / 1_00_000).toFixed(2)} L`;
  return fmt(n);
};

function fyCalYear(month: number, startYear: number) {
  return month >= 4 ? startYear : startYear + 1;
}

function mapRecord(r: any): Employee {
  return {
    id:                  String(r.employeeId || r.employee_id || r.id),
    collegeId:           r.collegeId  || r.college_id,
    sno:                 r.sno        || 0,
    name:                r.name       || r.employee_name || '',
    designation:         r.designation || '',
    payScale:            r.payScale   || r.pay_scale || '',
    dateOfAppointment:   r.dateOfAppointment  || r.date_of_appointment  || '',
    dateOfIncrement:     r.dateOfIncrement    || r.date_of_increment    || '',
    dateOfBirth:         r.dateOfBirth        || r.date_of_birth        || '',
    dateOfRetirement:    r.dateOfRetirement   || r.date_of_retirement   || '',
    email:               r.email || '',
    status:              'active' as const,
    basicPay:            Number(r.basicPay           || r.basic_pay           || 0),
    gradePay:            Number(r.gradePay           || r.grade_pay           || 0),
    daArrears:           Number(r.daArrears          || r.da_arrears          || 0),
    da:                  Number(r.da                 || 0),
    hra:                 Number(r.hra                || 0),
    hraArrears:          Number(r.hraArrears         || r.hra_arrears         || 0),
    cla:                 Number(r.cla                || 0),
    ta:                  Number(r.ta                 || 0),
    otherAllowances:     Number(r.otherAllowances    || r.other_allowances    || 0),
    nps14Basic:          Number(r.nps14Basic         || r.nps14_basic         || 0),
    nps14DaArrears:      Number(r.nps14DaArrears     || r.nps14_da_arrears    || 0),
    grossTotal:          Number(r.grossTotal         || r.gross_total         || 0),
    gpfSubscription:     Number(r.gpfSubscription    || r.gpf_subscription    || 0),
    nps14:               Number(r.nps14              || 0),
    nps14DArrears:       Number(r.nps14DArrears      || r.nps14_d_arrears     || 0),
    nps10:               Number(r.nps10              || 0),
    nps10DArrears:       Number(r.nps10DArrears      || r.nps10_d_arrears     || 0),
    totalGpfDcps:        Number(r.totalGpfDcps       || r.total_gpf_dcps      || 0),
    incomeTax:           Number(r.incomeTax          || r.income_tax          || 0),
    professionalTax:     Number(r.professionalTax    || r.professional_tax    || 0),
    totalGovtDeduction:  Number(r.totalGovtDeduction || r.total_govt_deduction|| 0),
    otherDeduction:      Number(r.otherDeduction     || r.other_deduction     || 0),
    lic:                 Number(r.lic                || 0),
    smesAdvance:         Number(r.smesAdvance        || r.smes_advance        || 0),
    recovery:            Number(r.recovery           || 0),
    societyCredit:       Number(r.societyCredit      || r.society_credit      || 0),
    jrCollegeCredit:     Number(r.jrCollegeCredit    || r.jr_college_credit   || 0),
    netSalary:           Number(r.netSalary          || r.net_salary          || 0),
    isManualOverride:    r.isManualOverride || {},
  };
}

function sumEmp(emps: Employee[], field: keyof Employee): number {
  return emps.reduce((s, e) => s + (Number(e[field]) || 0), 0);
}

function calcDeductions(emps: Employee[]): number {
  return emps.reduce(
    (s, e) =>
      s +
      (e.totalGovtDeduction  || 0) +
      (e.otherDeduction      || 0) +
      ((e as any).lic            || 0) +
      ((e as any).smesAdvance    || 0) +
      ((e as any).recovery       || 0) +
      ((e as any).jrCollegeCredit|| 0),
    0,
  );
}

function calcEmpDeduction(e: Employee): number {
  return (
    (e.totalGovtDeduction  || 0) +
    (e.otherDeduction      || 0) +
    ((e as any).lic            || 0) +
    ((e as any).smesAdvance    || 0) +
    ((e as any).recovery       || 0) +
    ((e as any).jrCollegeCredit|| 0)
  );
}

interface EmpYearRow {
  id:          string;
  name:        string;
  designation: string;
  payScale:    string;
  months:      Record<number, Employee | null>;
}

function empRowAnnualCol(row: EmpYearRow, key: keyof Employee | 'totalDeduction'): number {
  return FY_MONTHS.reduce((s, m) => {
    const e = row.months[m];
    return s + (e ? getColVal(e, key) : 0);
  }, 0);
}

function Trend({ current, previous }: { current: number; previous: number }) {
  if (previous === 0) return null;
  const pct  = ((current - previous) / previous) * 100;
  const up   = pct >= 0;
  const Icon = Math.abs(pct) < 0.5 ? Minus : up ? TrendingUp : TrendingDown;
  return (
    <span className={`inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full ${
      up ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-600'
    }`}>
      <Icon className="w-3 h-3" />{Math.abs(pct).toFixed(1)}%
    </span>
  );
}

const CustomTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-white border border-gray-200 rounded-xl shadow-lg p-3 text-xs">
      <p className="font-semibold text-gray-700 mb-2">{label}</p>
      {payload.map((p: any) => (
        <div key={p.name} className="flex justify-between gap-6 py-0.5">
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full inline-block" style={{ background: p.color }} />
            <span className="text-gray-500">{p.name}</span>
          </span>
          <span className="font-semibold text-gray-800">{fmt(p.value)}</span>
        </div>
      ))}
    </div>
  );
};

const PieTooltip = ({ active, payload }: any) => {
  if (!active || !payload?.length) return null;
  const d = payload[0];
  return (
    <div className="bg-white border border-gray-200 rounded-xl shadow-lg p-3 text-xs">
      <p className="font-semibold text-gray-700">{d.name}</p>
      <p className="text-gray-500 mt-1">{fmt(d.value)}</p>
      <p className="text-gray-400">{d.payload.percentage}% of total</p>
    </div>
  );
};

// ─────────────────────────────────────────────────────────────
// SALARY STATEMENT
// ─────────────────────────────────────────────────────────────
function SalaryStatement({
  employees, college, month, year,
}: { employees: Employee[]; college: College; month: number; year: number }) {
  const monthName = MONTH_NAMES[month - 1] ?? '';
  const totals = {
    basic:    sumEmp(employees, 'basicPay'),
    da:       sumEmp(employees, 'da'),
    hra:      sumEmp(employees, 'hra'),
    cla:      sumEmp(employees, 'cla'),
    ta:       sumEmp(employees, 'ta'),
    npsEr:    sumEmp(employees, 'nps14Basic'),
    gross:    sumEmp(employees, 'grossTotal'),
    pf:       sumEmp(employees, 'gpfSubscription'),
    nps14:    sumEmp(employees, 'nps14'),
    nps10:    sumEmp(employees, 'nps10'),
    pt:       sumEmp(employees, 'professionalTax'),
    lbw:      0,
    lic:      employees.reduce((s, e) => s + ((e as any).lic || 0), 0),
    other:    sumEmp(employees, 'otherDeduction'),
    dedGross: calcDeductions(employees),
    net:      sumEmp(employees, 'netSalary'),
  };

  const handlePrint = () => {
    const el = document.getElementById('salary-statement-print');
    if (!el) return;
    const w = window.open('', '_blank');
    if (!w) return;
    w.document.write(`
      <html><head><title>Salary Statement – ${monthName} ${year}</title>
      <style>
        @page { size: A4 landscape; margin: 10mm; }
        * { box-sizing: border-box; margin: 0; padding: 0; font-family: Arial, sans-serif; }
        body { font-size: 11px; }
        .inst { text-align:center; font-size:15px; font-weight:bold; text-transform:uppercase; }
        .sub  { text-align:center; font-size:12px; margin-top:3px; }
        .title-bar { text-align:center; font-size:12px; font-weight:bold; text-transform:uppercase;
                     border-top:2px solid #000; border-bottom:2px solid #000;
                     padding:4px 0; margin:6px 0; }
        table { width:100%; border-collapse:collapse; font-size:10px; }
        th { background:#1a56db; color:#fff; text-align:center; padding:5px 4px;
             border:0.75px solid #1a56db; font-weight:600; line-height:1.4; }
        td { padding:4px 4px; border:0.75px solid #bbb; text-align:right; font-size:10px; }
        tr:nth-child(even) td { background:#f5f8ff; }
        tfoot td { background:#e8edf8; font-weight:bold; border:0.75px solid #999; font-size:11px; }
      </style></head>
      <body>${el.innerHTML}</body></html>
    `);
    w.document.close();
    w.focus();
    setTimeout(() => { w.print(); w.close(); }, 400);
  };

  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
      <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
        <div>
          <h2 className="text-sm font-semibold text-gray-900">Salary Statement</h2>
          <p className="text-xs text-gray-400 mt-0.5">Non-Teaching Staff — {monthName} {year}</p>
        </div>
        <button
          onClick={handlePrint}
          className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium px-4 py-2 rounded-lg transition-colors"
        >
          <Printer className="w-3.5 h-3.5" />Print / Save PDF
        </button>
      </div>

      <div className="overflow-x-auto p-4">
        <div id="salary-statement-print">
          <div className="inst">{(college as any).society ?? 'Seva Mandal Education Society'}</div>
          <div className="sub">{college.name}</div>
          <div style={{ textAlign:'center', fontWeight:'bold', fontSize:'11px', borderTop:'1.5px solid #000', borderBottom:'1.5px solid #000', padding:'3px 0', margin:'4px 0' }}>
            Statement Showing the Salary Paid to the Non Teaching Staff for the Month of {monthName} {year}
          </div>
          <table style={{ width:'100%', borderCollapse:'collapse', fontSize:'9px', fontFamily:'Arial,sans-serif' }}>
            <thead>
              <tr>
                {[
                  ['Srl.','left','18px'],['Name of Employee','left','100px'],
                  ['Bank A/C No.','','80px'],['Designation / Scale of Pay','left','90px'],
                  ['Basic S.Pay','','52px'],['D.A','','48px'],
                  ['H.R.A','','48px'],['C.L.A','','40px'],['T.A','','40px'],
                  ['NPS 14% ER Share','','52px'],['Gross Earn','','52px'],
                  ['PF','','44px'],['NPS 10% EE Share','','52px'],
                  ['PT','','36px'],['LBW','','40px'],['LIC','','44px'],
                  ['Other Dedns','','52px'],['Gross Dedns','','52px'],
                  ['Net Amount Payable','','60px'],
                ].map(([label, align, width], i) => (
                  <th key={i} style={{
                    background:'#1a56db', color:'#fff',
                    textAlign: (align === 'left' ? 'left' : 'center') as any,
                    padding:'4px 3px', border:'0.5px solid #1a56db',
                    fontWeight:600, fontSize:'8.5px', lineHeight:'1.3',
                    minWidth: width, whiteSpace:'normal',
                  }}>{label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {employees.map((e, idx) => {
                const dedGross = calcEmpDeduction(e);
                const bg = idx % 2 === 1 ? '#f5f8ff' : '#fff';
                const td = (val: any, left = false, bold = false, color = '') => (
                  <td style={{
                    padding:'3px', border:'0.5px solid #ccc',
                    textAlign: left ? 'left' as any : 'right' as any,
                    background: bg, fontWeight: bold ? 600 : 400,
                    color: color || '#111', fontSize:'8.5px',
                  }}>{val}</td>
                );
                return (
                  <tr key={e.id}>
                    {td(idx + 1, true)}
                    {td(e.name, true, true)}
                    {td((e as any).bankAccountNo || (e as any).accountNo || '—')}
                    {td(<span>{e.designation}<br /><span style={{ color:'#666', fontSize:'8px' }}>{e.payScale}</span></span>, true)}
                    {td(fmtN(e.basicPay))}{td(fmtN(e.da))}{td(fmtN(e.hra))}
                    {td(fmtN(e.cla))}{td(fmtN(e.ta))}{td(fmtN(e.nps14Basic))}
                    {td(fmtN(e.grossTotal), false, true, '#1a3a7a')}
                    {td(fmtN(e.gpfSubscription))}{td(fmtN(e.nps10))}
                    {td(fmtN(e.professionalTax))}{td('0')}
                    {td(fmtN((e as any).lic || 0))}{td(fmtN(e.otherDeduction))}
                    {td(fmtN(dedGross), false, false, '#c0392b')}
                    {td(fmtN(e.netSalary), false, true, '#1a7a3a')}
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr>
                {[
                  ['Total','left',4],
                  [fmtN(totals.basic),'',1],[fmtN(totals.da),'',1],
                  [fmtN(totals.hra),'',1],[fmtN(totals.cla),'',1],[fmtN(totals.ta),'',1],
                  [fmtN(totals.npsEr),'',1],[fmtN(totals.gross),'',1],
                  [fmtN(totals.pf),'',1],[fmtN(totals.nps10),'',1],
                  [fmtN(totals.pt),'',1],[fmtN(totals.lbw),'',1],
                  [fmtN(totals.lic),'',1],[fmtN(totals.other),'',1],
                  [fmtN(totals.dedGross),'',1],[fmtN(totals.net),'',1],
                ].map(([val, align, span], i) => (
                  <td key={i} colSpan={span as number} style={{
                    padding:'4px 3px', border:'0.5px solid #999',
                    background:'#e8edf8', fontWeight:700,
                    textAlign:(align === 'left' ? 'left':'right') as any, fontSize:'8.5px',
                  }}>{val}</td>
                ))}
              </tr>
            </tfoot>
          </table>
          <div style={{ fontSize:'9px', color:'#555', marginTop:'10px', borderTop:'1px solid #ccc', paddingTop:'5px' }}>
            <strong>Advice To Maharashtra Bank:</strong> Kindly debit a sum of ₹{fmtN(totals.net)} from our salary A/C and credit the same to the individual Staff A/C.
          </div>
          <div style={{ display:'flex', justifyContent:'center', marginTop:'24px', fontSize:'12px' }}>
            <div style={{ textAlign:'center' }}>
              <div style={{ borderTop:'1px solid #333', width:'130px', margin:'0 auto 4px' }} />
              <div style={{ fontWeight:'bold' }}>Principal</div>
              <div>{college.name}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// OLD SALARY REGISTER TAB (monthly, employee-by-employee accordion)
// ─────────────────────────────────────────────────────────────
const REG_COLS: { key: keyof Employee | 'totalDeduction'; label: string; color?: string }[] = [
  { key: 'basicPay',        label: 'Basic Pay' },
  { key: 'gradePay',        label: 'S.PAY' },
  { key: 'daArrears',       label: 'DA ARRS.' },
  { key: 'da',              label: 'DA' },
  { key: 'hra',             label: 'H.R.A.' },
  { key: 'hraArrears',      label: 'HRA ARRS.' },
  { key: 'cla',             label: 'C.L.A.' },
  { key: 'ta',              label: 'T.A.' },
  { key: 'nps14Basic',      label: 'NPS 14%' },
  { key: 'nps14DaArrears',  label: 'NPS 14% DA' },
  { key: 'grossTotal',      label: 'Gross Total', color: '#1a3a7a' },
  { key: 'gpfSubscription', label: 'GPF' },
  { key: 'nps14',           label: 'NPS 14%' },
  { key: 'nps14DArrears',   label: 'NPS 14% DA' },
  { key: 'nps10',           label: 'NPS 10%' },
  { key: 'nps10DArrears',   label: 'NPS 10% DA' },
  { key: 'incomeTax',       label: 'Income Tax' },
  { key: 'professionalTax', label: 'Prof. Tax' },
  { key: 'lic',             label: 'LIC' },
  { key: 'otherDeduction',  label: 'Other Ded.' },
  { key: 'jrCollegeCredit', label: 'JR College Credit' },
  { key: 'totalDeduction',  label: 'Total Ded.', color: '#c0392b' },
  { key: 'netSalary',       label: 'Net Salary', color: '#1a7a3a' },
];

function getColVal(e: Employee, key: keyof Employee | 'totalDeduction'): number {
  if (key === 'totalDeduction')  return calcEmpDeduction(e);
  if (key === 'jrCollegeCredit') return ((e as any).jrCollegeCredit || 0);
  if (key === 'lic')             return ((e as any).lic || 0);
  return Number(e[key as keyof Employee]) || 0;
}

function printEmpRegister(emp: EmpYearRow, college: College, year: number) {
  const el = document.getElementById(`emp-reg-${emp.id}`);
  if (!el) return;
  const w = window.open('', '_blank');
  if (!w) return;
  w.document.write(`
    <html><head>
    <title>Salary Register – ${emp.name} – FY ${year}-${(year+1).toString().slice(2)}</title>
    <style>
      @page { size: A3 landscape; margin: 12mm; }
      * { box-sizing:border-box; margin:0; padding:0; font-family:Arial,sans-serif; }
      body { font-size: 11px; }
      .inst { text-align:center; font-size:17px; font-weight:bold; text-transform:uppercase; }
      .sub  { text-align:center; font-size:14px; margin-top:3px; }
      .title-bar { text-align:center; font-size:13px; font-weight:bold;
                   border-top:2px solid #000; border-bottom:2px solid #000;
                   padding:5px 0; margin:8px 0; }
      .meta { font-size:12px; margin:4px 0 8px; }
      table { width:100%; border-collapse:collapse; font-size:10px; }
      th { background:#1a56db; color:#fff; text-align:center; padding:6px 4px;
           border:0.75px solid #1a56db; font-weight:600; white-space:nowrap; }
      td { padding:4px 5px; border:0.75px solid #ccc; text-align:right; font-size:10px; }
      tr:nth-child(even) td { background:#f5f8ff; }
      tfoot td { background:#dde4f5; font-weight:700; border:0.75px solid #999; font-size:11px; }
    </style></head>
    <body>${el.innerHTML}</body></html>
  `);
  w.document.close();
  w.focus();
  setTimeout(() => { w.print(); w.close(); }, 400);
}

function EmpRegisterCard({
  emp, college, year, expanded, onToggle,
}: {
  emp: EmpYearRow; college: College; year: number;
  expanded: boolean; onToggle: () => void;
}) {
  const annualGross = empRowAnnualCol(emp, 'grossTotal');
  const annualNet   = empRowAnnualCol(emp, 'netSalary');
  const annualDed   = empRowAnnualCol(emp, 'totalDeduction');

  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
      <button
        className="w-full px-6 py-4 flex items-center justify-between hover:bg-gray-50 transition-colors text-left"
        onClick={onToggle}
      >
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-indigo-100 flex items-center justify-center shrink-0">
            <User className="w-3.5 h-3.5 text-indigo-600" />
          </div>
          <div>
            <p className="text-sm font-semibold text-gray-900">{emp.name}</p>
            <p className="text-xs text-gray-400">
              {emp.designation}{emp.payScale ? ` · ${emp.payScale}` : ''}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-6">
          <div className="text-right hidden sm:block">
            <p className="text-xs text-gray-400">Annual Gross</p>
            <p className="text-xs font-semibold text-indigo-700">{fmt(annualGross)}</p>
          </div>
          <div className="text-right hidden sm:block">
            <p className="text-xs text-gray-400">Total Deductions</p>
            <p className="text-xs font-semibold text-rose-500">{fmt(annualDed)}</p>
          </div>
          <div className="text-right hidden sm:block">
            <p className="text-xs text-gray-400">Annual Net</p>
            <p className="text-xs font-semibold text-emerald-600">{fmt(annualNet)}</p>
          </div>
          {expanded
            ? <ChevronUp className="w-4 h-4 text-gray-400 shrink-0" />
            : <ChevronDown className="w-4 h-4 text-gray-400 shrink-0" />}
        </div>
      </button>

      {expanded && (
        <div className="border-t border-gray-100">
          <div className="px-6 py-3 border-b border-gray-50 flex items-center justify-between bg-indigo-50/40">
            <p className="text-xs text-gray-500">
              FY {year}–{(year+1).toString().slice(2)} · Month-by-month register
            </p>
            <button
              onClick={() => printEmpRegister(emp, college, year)}
              className="flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium px-3 py-1.5 rounded-lg transition-colors"
            >
              <Printer className="w-3 h-3" />Print
            </button>
          </div>

          <div className="overflow-x-auto p-4">
            <div id={`emp-reg-${emp.id}`}>
              <div className="inst">{(college as any).society ?? 'Seva Mandal Education Society'}</div>
              <div className="sub">{college.name}</div>
              <div style={{ textAlign:'center', fontWeight:'bold', fontSize:'11px',
                borderTop:'1.5px solid #000', borderBottom:'1.5px solid #000',
                padding:'3px 0', margin:'4px 0 8px' }}>
                Salary Register From {MONTH_NAMES[2]} {year} to {MONTH_NAMES[1]} {year+1}
              </div>
              <div style={{ fontSize:'10px', marginBottom:8 }}>
                <strong>Name:</strong> {emp.name} &nbsp;&nbsp;
                <strong>Designation:</strong> {emp.designation}
              </div>
              <table style={{ width:'100%', borderCollapse:'collapse', fontSize:'8px', fontFamily:'Arial,sans-serif' }}>
                <thead>
                  <tr>
                    <th style={{ background:'#1a56db', color:'#fff', padding:'3px 4px', border:'0.5px solid #1a56db', textAlign:'left', minWidth:52 }}>Month</th>
                    {REG_COLS.map(c => (
                      <th key={String(c.key)} style={{ background:'#1a56db', color:'#fff', padding:'3px 2px', border:'0.5px solid #1a56db', textAlign:'center', minWidth:46, whiteSpace:'normal', lineHeight:1.2, fontSize:'7.5px' }}>
                        {c.label}
                      </th>
                    ))}
                    <th style={{ background:'#1a56db', color:'#fff', padding:'3px 4px', border:'0.5px solid #1a56db', minWidth:52, fontSize:'7.5px' }}>Signature</th>
                  </tr>
                </thead>
                <tbody>
                  {FY_MONTHS.map((m, idx) => {
                    const e   = emp.months[m];
                    const bg  = idx % 2 === 1 ? '#f5f8ff' : '#fff';
                    const cy  = fyCalYear(m, year);
                    const lbl = `${MONTH_NAMES[m-1].slice(0,3)}-${String(cy).slice(2)}`;
                    return (
                      <tr key={m}>
                        <td style={{ padding:'2px 4px', border:'0.5px solid #ccc', textAlign:'left', background: bg, fontWeight:600, fontSize:'8px' }}>{lbl}</td>
                        {REG_COLS.map(c => {
                          const val = e ? getColVal(e, c.key) : 0;
                          return (
                            <td key={String(c.key)} style={{ padding:'2px 3px', border:'0.5px solid #ccc', textAlign:'right', background: bg, color: val === 0 ? '#ccc' : (c.color || '#111'), fontSize:'8px' }}>
                              {val === 0 ? '—' : Math.round(val).toLocaleString('en-IN')}
                            </td>
                          );
                        })}
                        <td style={{ padding:'2px 4px', border:'0.5px solid #ccc', background: bg }} />
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr>
                    <td style={{ padding:'3px 4px', border:'0.5px solid #999', background:'#dde4f5', fontWeight:700, textAlign:'left', fontSize:'8px' }}>TOTAL</td>
                    {REG_COLS.map(c => {
                      const total = empRowAnnualCol(emp, c.key);
                      return (
                        <td key={String(c.key)} style={{ padding:'3px', border:'0.5px solid #999', background:'#dde4f5', fontWeight:700, textAlign:'right', color: c.color || '#111', fontSize:'8px' }}>
                          {total === 0 ? '0' : Math.round(total).toLocaleString('en-IN')}
                        </td>
                      );
                    })}
                    <td style={{ background:'#dde4f5', border:'0.5px solid #999' }} />
                  </tr>
                </tfoot>
              </table>
              <div style={{ display:'flex', justifyContent:'flex-end', marginTop:20, fontSize:11 }}>
                <div style={{ textAlign:'center' }}>
                  <div style={{ borderTop:'1px solid #333', width:130, margin:'0 auto 4px' }} />
                  <strong>Principal</strong>
                  <div style={{ fontSize:10, color:'#555' }}>{college.name}</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function OldSalaryRegisterTab({
  monthlyEmployees, college, year,
}: { monthlyEmployees: Record<number, Employee[]>; college: College; year: number }) {
  const [search,   setSearch]   = useState('');
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  const empRows: EmpYearRow[] = useMemo(() => {
    const byId = new Map<string, EmpYearRow>();
    FY_MONTHS.forEach(m => {
      (monthlyEmployees[m] ?? []).forEach(e => {
        if (!byId.has(e.id)) {
          byId.set(e.id, { id: e.id, name: e.name, designation: e.designation, payScale: e.payScale,
            months: Object.fromEntries(FY_MONTHS.map(mm => [mm, null])) });
        }
        const row = byId.get(e.id)!;
        row.months[m] = e;
        if (e.name)        row.name        = e.name;
        if (e.designation) row.designation = e.designation;
      });
    });
    return Array.from(byId.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [monthlyEmployees]);

  const filtered = useMemo(() =>
    empRows.filter(e =>
      e.name.toLowerCase().includes(search.toLowerCase()) ||
      e.designation.toLowerCase().includes(search.toLowerCase())),
  [empRows, search]);

  const toggle = (id: string) => setExpanded(prev => {
    const n = new Set(prev);
    n.has(id) ? n.delete(id) : n.add(id);
    return n;
  });

  const grandTotals = useMemo(() =>
    REG_COLS.map(c => ({ label: c.label, key: c.key, color: c.color,
      value: empRows.reduce((s, row) => s + empRowAnnualCol(row, c.key), 0) })),
  [empRows]);

  if (empRows.length === 0) {
    return (
      <div className="bg-amber-50 border border-amber-200 rounded-xl p-10 text-center text-amber-700 text-sm">
        No payroll data found for FY {year}–{(year+1).toString().slice(2)}.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 flex-wrap">
        <div className="relative flex-1 min-w-48">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input value={search} onChange={e => setSearch(e.target.value)}
            placeholder="Search employee or designation…"
            className="w-full pl-9 pr-4 py-2 text-sm border border-gray-200 rounded-xl outline-none focus:border-indigo-400 bg-white" />
        </div>
        <button onClick={() => setExpanded(new Set(filtered.map(e => e.id)))}
          className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-indigo-600 px-3 py-2 border border-gray-200 rounded-lg bg-white transition-colors">
          <ChevronDown className="w-3.5 h-3.5" />Expand All
        </button>
        <button onClick={() => setExpanded(new Set())}
          className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-indigo-600 px-3 py-2 border border-gray-200 rounded-lg bg-white transition-colors">
          <ChevronUp className="w-3.5 h-3.5" />Collapse All
        </button>
      </div>
      <div className="bg-white rounded-2xl border border-indigo-100 shadow-sm p-5">
        <h2 className="text-sm font-semibold text-gray-800 mb-4">Annual Totals — FY {year}–{(year+1).toString().slice(2)}</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {[
            { label:'Gross Total',      key:'grossTotal'      as const, color:'text-indigo-700' },
            { label:'Total Deduction',  key:'totalDeduction'  as const, color:'text-rose-600'   },
            { label:'Net Salary',       key:'netSalary'       as const, color:'text-emerald-600'},
            { label:'Basic Pay',        key:'basicPay'        as const, color:'text-gray-800'   },
            { label:'DA',               key:'da'              as const, color:'text-gray-800'   },
            { label:'HRA',              key:'hra'             as const, color:'text-gray-800'   },
            { label:'Income Tax',       key:'incomeTax'       as const, color:'text-gray-800'   },
            { label:'GPF',              key:'gpfSubscription' as const, color:'text-gray-800'   },
          ].map(({ label, key, color }) => {
            const col = grandTotals.find(c => c.key === key);
            return (
              <div key={key} className="bg-gray-50 rounded-xl p-3">
                <p className="text-xs text-gray-400 mb-1">{label}</p>
                <p className={`text-sm font-bold ${color}`}>{fmt(col?.value ?? 0)}</p>
              </div>
            );
          })}
        </div>
      </div>
      {filtered.map(emp => (
        <EmpRegisterCard key={emp.id} emp={emp} college={college} year={year}
          expanded={expanded.has(emp.id)} onToggle={() => toggle(emp.id)} />
      ))}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// MAIN YearlyReport — 5 tabs
// ─────────────────────────────────────────────────────────────
export function YearlyReport({ college, year, onBack }: YearlyReportProps) {
  const [monthlyEmployees, setMonthlyEmployees] = useState<Record<number, Employee[]>>({});
  const [loading,          setLoading]          = useState(true);
  const [error,            setError]            = useState(false);
  const [statementMonth,   setStatementMonth]   = useState<number>(0);
  const [tab, setTab] = useState<'overview' | 'statement' | 'register' | 'salary-register' | 'employee-wise'>('overview');

  useEffect(() => {
    setLoading(true); setError(false);
    const fetches = FY_MONTHS.map(m => {
      const y = m >= 4 ? year : year + 1;
      return fetch(`${BASE}/payroll?college_id=${college.id}&month=${m}&year=${y}&limit=500`)
        .then(r => r.json())
        .then(res => ({ month: m, employees: (res.data ?? []).map(mapRecord) as Employee[] }))
        .catch(() => ({ month: m, employees: [] as Employee[] }));
    });
    Promise.all(fetches).then(results => {
      const map: Record<number, Employee[]> = {};
      results.forEach(({ month: m, employees }) => { map[m] = employees; });
      setMonthlyEmployees(map);
      const lastWithData = FY_MONTHS.slice().reverse().find(m => (map[m]?.length ?? 0) > 0);
      if (lastWithData) setStatementMonth(lastWithData);
      setLoading(false);
    }).catch(() => { setError(true); setLoading(false); });
  }, [college.id, year]);

  const monthlyData = useMemo(() =>
    FY_MONTHS.map((m, i) => {
      const emps = monthlyEmployees[m] ?? [];
      return {
        month: MONTH_LABELS[i], monthNum: m,
        salary:     sumEmp(emps, 'grossTotal'),
        deductions: calcDeductions(emps),
        net:        sumEmp(emps, 'netSalary'),
        empCount:   emps.length,
      };
    }),
  [monthlyEmployees]);

  const deductionBreakdown = useMemo(() => {
    const safe = monthlyEmployees ?? {};
    const latestEmps = FY_MONTHS.map(m => safe[m] ?? []).filter(e => e.length > 0).at(-1) ?? [];
    const totals: Record<string, number> = {
      'Govt. Deductions': latestEmps.reduce((s, e) => s + (e.totalGovtDeduction || 0), 0),
      'Other Deductions': latestEmps.reduce((s, e) => s + (e.otherDeduction || 0), 0),
      'LIC':              latestEmps.reduce((s, e) => s + ((e as any).lic || 0), 0),
      'SMES / Recovery':  latestEmps.reduce((s, e) => s + ((e as any).smesAdvance || 0) + ((e as any).recovery || 0), 0),
      'JR College Credit':latestEmps.reduce((s, e) => s + ((e as any).jrCollegeCredit || 0), 0),
    };
    const total = Object.values(totals).reduce((a, b) => a + b, 0);
    return Object.entries(totals).filter(([, v]) => v > 0).map(([name, value]) => ({
      name, value,
      percentage: total > 0 ? Math.round((value / total) * 100) : 0,
    }));
  }, [monthlyEmployees]);

  const totalSalary     = monthlyData.reduce((s, r) => s + r.salary,     0);
  const totalDeductions = monthlyData.reduce((s, r) => s + r.deductions, 0);
  const totalNet        = monthlyData.reduce((s, r) => s + r.net,        0);
  const nonZero         = monthlyData.filter(m => m.salary > 0);
  const lastNet         = nonZero.at(-1)?.net    ?? 0;
  const prevNet         = nonZero.at(-2)?.net    ?? 0;
  const lastGross       = nonZero.at(-1)?.salary ?? 0;
  const prevGross       = nonZero.at(-2)?.salary ?? 0;
  const deductionRate   = totalSalary > 0 ? ((totalDeductions / totalSalary) * 100).toFixed(1) : '0.0';
  const activeMonths    = nonZero.length;
  const statementEmps   = monthlyEmployees[statementMonth] ?? [];

  const TABS = [
    { key: 'overview'        as const, icon: <BarChart2       className="w-3.5 h-3.5" />, label: 'Annual Overview'  },
    { key: 'statement'       as const, icon: <FileText        className="w-3.5 h-3.5" />, label: 'Salary Statement' },
    { key: 'register'        as const, icon: <Users           className="w-3.5 h-3.5" />, label: 'Monthly Register' },
    { key: 'salary-register' as const, icon: <TableProperties className="w-3.5 h-3.5" />, label: 'Salary Register'  },
    { key: 'employee-wise'   as const, icon: <UserCheck       className="w-3.5 h-3.5" />, label: 'Employee-wise'    },
  ];

  return (
    <div className="min-h-screen" style={{ background: '#f8f9fb', fontFamily: "'DM Sans', system-ui, sans-serif" }}>
      {/* Top bar */}
      <div className="bg-white border-b border-gray-200 sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button onClick={onBack} className="flex items-center gap-2 text-sm text-gray-500 hover:text-gray-900 transition-colors">
              <ArrowLeft className="w-4 h-4" />Back
            </button>
            <div className="h-5 w-px bg-gray-200" />
            <div>
              <h1 className="text-base font-semibold text-gray-900 leading-tight">Annual Payroll Report</h1>
              <p className="text-xs text-gray-400">{college.name} &middot; FY {year}–{(year+1).toString().slice(2)}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 text-xs text-gray-400">
            <Calendar className="w-3.5 h-3.5" />
            {loading ? '…' : `${activeMonths} active month${activeMonths !== 1 ? 's' : ''}`}
          </div>
        </div>

        {/* Tabs */}
        <div className="max-w-7xl mx-auto px-6 flex gap-1 border-t border-gray-100 overflow-x-auto">
          {TABS.map(t => (
            <button key={t.key} onClick={() => setTab(t.key)}
              className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
                tab === t.key
                  ? 'border-indigo-600 text-indigo-700'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}>
              <span className="flex items-center gap-1.5">{t.icon}{t.label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-6 py-8 space-y-6">
        {loading ? (
          <div className="flex items-center justify-center h-64 text-gray-400">
            <div className="text-center">
              <RefreshCw className="w-8 h-8 mx-auto mb-3 animate-spin text-indigo-300" />
              <p className="text-sm">Loading annual report…</p>
            </div>
          </div>
        ) : error ? (
          <div className="bg-red-50 border border-red-200 rounded-xl p-6 text-center text-red-600 text-sm">
            Failed to load data. Please try again.
          </div>

        ) : tab === 'salary-register' ? (
          <SalaryRegisterAllTab
            monthlyEmployees={monthlyEmployees}
            college={college}
            year={year}
          />

        ) : tab === 'employee-wise' ? (
          <EmployeeWiseRegisterTab
            monthlyEmployees={monthlyEmployees}
            college={college}
            year={year}
          />

        ) : tab === 'overview' ? (
          activeMonths === 0 ? (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-10 text-center text-amber-700 text-sm">
              No saved payroll found for FY {year}–{(year+1).toString().slice(2)}.
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  { label:'Gross Salary',    value:fmtL(totalSalary),     sub:<><Trend current={lastGross} previous={prevGross}/><span className="text-xs text-gray-400">vs prev month</span></>, icon:<IndianRupee className="w-3.5 h-3.5 text-indigo-500"/>, bg:'bg-indigo-50',  color:'text-gray-900'    },
                  { label:'Total Deductions',value:fmtL(totalDeductions),  sub:<span className="text-xs text-gray-400">{deductionRate}% of gross</span>,                                          icon:<TrendingDown className="w-3.5 h-3.5 text-rose-500"/>,    bg:'bg-rose-50',    color:'text-rose-600'    },
                  { label:'Net Paid Out',    value:fmtL(totalNet),         sub:<><Trend current={lastNet} previous={prevNet}/><span className="text-xs text-gray-400">vs prev month</span></>,   icon:<TrendingUp   className="w-3.5 h-3.5 text-emerald-500"/>, bg:'bg-emerald-50', color:'text-emerald-600' },
                  { label:'Avg Monthly Net', value:fmtL(activeMonths > 0 ? totalNet / activeMonths : 0), sub:<span className="text-xs text-gray-400">over {activeMonths} months</span>,          icon:<BarChart2    className="w-3.5 h-3.5 text-amber-500"/>,   bg:'bg-amber-50',   color:'text-gray-900'    },
                ].map((k, i) => (
                  <div key={i} className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
                    <div className="flex items-start justify-between mb-3">
                      <span className="text-xs font-medium text-gray-400 uppercase tracking-wide">{k.label}</span>
                      <div className={`${k.bg} p-1.5 rounded-lg`}>{k.icon}</div>
                    </div>
                    <p className={`text-2xl font-bold tracking-tight ${k.color}`}>{k.value}</p>
                    <div className="mt-2 flex items-center gap-2">{k.sub}</div>
                  </div>
                ))}
              </div>
              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
                <div className="mb-5">
                  <h2 className="text-sm font-semibold text-gray-900">Net Salary Trend</h2>
                  <p className="text-xs text-gray-400 mt-0.5">Monthly net payout — FY {year}–{(year+1).toString().slice(2)}</p>
                </div>
                <ResponsiveContainer width="100%" height={220}>
                  <AreaChart data={monthlyData} margin={{ top:4, right:4, left:0, bottom:0 }}>
                    <defs>
                      <linearGradient id="netGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%"  stopColor={PALETTE.net} stopOpacity={0.15}/>
                        <stop offset="95%" stopColor={PALETTE.net} stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9"/>
                    <XAxis dataKey="month" tick={{fontSize:11,fill:'#94a3b8'}} axisLine={false} tickLine={false}/>
                    <YAxis tick={{fontSize:11,fill:'#94a3b8'}} axisLine={false} tickLine={false} tickFormatter={v=>fmtL(v)} width={72}/>
                    <Tooltip content={<CustomTooltip/>}/>
                    <Area type="monotone" dataKey="net" stroke={PALETTE.net} strokeWidth={2} fill="url(#netGrad)" name="Net Salary" dot={{r:3,fill:PALETTE.net,strokeWidth:0}} activeDot={{r:5}}/>
                  </AreaChart>
                </ResponsiveContainer>
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
                  <div className="mb-5">
                    <h2 className="text-sm font-semibold text-gray-900">Monthly Overview</h2>
                    <p className="text-xs text-gray-400 mt-0.5">Gross, deductions and net by month</p>
                  </div>
                  <ResponsiveContainer width="100%" height={260}>
                    <BarChart data={monthlyData} barCategoryGap="30%" barGap={2} margin={{top:4,right:4,left:0,bottom:0}}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false}/>
                      <XAxis dataKey="month" tick={{fontSize:11,fill:'#94a3b8'}} axisLine={false} tickLine={false}/>
                      <YAxis tick={{fontSize:11,fill:'#94a3b8'}} axisLine={false} tickLine={false} tickFormatter={v=>fmtL(v)} width={72}/>
                      <Tooltip content={<CustomTooltip/>}/>
                      <Legend iconType="circle" iconSize={8} formatter={(v)=><span style={{fontSize:11,color:'#64748b'}}>{v}</span>}/>
                      <Bar dataKey="salary"     fill={PALETTE.gross}      name="Gross"      radius={[3,3,0,0]}/>
                      <Bar dataKey="deductions" fill={PALETTE.deductions} name="Deductions" radius={[3,3,0,0]}/>
                      <Bar dataKey="net"        fill={PALETTE.net}        name="Net"        radius={[3,3,0,0]}/>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
                  <div className="mb-5">
                    <h2 className="text-sm font-semibold text-gray-900">Deduction Breakdown</h2>
                    <p className="text-xs text-gray-400 mt-0.5">Latest month composition</p>
                  </div>
                  {deductionBreakdown.length === 0 ? (
                    <div className="flex items-center justify-center h-40 text-xs text-gray-400">No deduction data</div>
                  ) : (
                    <>
                      <ResponsiveContainer width="100%" height={180}>
                        <PieChart>
                          <Pie data={deductionBreakdown} cx="50%" cy="50%" innerRadius={48} outerRadius={78} dataKey="value" paddingAngle={3}>
                            {deductionBreakdown.map((_, i) => <Cell key={i} fill={PALETTE.pie[i % PALETTE.pie.length]}/>)}
                          </Pie>
                          <Tooltip content={<PieTooltip/>}/>
                        </PieChart>
                      </ResponsiveContainer>
                      <div className="space-y-2 mt-2">
                        {deductionBreakdown.map((d, i) => (
                          <div key={d.name} className="flex items-center justify-between text-xs">
                            <div className="flex items-center gap-2">
                              <span className="w-2 h-2 rounded-full shrink-0" style={{background:PALETTE.pie[i%PALETTE.pie.length]}}/>
                              <span className="text-gray-600">{d.name}</span>
                            </div>
                            <span className="font-medium text-gray-800">{d.percentage}%</span>
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              </div>
              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
                <div className="px-6 py-4 border-b border-gray-100">
                  <h2 className="text-sm font-semibold text-gray-900">Monthly Breakdown</h2>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="bg-gray-50 text-xs text-gray-500 uppercase tracking-wide">
                        <th className="px-6 py-3 text-left  font-medium">Month</th>
                        <th className="px-6 py-3 text-right font-medium">Employees</th>
                        <th className="px-6 py-3 text-right font-medium">Gross Salary</th>
                        <th className="px-6 py-3 text-right font-medium">Deductions</th>
                        <th className="px-6 py-3 text-right font-medium">Net Salary</th>
                        <th className="px-6 py-3 text-right font-medium">Ded. %</th>
                        <th className="px-6 py-3 text-right font-medium">Net Bar</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-50">
                      {monthlyData.map((data, i) => {
                        const dedPct    = data.salary > 0 ? ((data.deductions / data.salary) * 100).toFixed(1) : '—';
                        const maxNet    = Math.max(...monthlyData.map(m => m.net), 1);
                        const netBarPct = Math.round((data.net / maxNet) * 100);
                        const isEmpty   = data.salary === 0;
                        return (
                          <tr key={i} className={`hover:bg-gray-50 transition-colors ${isEmpty ? 'opacity-40' : ''}`}>
                            <td className="px-6 py-3 font-medium text-gray-700">{data.month}</td>
                            <td className="px-6 py-3 text-right text-gray-500">{isEmpty ? '—' : data.empCount}</td>
                            <td className="px-6 py-3 text-right text-gray-800">{isEmpty ? '—' : fmt(data.salary)}</td>
                            <td className="px-6 py-3 text-right text-rose-600">{isEmpty ? '—' : fmt(data.deductions)}</td>
                            <td className="px-6 py-3 text-right font-semibold text-emerald-600">{isEmpty ? '—' : fmt(data.net)}</td>
                            <td className="px-6 py-3 text-right text-gray-500">{isEmpty ? '—' : `${dedPct}%`}</td>
                            <td className="px-6 py-3">
                              <div className="flex items-center justify-end gap-2">
                                <div className="w-20 bg-gray-100 rounded-full h-1.5">
                                  <div className="h-1.5 rounded-full bg-emerald-400 transition-all" style={{width:`${netBarPct}%`}}/>
                                </div>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                    <tfoot>
                      <tr className="bg-gray-50 font-semibold text-sm border-t-2 border-gray-200">
                        <td className="px-6 py-3 text-gray-700">Annual Total</td>
                        <td className="px-6 py-3 text-right text-gray-500">{monthlyData.reduce((s, m) => s + m.empCount, 0)} records</td>
                        <td className="px-6 py-3 text-right text-gray-900">{fmt(totalSalary)}</td>
                        <td className="px-6 py-3 text-right text-rose-600">{fmt(totalDeductions)}</td>
                        <td className="px-6 py-3 text-right text-emerald-600">{fmt(totalNet)}</td>
                        <td className="px-6 py-3 text-right text-gray-500">{deductionRate}%</td>
                        <td className="px-6 py-3"/>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>
            </>
          )

        ) : tab === 'statement' ? (
          <div className="space-y-4">
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm px-6 py-4 flex items-center gap-4 flex-wrap">
              <span className="text-sm font-medium text-gray-700">Select Month:</span>
              <div className="flex flex-wrap gap-2">
                {FY_MONTHS.map(m => {
                  const hasData = (monthlyEmployees[m] ?? []).length > 0;
                  const y = m >= 4 ? year : year + 1;
                  return (
                    <button key={m} onClick={() => setStatementMonth(m)} disabled={!hasData}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${
                        statementMonth === m
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : hasData
                            ? 'bg-white text-gray-700 border-gray-200 hover:border-indigo-300 hover:text-indigo-600'
                            : 'bg-gray-50 text-gray-300 border-gray-100 cursor-not-allowed'
                      }`}>
                      {MONTH_NAMES[m-1].slice(0,3)} {y}
                      {hasData && statementMonth !== m && <span className="ml-1 w-1.5 h-1.5 rounded-full bg-emerald-400 inline-block"/>}
                    </button>
                  );
                })}
              </div>
            </div>
            {statementEmps.length === 0 ? (
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-10 text-center text-amber-700 text-sm">
                No saved payroll for {MONTH_NAMES[(statementMonth || 1) - 1]}.
              </div>
            ) : (
              <SalaryStatement employees={statementEmps} college={college}
                month={statementMonth} year={statementMonth >= 4 ? year : year + 1} />
            )}
          </div>

        ) : (
          <OldSalaryRegisterTab monthlyEmployees={monthlyEmployees} college={college} year={year} />
        )}
      </div>
    </div>
  );
}
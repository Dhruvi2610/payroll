// src/app/components/EmployeeWiseRegisterTab.tsx

import { useState, useMemo } from 'react';
import {
  User, ChevronRight, ArrowLeft, Printer, Search,
  TrendingUp, TrendingDown, IndianRupee,
} from 'lucide-react';
import { Employee, College } from '../types/payroll';

interface Props {
  monthlyEmployees: Record<number, Employee[]>;
  college: College;
  year: number;
}

const FY_MONTHS   = [4, 5, 6, 7, 8, 9, 10, 11, 12, 1, 2, 3];
const MONTH_NAMES = [
  'January','February','March','April','May','June',
  'July','August','September','October','November','December',
];

const fmtN = (n: number) =>
  n === 0 ? '' : Math.round(n).toLocaleString('en-IN');

const fmtDisplay = (n: number) =>
  n === 0 ? '—' : '₹' + Math.round(n).toLocaleString('en-IN');

function fyCalYear(m: number, sy: number) { return m >= 4 ? sy : sy + 1; }

function monthLabel(m: number, sy: number) {
  return `${MONTH_NAMES[m - 1].slice(0, 3)}-${String(fyCalYear(m, sy)).slice(2)}`;
}

function initials(name: string) {
  return name
    .replace(/^(Mr\.|Mrs\.|Miss\.|Dr\.)\s*/i, '')
    .split(' ').filter(Boolean).slice(0, 2)
    .map(w => w[0]).join('').toUpperCase();
}

interface EmpYearData {
  emp: Employee;
  months: { month: number; data: Employee | null }[];
}

function buildEmpYearData(me: Record<number, Employee[]>): EmpYearData[] {
  const byId = new Map<string, { emp: Employee; months: Record<number, Employee | null> }>();
  FY_MONTHS.forEach(m => {
    (me[m] ?? []).forEach(e => {
      if (!byId.has(e.id))
        byId.set(e.id, { emp: e, months: Object.fromEntries(FY_MONTHS.map(mm => [mm, null])) });
      const row = byId.get(e.id)!;
      row.months[m] = e;
      if (e.name)        row.emp = { ...row.emp, name: e.name };
      if (e.designation) row.emp = { ...row.emp, designation: e.designation };
    });
  });
  return Array.from(byId.values())
    .sort((a, b) => (a.emp.sno || 0) - (b.emp.sno || 0) || a.emp.name.localeCompare(b.emp.name))
    .map(({ emp, months }) => ({ emp, months: FY_MONTHS.map(m => ({ month: m, data: months[m] })) }));
}

function empSum(d: EmpYearData, field: string): number {
  return d.months.reduce((s, { data }) => s + (data ? (Number((data as any)[field]) || 0) : 0), 0);
}

function calcDed(e: Employee): number {
  return (e.totalGovtDeduction || 0) + (e.otherDeduction || 0)
    + ((e as any).lic || 0) + ((e as any).smesAdvance || 0)
    + ((e as any).recovery || 0) + ((e as any).jrCollegeCredit || 0);
}

const COLS: { key: string; label: string; color?: 'gross' | 'ded' | 'net' }[] = [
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
  { key: 'grossTotal',      label: 'Gross Total',  color: 'gross' },
  { key: 'gpfSubscription', label: 'GPF' },
  { key: 'nps14',           label: 'NPS 14%' },
  { key: 'nps14DArrears',   label: 'NPS 14% DA' },
  { key: 'nps10',           label: 'NPS 10%' },
  { key: 'nps10DArrears',   label: 'NPS 10% DA' },
  { key: 'incomeTax',       label: 'Income Tax' },
  { key: 'professionalTax', label: 'Prof. Tax' },
  { key: 'lic',             label: 'LIC' },
  { key: 'otherDeduction',  label: 'Other Ded.' },
  { key: 'jrCollegeCredit', label: 'Jr. Cr. Soc.' },
  { key: '__totalDed__',    label: 'Total Ded.',   color: 'ded' },
  { key: 'netSalary',       label: 'Net Salary',   color: 'net' },
];

function getVal(e: Employee, key: string): number {
  if (key === '__totalDed__') return calcDed(e);
  return Number((e as any)[key]) || 0;
}

// ─── PRINT ────────────────────────────────────────────────────────────────────
function printEmpRegister(data: EmpYearData, college: College, year: number) {
  const society = (college as any).society ?? 'Seva Mandal Education Society';

  const bodyRows = data.months.map(({ month, data: d }) => {
    const lbl     = monthLabel(month, year);
    const isEmpty = !d || d.grossTotal === 0;
    const rowBg   = isEmpty ? 'background:#f7f7f7;' : '';
    const cells   = COLS.map(c => {
      const val = d ? getVal(d, c.key) : 0;
      let color = '#222';
      if (c.color === 'gross') color = '#1a3a7a';
      if (c.color === 'ded')   color = '#b91c1c';
      if (c.color === 'net')   color = '#15803d';
      return `<td style="padding:5px 6px;border:1px solid #bbb;text-align:right;color:${color};${isEmpty ? 'color:#aaa;' : ''}font-weight:${c.color === 'net' ? '700' : c.color === 'gross' ? '600' : '400'};">
        ${isEmpty || val === 0 ? '—' : fmtN(val)}
      </td>`;
    }).join('');
    // stamp cell — tall enough for a rubber stamp
    return `<tr style="${rowBg}">
      <td style="padding:5px 8px;border:1px solid #bbb;text-align:left;font-weight:700;white-space:nowrap;">${lbl}</td>
      ${cells}
      <td style="padding:0;border:1px solid #bbb;min-width:90px;width:90px;height:52px;"></td>
    </tr>`;
  }).join('');

  const totalCells = COLS.map(c => {
    const tot = c.key === '__totalDed__'
      ? data.months.reduce((s, { data: d }) => s + (d ? calcDed(d) : 0), 0)
      : data.months.reduce((s, { data: d }) => s + (d ? (Number((d as any)[c.key]) || 0) : 0), 0);
    let bg = '#1e3a5f'; let color = '#fff';
    if (c.color === 'gross') { bg = '#1e4d2b'; }
    if (c.color === 'ded')   { bg = '#7f1d1d'; }
    if (c.color === 'net')   { bg = '#14532d'; }
    return `<td style="padding:6px;border:1px solid #2d5a9e;background:${bg};color:${color};text-align:right;font-weight:700;">${tot === 0 ? '0' : fmtN(tot)}</td>`;
  }).join('');

  const headerCells = COLS.map(c => {
    let bg = '#1e3a5f';
    if (c.color === 'gross') bg = '#1e4d2b';
    if (c.color === 'ded')   bg = '#7f1d1d';
    if (c.color === 'net')   bg = '#14532d';
    return `<th style="background:${bg};color:#fff;padding:7px 5px;border:1px solid #2d5a9e;text-align:center;font-weight:700;white-space:normal;line-height:1.4;min-width:58px;">${c.label}</th>`;
  }).join('');

  const html = `<!DOCTYPE html><html><head>
<meta charset="utf-8">
<title>Salary Register – ${data.emp.name}</title>
<style>
  @page { size: A3 landscape; margin: 15mm 12mm; }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: Arial, Helvetica, sans-serif; font-size: 13px; color: #111; background: #fff; }
  .inst  { text-align:center; font-size:20px; font-weight:900; text-transform:uppercase; letter-spacing:0.5px; }
  .addr  { text-align:center; font-size:15px; margin-top:4px; }
  .title { text-align:center; font-size:14px; font-weight:700;
           border-top:2.5px solid #000; border-bottom:2.5px solid #000;
           padding:6px 0; margin:10px 0 6px; text-transform:uppercase; letter-spacing:0.3px; }
  .meta  { font-size:13px; margin-bottom:10px; line-height:1.8; }
  .meta strong { font-weight:700; }
  table  { width:100%; border-collapse:collapse; font-size:12px; }
  tfoot td { font-size:13px; }
  .sig-wrap { display:flex; justify-content:flex-end; margin-top:28px; }
  .sig-box  { text-align:center; font-size:13px; }
  .sig-line { border-top:2px solid #333; width:180px; margin:0 auto 5px; }
</style>
</head><body>
<div class="inst">${society}</div>
<div class="addr">${college.name}</div>
<div class="title">Salary Register — ${MONTH_NAMES[3]} ${year} to ${MONTH_NAMES[2]} ${year + 1}</div>
<div class="meta">
  <strong>Name:</strong> ${data.emp.name} &nbsp;&nbsp;&nbsp;
  <strong>Designation:</strong> ${data.emp.designation || '—'} &nbsp;&nbsp;&nbsp;
  <strong>Pay Scale:</strong> ${data.emp.payScale || '—'}
</div>
<table>
  <thead>
    <tr>
      <th style="background:#1e3a5f;color:#fff;padding:7px 8px;border:1px solid #2d5a9e;text-align:left;min-width:70px;font-weight:700;">Month</th>
      ${headerCells}
      <th style="background:#374151;color:#fff;padding:7px 8px;border:1px solid #4b5563;text-align:center;min-width:90px;width:90px;font-weight:700;">Signature /<br>Stamp</th>
    </tr>
  </thead>
  <tbody>${bodyRows}</tbody>
  <tfoot>
    <tr>
      <td style="padding:7px 8px;border:1px solid #2d5a9e;background:#1e3a5f;color:#fff;font-weight:700;text-align:left;">TOTAL</td>
      ${totalCells}
      <td style="background:#374151;border:1px solid #4b5563;"></td>
    </tr>
  </tfoot>
</table>
<div class="sig-wrap">
  <div class="sig-box">
    <div class="sig-line"></div>
    <strong>Principal</strong><br>
    <span style="font-size:12px;color:#555;">${college.name}</span>
  </div>
</div>
</body></html>`;

  const w = window.open('', '_blank');
  if (!w) return;
  w.document.write(html);
  w.document.close();
  w.focus();
  setTimeout(() => { w.print(); w.close(); }, 600);
}

// ─── Employee list card ───────────────────────────────────────────────────────
function EmpListCard({ data, onClick }: { data: EmpYearData; onClick: () => void }) {
  const annualGross  = empSum(data, 'grossTotal');
  const annualNet    = empSum(data, 'netSalary');
  const activeMonths = data.months.filter(({ data: d }) => d && d.grossTotal > 0).length;
  return (
    <button
      onClick={onClick}
      className="w-full flex items-center gap-4 bg-white hover:bg-indigo-50/40 border border-gray-100 hover:border-indigo-200 rounded-xl px-5 py-3.5 transition-all text-left group"
    >
      <div className="w-9 h-9 rounded-full bg-indigo-100 flex items-center justify-center shrink-0 text-indigo-600 text-xs font-semibold group-hover:bg-indigo-200 transition-colors">
        {initials(data.emp.name)}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-gray-900 truncate">{data.emp.name}</p>
        <p className="text-xs text-gray-400 truncate">
          {data.emp.designation || 'Employee'}{data.emp.payScale ? ` · ${data.emp.payScale}` : ''}
        </p>
      </div>
      <div className="hidden sm:flex items-center gap-6 shrink-0">
        <div className="text-right">
          <p className="text-[10px] text-gray-400">Gross</p>
          <p className="text-xs font-semibold text-indigo-700">
            ₹{annualGross > 0 ? Math.round(annualGross).toLocaleString('en-IN') : '—'}
          </p>
        </div>
        <div className="text-right">
          <p className="text-[10px] text-gray-400">Net</p>
          <p className="text-xs font-semibold text-emerald-600">
            ₹{annualNet > 0 ? Math.round(annualNet).toLocaleString('en-IN') : '—'}
          </p>
        </div>
        <div className="text-right">
          <p className="text-[10px] text-gray-400">Months</p>
          <p className="text-xs font-semibold text-gray-600">{activeMonths}/12</p>
        </div>
      </div>
      <ChevronRight className="w-4 h-4 text-gray-300 group-hover:text-indigo-400 transition-colors shrink-0" />
    </button>
  );
}

// ─── Detail view ──────────────────────────────────────────────────────────────
function EmpDetailView({ data, college, year, onBack }: {
  data: EmpYearData; college: College; year: number; onBack: () => void;
}) {
  const annualGross = empSum(data, 'grossTotal');
  const annualNet   = empSum(data, 'netSalary');
  const annualBasic = empSum(data, 'basicPay');
  const annualDed   = data.months.reduce((s, { data: d }) => s + (d ? calcDed(d) : 0), 0);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <button onClick={onBack}
          className="flex items-center gap-2 text-sm text-gray-500 hover:text-gray-900 border border-gray-200 hover:border-gray-300 rounded-lg px-4 py-2 bg-white transition-colors">
          <ArrowLeft className="w-4 h-4" />All employees
        </button>
        <button onClick={() => printEmpRegister(data, college, year)}
          className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium px-4 py-2 rounded-lg transition-colors">
          <Printer className="w-3.5 h-3.5" />Print A3
        </button>
      </div>

      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm px-6 py-5">
        <div className="flex items-center gap-4 mb-4">
          <div className="w-12 h-12 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-600 font-semibold text-sm">
            {initials(data.emp.name)}
          </div>
          <div>
            <h2 className="text-base font-semibold text-gray-900">{data.emp.name}</h2>
            <p className="text-xs text-gray-400">
              {data.emp.designation || 'Employee'}
              {data.emp.payScale ? ` · ${data.emp.payScale}` : ''}
              {` · FY ${year}–${String(year + 1).slice(2)}`}
            </p>
          </div>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: 'Annual Gross',     val: annualGross, icon: <IndianRupee className="w-3.5 h-3.5 text-indigo-500" />,  cls: 'text-indigo-700',  bg: 'bg-indigo-50'  },
            { label: 'Total Deductions', val: annualDed,   icon: <TrendingDown className="w-3.5 h-3.5 text-rose-500" />,   cls: 'text-rose-600',    bg: 'bg-rose-50'    },
            { label: 'Annual Net',       val: annualNet,   icon: <TrendingUp   className="w-3.5 h-3.5 text-emerald-500" />, cls: 'text-emerald-700', bg: 'bg-emerald-50' },
            { label: 'Basic Pay',        val: annualBasic, icon: <User          className="w-3.5 h-3.5 text-amber-500" />,  cls: 'text-amber-700',   bg: 'bg-amber-50'   },
          ].map(({ label, val, icon, cls, bg }) => (
            <div key={label} className={`${bg} rounded-xl p-3`}>
              <div className="flex items-center gap-1.5 mb-1">{icon}<p className="text-[10px] text-gray-500">{label}</p></div>
              <p className={`text-sm font-bold ${cls}`}>{fmtDisplay(val)}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="px-5 py-3 border-b border-gray-100">
          <h3 className="text-sm font-semibold text-gray-900">
            Month-by-month register — {MONTH_NAMES[3]} {year} to {MONTH_NAMES[2]} {year + 1}
          </h3>
          <p className="text-xs text-gray-400 mt-0.5">All 12 months of the financial year</p>
        </div>
        <div className="overflow-x-auto">
          <table className="border-collapse text-[10px] min-w-max w-full">
            <thead>
              <tr>
                <th className="bg-[#1e3a5f] text-white px-3 py-2 text-left text-[9px] font-semibold border border-[#2d5a9e] min-w-[64px]">Month</th>
                {COLS.map(c => (
                  <th key={c.key} style={{ minWidth: 50 }}
                    className={`px-2 py-2 text-center border text-[9px] font-semibold leading-tight whitespace-normal ${
                      c.color === 'gross' ? 'bg-[#1e4d2b] text-white border-[#2d7a45]' :
                      c.color === 'net'   ? 'bg-[#14532d] text-white border-[#166534]' :
                      c.color === 'ded'   ? 'bg-[#7f1d1d] text-white border-[#991b1b]' :
                                            'bg-[#1e3a5f] text-white border-[#2d5a9e]'
                    }`}>{c.label}</th>
                ))}
                <th className="bg-[#374151] text-white px-2 py-2 text-center text-[9px] border border-[#4b5563] min-w-[80px]">
                  Signature /<br/>Stamp
                </th>
              </tr>
            </thead>
            <tbody>
              {data.months.map(({ month, data: d }, idx) => {
                const isEmpty = !d || d.grossTotal === 0;
                return (
                  <tr key={month} className={`${idx % 2 === 1 ? 'bg-slate-50' : 'bg-white'} ${isEmpty ? 'opacity-40' : ''}`}>
                    <td className="border border-gray-200 px-3 py-1.5 text-left font-semibold text-gray-700 whitespace-nowrap">
                      {monthLabel(month, year)}
                    </td>
                    {COLS.map(c => {
                      const val = d ? getVal(d, c.key) : 0;
                      return (
                        <td key={c.key}
                          className={`border border-gray-200 px-2 py-1.5 text-right ${
                            c.color === 'gross' ? 'text-indigo-800 font-semibold bg-indigo-50/60' :
                            c.color === 'net'   ? 'text-emerald-700 font-bold bg-emerald-50/60' :
                            c.color === 'ded'   ? 'text-rose-700 bg-rose-50/60' :
                                                  val === 0 ? 'text-gray-200' : 'text-gray-700'
                          }`}>
                          {isEmpty || val === 0 ? '—' : fmtN(val)}
                        </td>
                      );
                    })}
                    <td className="border border-gray-200 min-w-[80px] h-10" />
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr>
                <td className="border border-[#2d5a9e] px-3 py-2 text-left font-bold text-white bg-[#1e3a5f] text-[10px]">TOTAL</td>
                {COLS.map(c => {
                  const tot = c.key === '__totalDed__'
                    ? data.months.reduce((s, { data: d }) => s + (d ? calcDed(d) : 0), 0)
                    : data.months.reduce((s, { data: d }) => s + (d ? (Number((d as any)[c.key]) || 0) : 0), 0);
                  return (
                    <td key={c.key}
                      className={`border border-[#2d5a9e] px-2 py-2 text-right font-bold text-[10px] ${
                        c.color === 'gross' ? 'bg-[#1e4d2b] text-green-100' :
                        c.color === 'net'   ? 'bg-[#14532d] text-emerald-100' :
                        c.color === 'ded'   ? 'bg-[#7f1d1d] text-red-100' :
                                              'bg-[#1e3a5f] text-white'
                      }`}>
                      {tot === 0 ? '0' : fmtN(tot)}
                    </td>
                  );
                })}
                <td className="border border-[#4b5563] bg-[#374151]" />
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────
export function EmployeeWiseRegisterTab({ monthlyEmployees, college, year }: Props) {
  const [search,      setSearch]      = useState('');
  const [selectedEmp, setSelectedEmp] = useState<EmpYearData | null>(null);

  const empList = useMemo(() => buildEmpYearData(monthlyEmployees), [monthlyEmployees]);
  const filtered = useMemo(
    () => empList.filter(e =>
      e.emp.name.toLowerCase().includes(search.toLowerCase()) ||
      (e.emp.designation ?? '').toLowerCase().includes(search.toLowerCase())),
    [empList, search],
  );

  if (empList.length === 0)
    return (
      <div className="bg-amber-50 border border-amber-200 rounded-xl p-10 text-center text-amber-700 text-sm">
        No saved payroll found for FY {year}–{String(year + 1).slice(2)}.
        <br /><span className="text-xs text-amber-500 mt-1 block">Save payroll from the dashboard first.</span>
      </div>
    );

  if (selectedEmp)
    return <EmpDetailView data={selectedEmp} college={college} year={year} onBack={() => setSelectedEmp(null)} />;

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm px-6 py-4 flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-sm font-semibold text-gray-900">Employee-wise Register</h2>
          <p className="text-xs text-gray-400 mt-0.5">
            Click any employee to view month-by-month register · FY {year}–{String(year + 1).slice(2)}
          </p>
        </div>
        <span className="text-xs text-gray-400">{filtered.length} employees</span>
      </div>
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
        <input value={search} onChange={e => setSearch(e.target.value)}
          placeholder="Search by name or designation…"
          className="w-full pl-9 pr-4 py-2.5 text-sm border border-gray-200 rounded-xl outline-none focus:border-indigo-400 bg-white" />
      </div>
      <div className="space-y-2">
        {filtered.map(d => <EmpListCard key={d.emp.id} data={d} onClick={() => setSelectedEmp(d)} />)}
        {filtered.length === 0 && (
          <div className="text-center py-10 text-sm text-gray-400">No employees match "{search}"</div>
        )}
      </div>
    </div>
  );
}
// src/app/components/SalaryRegisterAllTab.tsx
// "Salary Register" tab — all employees × annual totals
// Reads from the monthlyEmployees map already loaded in YearlyReport.tsx
// Print target: A3 landscape — clear, readable font sizes

import { useMemo, useRef } from 'react';
import { Printer, Users } from 'lucide-react';
import { Employee, College } from '../types/payroll';

interface Props {
  monthlyEmployees: Record<number, Employee[]>;
  college: College;
  year: number;
}

const FY_MONTHS = [4, 5, 6, 7, 8, 9, 10, 11, 12, 1, 2, 3];

const MONTH_NAMES = [
  'January','February','March','April','May','June',
  'July','August','September','October','November','December',
];

const fmtN = (n: number) =>
  n === 0 ? '' : Math.round(n).toLocaleString('en-IN');

function annualSum(
  empId: string,
  field: keyof Employee | 'lic' | 'smesAdvance' | 'recovery' | 'jrCollegeCredit',
  monthlyEmployees: Record<number, Employee[]>,
): number {
  return FY_MONTHS.reduce((sum, m) => {
    const emp = (monthlyEmployees[m] ?? []).find(e => e.id === empId);
    if (!emp) return sum;
    return sum + (Number((emp as any)[field]) || 0);
  }, 0);
}

function collectEmployees(monthlyEmployees: Record<number, Employee[]>): Employee[] {
  const byId = new Map<string, Employee>();
  FY_MONTHS.forEach(m => {
    (monthlyEmployees[m] ?? []).forEach(e => {
      if (!byId.has(e.id)) byId.set(e.id, e);
      else {
        const existing = byId.get(e.id)!;
        if (e.name)        existing.name        = e.name;
        if (e.designation) existing.designation = e.designation;
      }
    });
  });
  return Array.from(byId.values()).sort(
    (a, b) => (a.sno || 0) - (b.sno || 0) || a.name.localeCompare(b.name),
  );
}

interface AnnualRow {
  emp: Employee;
  basic: number; spay: number; daArr: number; da: number;
  hra: number; hraArr: number; cla: number; ta: number;
  nps14b: number; nps14da: number; gross: number;
  gpf: number; nps14: number; nps14daArr: number;
  nps10: number; nps10daArr: number;
  it: number; pt: number; lic: number;
  other: number; jrcr: number; totalDed: number; net: number;
}

function buildAnnualRow(emp: Employee, me: Record<number, Employee[]>): AnnualRow {
  const s = (f: keyof Employee | 'lic' | 'smesAdvance' | 'recovery' | 'jrCollegeCredit') =>
    annualSum(emp.id, f, me);

  const lic      = s('lic');
  const smes     = s('smesAdvance');
  const recovery = s('recovery');
  const jrcr     = s('jrCollegeCredit');
  const govtDed  = s('totalGovtDeduction');
  const other    = s('otherDeduction');
  const totalDed = govtDed + other + lic + smes + recovery + jrcr;

  return {
    emp,
    basic:      s('basicPay'),
    spay:       s('gradePay'),
    daArr:      s('daArrears'),
    da:         s('da'),
    hra:        s('hra'),
    hraArr:     s('hraArrears'),
    cla:        s('cla'),
    ta:         s('ta'),
    nps14b:     s('nps14Basic'),
    nps14da:    s('nps14DaArrears'),
    gross:      s('grossTotal'),
    gpf:        s('gpfSubscription'),
    nps14:      s('nps14'),
    nps14daArr: s('nps14DArrears'),
    nps10:      s('nps10'),
    nps10daArr: s('nps10DArrears'),
    it:         s('incomeTax'),
    pt:         s('professionalTax'),
    lic, other, jrcr, totalDed,
    net:        s('netSalary'),
  };
}

const COLS: { label: string; key: keyof AnnualRow; color?: string }[] = [
  { key: 'basic',      label: 'Basic Pay' },
  { key: 'spay',       label: 'S.PAY' },
  { key: 'daArr',      label: 'DA ARRS.' },
  { key: 'da',         label: 'DA' },
  { key: 'hra',        label: 'H.R.A.' },
  { key: 'hraArr',     label: 'HRA ARRS.' },
  { key: 'cla',        label: 'C.L.A.' },
  { key: 'ta',         label: 'T.A.' },
  { key: 'nps14b',     label: 'NPS 14%' },
  { key: 'nps14da',    label: 'NPS 14% on DA' },
  { key: 'gross',      label: 'Gross Total',      color: 'gross' },
  { key: 'gpf',        label: 'GPF' },
  { key: 'nps14',      label: 'NPS 14%' },
  { key: 'nps14daArr', label: 'NPS 14% DA' },
  { key: 'nps10',      label: 'NPS 10%' },
  { key: 'nps10daArr', label: 'NPS 10% DA' },
  { key: 'it',         label: 'Income Tax' },
  { key: 'pt',         label: 'Prof. Tax' },
  { key: 'lic',        label: 'LIC' },
  { key: 'other',      label: 'Other Ded.' },
  { key: 'jrcr',       label: 'Jr. Cr. Soc. & Adv' },
  { key: 'totalDed',   label: 'Total Deduction',  color: 'ded' },
  { key: 'net',        label: 'Net Salary',        color: 'net' },
];

function buildPrintHtml(rows: AnnualRow[], college: College, year: number): string {
  const fyLabel  = `${year}–${String(year + 1).slice(2)}`;
  const society  = (college as any).society ?? 'Seva Mandal Education Society';
  const startMon = MONTH_NAMES[2]; // April → index 3, but FY starts April
  const endMon   = MONTH_NAMES[1]; // March → last month of FY

  const headerCols = COLS.map(c => `<th>${c.label}</th>`).join('');

  const bodyRows = rows.map((r, i) =>
    `<tr>
      <td style="text-align:left;">${i + 1}</td>
      <td style="text-align:left;font-weight:600;">${r.emp.name}</td>
      ${COLS.map(c => {
        const val = Number(r[c.key as keyof AnnualRow]) || 0;
        let style = '';
        if (c.color === 'gross') style = 'color:#1a3a7a;font-weight:600;';
        if (c.color === 'ded')   style = 'color:#c0392b;';
        if (c.color === 'net')   style = 'color:#1a7a3a;font-weight:700;';
        return `<td style="${style}">${fmtN(val)}</td>`;
      }).join('')}
    </tr>`,
  ).join('');

  const totRow = COLS.map(c => {
    const tot = rows.reduce((s, r) => s + (Number(r[c.key as keyof AnnualRow]) || 0), 0);
    let style = '';
    if (c.color === 'gross') style = 'color:#93c5fd;';
    if (c.color === 'net')   style = 'color:#86efac;font-weight:700;';
    if (c.color === 'ded')   style = 'color:#fca5a5;';
    return `<td style="${style}">${fmtN(tot)}</td>`;
  }).join('');

  return `<!DOCTYPE html><html><head>
<title>Salary Register FY ${fyLabel}</title>
<style>
@page { size: A3 landscape; margin: 12mm; }
* { box-sizing: border-box; margin: 0; padding: 0; font-family: Arial, sans-serif; }
body { font-size: 11px; }
.inst { text-align: center; font-size: 17px; font-weight: bold; text-transform: uppercase; }
.addr { text-align: center; font-size: 14px; margin-top: 3px; }
.title-bar {
  text-align: center; font-size: 13px; font-weight: bold;
  border-top: 2px solid #000; border-bottom: 2px solid #000;
  padding: 5px 0; margin: 8px 0;
}
table { width: 100%; border-collapse: collapse; font-size: 10px; }
th {
  background: #1e3a5f; color: #fff;
  padding: 6px 4px; border: 0.75px solid #2d5a9e;
  text-align: center; font-weight: 600;
  line-height: 1.4; white-space: normal;
}
td { padding: 4px 5px; border: 0.75px solid #ccc; text-align: right; font-size: 10px; }
tr:nth-child(even) td { background: #f5f8ff; }
tfoot td {
  background: #1e3a5f; color: #fff;
  font-weight: 700; border: 0.75px solid #2d5a9e; font-size: 11px;
}
.sig { display: flex; justify-content: center; margin-top: 28px; font-size: 13px; }
.sig-inner { text-align: center; }
.sig-line { border-top: 1.5px solid #333; width: 160px; margin: 0 auto 5px; }
</style>
</head><body>
<div class="inst">${society}</div>
<div class="addr">${college.name}</div>
<div class="title-bar">
  Salary Register From ${startMon} ${year} to ${endMon} ${year + 1}
</div>
<table>
  <thead>
    <tr>
      <th style="text-align:left;min-width:22px;">Sr.</th>
      <th style="text-align:left;min-width:120px;">Name of Employee</th>
      ${headerCols}
    </tr>
  </thead>
  <tbody>${bodyRows}</tbody>
  <tfoot>
    <tr>
      <td colspan="2" style="text-align:left;font-weight:700;">TOTAL</td>
      ${totRow}
    </tr>
  </tfoot>
</table>
<div class="sig">
  <div class="sig-inner">
    <div class="sig-line"></div>
    <strong>Principal</strong>
    <div style="font-size:11px;color:#555;">${college.name}</div>
  </div>
</div>
</body></html>`;
}

export function SalaryRegisterAllTab({ monthlyEmployees, college, year }: Props) {
  const printRef = useRef<HTMLDivElement>(null);

  const rows = useMemo(() => {
    const emps = collectEmployees(monthlyEmployees);
    return emps.map(emp => buildAnnualRow(emp, monthlyEmployees));
  }, [monthlyEmployees]);

  const totals = useMemo(() =>
    COLS.reduce((acc, c) => {
      acc[c.key] = rows.reduce((s, r) => s + (Number(r[c.key as keyof AnnualRow]) || 0), 0);
      return acc;
    }, {} as Record<string, number>),
  [rows]);

  const handlePrint = () => {
    const html = buildPrintHtml(rows, college, year);
    const w = window.open('', '_blank');
    if (!w) return;
    w.document.write(html);
    w.document.close();
    w.focus();
    setTimeout(() => { w.print(); w.close(); }, 500);
  };

  if (rows.length === 0) {
    return (
      <div className="bg-amber-50 border border-amber-200 rounded-xl p-10 text-center text-amber-700 text-sm">
        No saved payroll found for FY {year}–{String(year + 1).slice(2)}.
        <br />
        <span className="text-xs text-amber-500 mt-1 block">
          Save payroll from the dashboard first.
        </span>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header card */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm px-6 py-4 flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-sm font-semibold text-gray-900">
            Salary Register — FY {year}–{String(year + 1).slice(2)}
          </h2>
          <p className="text-xs text-gray-400 mt-0.5">
            {rows.length} employees · annual totals · all months combined
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 text-xs text-gray-500">
            <Users className="w-3.5 h-3.5" />
            {rows.length} employees
          </div>
          <button
            onClick={handlePrint}
            className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium px-4 py-2 rounded-lg transition-colors"
          >
            <Printer className="w-3.5 h-3.5" />
            Print A3
          </button>
        </div>
      </div>

      {/* Summary strip */}
      <div className="grid grid-cols-3 gap-3">
        {[
          { label: 'Total Gross',      val: totals['gross'],    cls: 'text-indigo-700' },
          { label: 'Total Deductions', val: totals['totalDed'], cls: 'text-rose-600'   },
          { label: 'Total Net Salary', val: totals['net'],      cls: 'text-emerald-600'},
        ].map(({ label, val, cls }) => (
          <div key={label} className="bg-white rounded-xl border border-gray-100 shadow-sm p-4">
            <p className="text-xs text-gray-400">{label}</p>
            <p className={`text-lg font-bold mt-1 ${cls}`}>
              ₹{Math.round(val).toLocaleString('en-IN')}
            </p>
          </div>
        ))}
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        <div ref={printRef} className="overflow-x-auto">
          <table className="w-full border-collapse text-[10px] min-w-max">
            <thead>
              <tr>
                <th
                  colSpan={2}
                  className="bg-[#1e3a5f] text-white px-2 py-2 text-left text-[9px] font-semibold border border-[#2d5a9e] whitespace-nowrap"
                >
                  Employee
                </th>
                <th
                  colSpan={10}
                  className="bg-[#1e4d2b] text-white px-2 py-1.5 text-center text-[9px] font-semibold border border-[#2d7a45]"
                >
                  Earnings
                </th>
                <th
                  colSpan={13}
                  className="bg-[#5a1e1e] text-white px-2 py-1.5 text-center text-[9px] font-semibold border border-[#9e2d2d]"
                >
                  Deductions
                </th>
              </tr>
              <tr>
                <th className="bg-[#1e3a5f] text-white px-2 py-1.5 text-center border border-[#2d5a9e] text-[9px]">Sr.</th>
                <th className="bg-[#1e3a5f] text-white px-2 py-1.5 text-left border border-[#2d5a9e] text-[9px] min-w-[130px]">Name of Employee</th>
                {COLS.map(c => (
                  <th
                    key={String(c.key)}
                    className={`px-2 py-1.5 text-center border text-[9px] font-semibold leading-tight whitespace-normal ${
                      c.color === 'gross' ? 'bg-[#1e4d2b] text-white border-[#2d7a45]' :
                      c.color === 'net'   ? 'bg-[#1a5c3a] text-white border-[#2d8a55]' :
                      c.color === 'ded'   ? 'bg-[#5a1e1e] text-white border-[#9e2d2d]' :
                                            'bg-[#1e3a5f] text-white border-[#2d5a9e]'
                    }`}
                    style={{ minWidth: 52 }}
                  >
                    {c.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={r.emp.id} className={i % 2 === 1 ? 'bg-slate-50' : 'bg-white'}>
                  <td className="border border-gray-200 px-2 py-1.5 text-center text-gray-500">{i + 1}</td>
                  <td className="border border-gray-200 px-2 py-1.5 text-left font-semibold text-gray-800 whitespace-nowrap">
                    {r.emp.name}
                    <span className="block text-[8px] font-normal text-gray-400">{r.emp.designation}</span>
                  </td>
                  {COLS.map(c => {
                    const val = Number(r[c.key as keyof AnnualRow]) || 0;
                    return (
                      <td
                        key={String(c.key)}
                        className={`border border-gray-200 px-2 py-1.5 text-right ${
                          c.color === 'gross' ? 'text-indigo-800 font-semibold bg-indigo-50' :
                          c.color === 'net'   ? 'text-emerald-700 font-bold bg-emerald-50' :
                          c.color === 'ded'   ? 'text-rose-700 bg-rose-50' :
                                                'text-gray-700'
                        }`}
                      >
                        {val === 0 ? <span className="text-gray-300">—</span> : fmtN(val)}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td
                  colSpan={2}
                  className="border border-[#2d5a9e] px-2 py-2 text-left font-bold text-white bg-[#1e3a5f] text-[10px]"
                >
                  TOTAL
                </td>
                {COLS.map(c => {
                  const tot = totals[c.key] || 0;
                  return (
                    <td
                      key={String(c.key)}
                      className={`border border-[#2d5a9e] px-2 py-2 text-right font-bold text-[10px] ${
                        c.color === 'gross' ? 'bg-indigo-800 text-indigo-100' :
                        c.color === 'net'   ? 'bg-emerald-800 text-emerald-100' :
                        c.color === 'ded'   ? 'bg-rose-800 text-rose-100' :
                                              'bg-[#1e3a5f] text-white'
                      }`}
                    >
                      {tot === 0 ? '0' : fmtN(tot)}
                    </td>
                  );
                })}
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  );
}
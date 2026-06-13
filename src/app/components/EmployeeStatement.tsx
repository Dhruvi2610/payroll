// src/app/components/EmployeeStatement.tsx
// Summary statement modal — shows per-employee Basic / Gross / Net with totals.
// Bank A/C No. is intentionally NOT shown here (lives in the YearlyReport salary statement).

import { Printer, X } from 'lucide-react';
import { Employee, College } from '../types/payroll';
import { Button } from './ui/button';

const MONTH_NAMES = [
  'January','February','March','April','May','June',
  'July','August','September','October','November','December',
];

const fmt = (n: number) =>
  '₹' + Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 0 });

interface Props {
  employees: Employee[];
  college: College;
  month: number;   // 0-indexed
  year: number;
  onClose: () => void;
}

export function EmployeeStatement({ employees, college, month, year, onClose }: Props) {
  const monthName = MONTH_NAMES[month] ?? '';

  const totalBasic = employees.reduce((s, e) => s + (e.basicPay  || 0), 0);
  const totalGross = employees.reduce((s, e) => s + (e.grossTotal || 0), 0);
  const totalNet   = employees.reduce((s, e) => s + (e.netSalary  || 0), 0);

  const handlePrint = () => {
    const el = document.getElementById('employee-statement-printable');
    if (!el) return;
    const w = window.open('', '_blank');
    if (!w) return;
    w.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8"/>
        <title>Employee Statement — ${monthName} ${year}</title>
        <style>
          @page { size: A4 portrait; margin: 14mm; }
          * { box-sizing: border-box; margin: 0; padding: 0; font-family: Arial, sans-serif; }
          body { font-size: 11px; color: #111; }
          h1 { font-size: 15px; font-weight: bold; text-align: center; text-transform: uppercase; letter-spacing: 0.5px; }
          h2 { font-size: 11px; text-align: center; color: #444; margin-top: 3px; }
          h3 { font-size: 12px; font-weight: bold; text-align: center; margin-top: 4px;
               border-top: 1.5px solid #000; border-bottom: 1.5px solid #000; padding: 3px 0; }
          table { width: 100%; border-collapse: collapse; margin-top: 10px; font-size: 10px; }
          th { background: #1a56db; color: #fff; padding: 5px 6px; text-align: left;
               border: 0.5px solid #1a56db; font-weight: 600; }
          th.right { text-align: right; }
          td { padding: 4px 6px; border: 0.5px solid #ccc; }
          td.right { text-align: right; }
          tr:nth-child(even) td { background: #f5f8ff; }
          tfoot td { background: #e8edf8; font-weight: 700; border: 0.5px solid #999; }
          .footer { font-size: 9px; color: #666; margin-top: 12px; border-top: 1px solid #ccc; padding-top: 6px; text-align: center; }
        </style>
      </head>
      <body>
        ${el.innerHTML}
        <div class="footer">
          This is a computer-generated statement from ${college.name}. Does not require a signature.
        </div>
        <script>window.onload = function(){ setTimeout(function(){ window.print(); }, 300); };<\/script>
      </body>
      </html>
    `);
    w.document.close();
  };

  return (
    <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-6">
      <div className="bg-white w-full max-w-4xl rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">

        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 shrink-0">
          <div>
            <h2 className="text-lg font-bold text-gray-900">Employee Statement</h2>
            <p className="text-sm text-gray-500 mt-0.5">
              {college.name} &mdash; {monthName} {year}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={handlePrint} className="border-gray-300">
              <Printer className="w-4 h-4 mr-1.5" />Print
            </Button>
            <Button variant="ghost" size="sm" onClick={onClose}>
              <X className="w-5 h-5" />
            </Button>
          </div>
        </div>

        {/* Table (scrollable) */}
        <div className="p-6 overflow-auto flex-1">

          {/* This div is what gets sent to the print window */}
          <div id="employee-statement-printable">

            {/* Print-only header (hidden on screen via inline style; visible when printed) */}
            <div style={{ display: 'none' }} className="print-header">
              <h1>{college.name}</h1>
              <h2>College Code: {college.code}</h2>
              <h3>Employee Salary Statement — {monthName} {year}</h3>
            </div>

            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="bg-indigo-600 text-white">
                  <th className="border border-indigo-700 px-3 py-2.5 text-left font-semibold w-12">S.No</th>
                  <th className="border border-indigo-700 px-3 py-2.5 text-left font-semibold">Employee Name</th>
                  <th className="border border-indigo-700 px-3 py-2.5 text-left font-semibold">Designation</th>
                  <th className="border border-indigo-700 px-3 py-2.5 text-right font-semibold">Basic Pay</th>
                  <th className="border border-indigo-700 px-3 py-2.5 text-right font-semibold">Gross Total</th>
                  <th className="border border-indigo-700 px-3 py-2.5 text-right font-semibold">Net Salary</th>
                </tr>
              </thead>

              <tbody>
                {employees.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="text-center py-10 text-gray-400 border">
                      No employees found.
                    </td>
                  </tr>
                ) : employees.map((emp, idx) => (
                  <tr
                    key={emp.id}
                    className={idx % 2 === 0 ? 'bg-white hover:bg-indigo-50' : 'bg-slate-50 hover:bg-indigo-50'}
                  >
                    <td className="border border-gray-200 px-3 py-2 text-gray-500">{idx + 1}</td>
                    <td className="border border-gray-200 px-3 py-2 font-medium text-gray-900">{emp.name}</td>
                    <td className="border border-gray-200 px-3 py-2 text-gray-600">{emp.designation}</td>
                    <td className="border border-gray-200 px-3 py-2 text-right text-gray-800">
                      {fmt(emp.basicPay)}
                    </td>
                    <td className="border border-gray-200 px-3 py-2 text-right text-gray-800">
                      {fmt(emp.grossTotal)}
                    </td>
                    <td className="border border-gray-200 px-3 py-2 text-right font-semibold text-emerald-700">
                      {fmt(emp.netSalary)}
                    </td>
                  </tr>
                ))}
              </tbody>

              {employees.length > 0 && (
                <tfoot>
                  <tr className="bg-gray-100 font-bold text-sm border-t-2 border-gray-300">
                    <td className="border border-gray-300 px-3 py-2.5 text-gray-700" colSpan={3}>
                      TOTAL ({employees.length} employee{employees.length !== 1 ? 's' : ''})
                    </td>
                    <td className="border border-gray-300 px-3 py-2.5 text-right text-gray-900">
                      {fmt(totalBasic)}
                    </td>
                    <td className="border border-gray-300 px-3 py-2.5 text-right text-gray-900">
                      {fmt(totalGross)}
                    </td>
                    <td className="border border-gray-300 px-3 py-2.5 text-right text-emerald-700">
                      {fmt(totalNet)}
                    </td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
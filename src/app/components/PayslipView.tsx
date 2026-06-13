// src/app/components/PayslipView.tsx
// FIXES APPLIED:
// 1. societyCredit REMOVED from totalExtra / totalDeductions (always 0, no edit column)
// 2. societyCredit row REMOVED from on-screen Extra Deductions list
// 3. buildPrintHTML: societyCredit removed from totalDeductions and Extra rows
// 4. jrCollegeCredit included correctly in both on-screen and print

import { X, Printer, Download } from 'lucide-react';
import { Employee, College } from '../types/payroll';
import { Button } from './ui/button';
import { toast } from 'sonner';

interface PayslipViewProps {
  employee: Employee;
  college: College;
  month: number;
  year: number;
  onClose: () => void;
  onPrint: () => void;
  percents?: { da: number; hra: number; nps14: number; nps10: number };
}

const MONTHS = [
  'January','February','March','April','May','June',
  'July','August','September','October','November','December',
];

const fmt = (n: number) =>
  '₹' + Number(n || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const xtra = (emp: Employee, field: string): number =>
  Number((emp as any)[field] ?? 0);

// ── Build a fully self-contained HTML payslip ─────────────────
function buildPrintHTML(
  employee: Employee,
  college: College,
  month: number,
  year: number,
  percents: { da: number; hra: number; nps14: number; nps10: number },
): string {
  const monthName       = MONTHS[month] ?? '';
  const lic             = xtra(employee, 'lic');
  const smesAdvance     = xtra(employee, 'smesAdvance');
  const recovery        = xtra(employee, 'recovery');
  const jrCollegeCredit = xtra(employee, 'jrCollegeCredit');
  // FIX: societyCredit excluded — has no edit column, always 0, not deducted from net
  const totalExtra      = lic + smesAdvance + recovery + jrCollegeCredit;
  const totalDeductions = employee.totalGovtDeduction + employee.otherDeduction + totalExtra;

  const row = (label: string, value: string, extra = '') =>
    `<div style="display:flex;justify-content:space-between;padding:3px 0;border-bottom:1px solid #f0f0f0;font-size:11.5px;${extra}">
       <span style="color:#555">${label}</span>
       <span style="font-weight:600">${value}</span>
     </div>`;

  const empRow = (label: string, value: string) =>
    `<div style="display:flex;gap:6px;font-size:11px;padding:2px 0;">
       <span style="color:#666;min-width:130px;flex-shrink:0">${label}</span>
       <span style="font-weight:600">${value || '—'}</span>
     </div>`;

  const extraRow = (label: string, value: string) =>
    `<div style="display:flex;justify-content:space-between;padding:3px 5px;border-bottom:1px solid #ffd6db;font-size:11.5px;background:#fff1f2;">
       <span style="color:#9f1239">${label}</span>
       <span style="font-weight:600;color:#881337">${value}</span>
     </div>`;

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8"/>
  <title>Payslip — ${employee.name} — ${monthName} ${year}</title>
  <style>
    * { margin:0; padding:0; box-sizing:border-box; }
    body { font-family: Arial, sans-serif; font-size: 12px; color: #111;
           background: #fff; padding: 20px; }
    .wrap { max-width: 800px; margin: 0 auto; }
    @media print {
      body { padding: 0; }
      @page { size: A4 portrait; margin: 12mm; }
    }
  </style>
</head>
<body>
<div class="wrap">

  <!-- Header -->
  <div style="text-align:center;border-bottom:2px solid #111;padding-bottom:10px;margin-bottom:14px;">
    <div style="font-size:16px;font-weight:bold;text-transform:uppercase;letter-spacing:0.5px">${college.name}</div>
    <div style="font-size:12px;margin-top:4px;color:#444">College Code: ${college.code}</div>
    <div style="font-size:13px;font-weight:600;margin-top:4px">Salary Payslip — ${monthName} ${year}</div>
  </div>

  <!-- Employee details grid -->
  <div style="display:grid;grid-template-columns:1fr 1fr;gap:3px 24px;
              border:1px solid #ddd;padding:10px 14px;border-radius:4px;
              background:#f9f9f9;margin-bottom:14px;">
    ${empRow('Name',                employee.name)}
    ${empRow('Designation',         employee.designation)}
    ${empRow('Pay Scale',           employee.payScale)}
    ${empRow('Date of Appointment', employee.dateOfAppointment)}
    ${empRow('Date of Increment',   employee.dateOfIncrement)}
    ${empRow('Date of Birth',       (employee as any).dateOfBirth || '')}
    ${empRow('Date of Retirement',  (employee as any).dateOfRetirement || '')}
    ${empRow('Email',               employee.email)}
    ${(employee as any).bankAccountNo ? empRow('Bank A/C No.', (employee as any).bankAccountNo) : ''}
  </div>

  <!-- Earnings + Deductions two-column -->
  <div style="display:grid;grid-template-columns:1fr 1fr;gap:20px;margin-bottom:14px;">

    <!-- Earnings -->
    <div>
      <div style="font-weight:bold;font-size:10.5px;text-transform:uppercase;letter-spacing:0.5px;
                  color:#166534;border-bottom:1px solid #166534;padding-bottom:4px;margin-bottom:6px;">
        Earnings / Allowances
      </div>
      ${row('Basic Pay',                                    fmt(employee.basicPay))}
      ${row('Grade Pay / D.Pay',                           fmt(employee.gradePay))}
      ${row('DA Arrears',                                  fmt(employee.daArrears))}
      ${row(`D.A (${percents.da}%)`,                       fmt(employee.da))}
      ${row(`H.R.A (${percents.hra}%)`,                    fmt(employee.hra))}
      ${row('HRA Arrears',                                 fmt(employee.hraArrears))}
      ${row('C.L.A',                                       fmt(employee.cla))}
      ${row('T.A',                                         fmt(employee.ta))}
      ${row('Other Allowances',                            fmt(employee.otherAllowances))}
      ${row(`NPS ${percents.nps14}% (Basic+DA)`,           fmt(employee.nps14Basic))}
      ${row(`NPS ${percents.nps14}% (DA Arrears)`,         fmt(employee.nps14DaArrears))}
      <div style="display:flex;justify-content:space-between;padding:6px 0 2px;
                  border-top:1px solid #86efac;margin-top:3px;
                  font-weight:700;color:#166534;font-size:12px;">
        <span>Gross Total</span><span>${fmt(employee.grossTotal)}</span>
      </div>
    </div>

    <!-- Deductions -->
    <div>
      <div style="font-weight:bold;font-size:10.5px;text-transform:uppercase;letter-spacing:0.5px;
                  color:#991b1b;border-bottom:1px solid #991b1b;padding-bottom:4px;margin-bottom:6px;">
        Deductions
      </div>
      ${row('GPF/DCPS A/c No',                             String((employee as any).gpfAccountNo ?? '—'))}
      ${row('GPF Subscription',                            fmt(employee.gpfSubscription))}
      ${row(`NPS ${percents.nps14}%`,                      fmt(employee.nps14))}
      ${row(`NPS ${percents.nps14}% DA Arrears`,           fmt(employee.nps14DArrears))}
      ${row(`NPS ${percents.nps10}%`,                      fmt(employee.nps10))}
      ${row(`NPS ${percents.nps10}% DA Arrears`,           fmt(employee.nps10DArrears))}
      ${row('Total GPF/DCPS',                              fmt(employee.totalGpfDcps))}
      ${row('Income Tax',                                  fmt(employee.incomeTax))}
      ${row('Professional Tax',                            fmt(employee.professionalTax))}
      <div style="display:flex;justify-content:space-between;padding:5px 0;
                  border-top:1px solid #fca5a5;margin-top:3px;margin-bottom:6px;
                  font-weight:700;color:#991b1b;font-size:12px;">
        <span>Total Govt. Deduction</span><span>${fmt(employee.totalGovtDeduction)}</span>
      </div>
      ${row('Other Deduction', fmt(employee.otherDeduction))}
      <div style="font-size:10px;font-weight:700;color:#9f1239;text-transform:uppercase;
                  letter-spacing:0.5px;margin:8px 0 4px;">Extra Deductions</div>
      ${extraRow('LIC',               fmt(lic))}
      ${extraRow('SMES Advance',      fmt(smesAdvance))}
      ${extraRow('Recovery',          fmt(recovery))}
      ${extraRow('JR College Credit', fmt(jrCollegeCredit))}
    </div>
  </div>

  <!-- Summary -->
  <div style="border:1px solid #ddd;border-radius:4px;overflow:hidden;margin-bottom:14px;">
    <div style="display:flex;justify-content:space-between;padding:8px 16px;
                background:#f0fdf4;color:#166534;font-weight:700;font-size:13px;">
      <span>Gross Earnings</span><span>${fmt(employee.grossTotal)}</span>
    </div>
    <div style="display:flex;justify-content:space-between;padding:8px 16px;
                background:#fef2f2;color:#991b1b;font-weight:700;font-size:13px;
                border-top:1px solid #fecaca;">
      <span>Total Deductions (Govt + Other + Extra)</span><span>${fmt(totalDeductions)}</span>
    </div>
    <div style="display:flex;justify-content:space-between;padding:10px 16px;
                background:#eff6ff;color:#1e3a8a;font-weight:800;font-size:15px;
                border-top:2px solid #bfdbfe;">
      <span>Net Salary</span><span>${fmt(employee.netSalary)}</span>
    </div>
  </div>

  <!-- Footer -->
  <div style="text-align:center;font-size:10px;color:#999;
              border-top:1px solid #e5e7eb;padding-top:10px;">
    This is a computer-generated payslip from ${college.name}. Does not require a signature.
  </div>

</div>
<script>
  window.onload = function() { setTimeout(function(){ window.print(); }, 300); };
<\/script>
</body>
</html>`;
}

export function PayslipView({
  employee,
  college,
  month,
  year,
  onClose,
  percents = { da: 58, hra: 30, nps14: 14, nps10: 10 },
}: PayslipViewProps) {

  const lic             = xtra(employee, 'lic');
  const smesAdvance     = xtra(employee, 'smesAdvance');
  const recovery        = xtra(employee, 'recovery');
  const jrCollegeCredit = xtra(employee, 'jrCollegeCredit');
  // FIX: societyCredit excluded — has no edit column, always 0, not deducted from net
  const totalExtra      = lic + smesAdvance + recovery + jrCollegeCredit;
  const totalDeductions = employee.totalGovtDeduction + employee.otherDeduction + totalExtra;

  const openPrintWindow = () => {
    const pw = window.open('', '_blank', 'width=900,height=750');
    if (!pw) { toast.error('Allow popups to print/download'); return; }
    pw.document.write(buildPrintHTML(employee, college, month, year, percents));
    pw.document.close();
  };

  const handlePrint    = () => openPrintWindow();
  const handleDownload = () => {
    openPrintWindow();
    toast.success('Print dialog opened — choose "Save as PDF" to download');
  };

  const monthName = MONTHS[month] ?? '';

  return (
    <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-4xl max-h-[92vh] overflow-auto border border-gray-200">

        {/* Toolbar */}
        <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-3 flex justify-between items-center z-10">
          <h2 className="text-base font-semibold text-gray-800">Payslip Preview</h2>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={handlePrint}
              className="border-gray-300">
              <Printer className="w-4 h-4 mr-1.5" />Print
            </Button>
            <Button variant="outline" size="sm" onClick={handleDownload}
              className="border-gray-300">
              <Download className="w-4 h-4 mr-1.5" />Download PDF
            </Button>
            <Button variant="outline" size="sm" onClick={onClose}
              className="border-gray-300">
              <X className="w-4 h-4" />
            </Button>
          </div>
        </div>

        {/* ── On-screen preview (Tailwind styled) ── */}
        <div className="p-8">

          {/* Header */}
          <div className="text-center border-b-2 border-gray-800 pb-4 mb-5">
            <h1 className="text-lg font-bold text-gray-900 uppercase tracking-wide">
              {college.name}
            </h1>
            <h2 className="text-sm text-gray-600 mt-1">College Code: {college.code}</h2>
            <p className="text-sm font-semibold text-gray-800 mt-1">
              Salary Payslip — {monthName} {year}
            </p>
          </div>

          {/* Employee details */}
          <div className="grid grid-cols-2 gap-x-8 gap-y-1.5 bg-gray-50 border border-gray-200 rounded-lg p-4 mb-5 text-sm">
            {([
              ['Name',                employee.name],
              ['Designation',         employee.designation],
              ['Pay Scale',           employee.payScale],
              ['Date of Appointment', employee.dateOfAppointment],
              ['Date of Increment',   employee.dateOfIncrement],
              ['Date of Birth',       (employee as any).dateOfBirth],
              ['Date of Retirement',  (employee as any).dateOfRetirement],
              ['Email',               employee.email],
              ...(((employee as any).bankAccountNo)
                ? [['Bank A/C No.', (employee as any).bankAccountNo]]
                : []),
            ] as [string, string][]).map(([lbl, val]) => (
              <div key={lbl} className="flex gap-2">
                <span className="text-gray-500 w-36 shrink-0 text-xs">{lbl}</span>
                <span className="font-semibold text-xs">{val || '—'}</span>
              </div>
            ))}
          </div>

          {/* Earnings + Deductions */}
          <div className="grid grid-cols-2 gap-6 mb-5">

            {/* Earnings */}
            <div>
              <div className="text-xs font-bold uppercase tracking-wide text-emerald-800 border-b border-emerald-300 pb-1 mb-2">
                Earnings / Allowances
              </div>
              {([
                ['Basic Pay',                         employee.basicPay],
                ['Grade Pay / D.Pay',                 employee.gradePay],
                ['DA Arrears',                        employee.daArrears],
                [`D.A (${percents.da}%)`,             employee.da],
                [`H.R.A (${percents.hra}%)`,          employee.hra],
                ['HRA Arrears',                       employee.hraArrears],
                ['C.L.A',                             employee.cla],
                ['T.A',                               employee.ta],
                ['Other Allowances',                  employee.otherAllowances],
                [`NPS ${percents.nps14}% (Basic+DA)`, employee.nps14Basic],
                [`NPS ${percents.nps14}% (DA Arr.)`,  employee.nps14DaArrears],
              ] as [string, number][]).map(([label, val]) => (
                <div key={label} className="flex justify-between py-1 border-b border-gray-100 text-xs">
                  <span className="text-gray-600">{label}</span>
                  <span className="font-medium">{fmt(val)}</span>
                </div>
              ))}
              <div className="flex justify-between py-2 mt-1 font-bold text-emerald-700 text-sm border-t border-emerald-200">
                <span>Gross Total</span>
                <span>{fmt(employee.grossTotal)}</span>
              </div>
            </div>

            {/* Deductions */}
            <div>
              <div className="text-xs font-bold uppercase tracking-wide text-red-800 border-b border-red-300 pb-1 mb-2">
                Deductions
              </div>
              {([
                ['GPF/DCPS A/c No',                   (employee as any).gpfAccountNo ?? '—'],
                ['GPF Subscription',                  employee.gpfSubscription],
                [`NPS ${percents.nps14}%`,            employee.nps14],
                [`NPS ${percents.nps14}% DA Arrears`, employee.nps14DArrears],
                [`NPS ${percents.nps10}%`,            employee.nps10],
                [`NPS ${percents.nps10}% DA Arrears`, employee.nps10DArrears],
                ['Total GPF/DCPS',                    employee.totalGpfDcps],
                ['Income Tax',                        employee.incomeTax],
                ['Professional Tax',                  employee.professionalTax],
              ] as [string, number | string][]).map(([label, val]) => (
                <div key={label} className="flex justify-between py-1 border-b border-gray-100 text-xs">
                  <span className="text-gray-600">{label}</span>
                  <span className="font-medium">{typeof val === 'number' ? fmt(val) : val}</span>
                </div>
              ))}

              <div className="flex justify-between py-1.5 font-bold text-red-700 text-sm border-t border-red-200 mt-1 mb-2">
                <span>Total Govt. Deduction</span>
                <span>{fmt(employee.totalGovtDeduction)}</span>
              </div>

              <div className="flex justify-between py-1 border-b border-gray-100 text-xs">
                <span className="text-gray-600">Other Deduction</span>
                <span className="font-medium">{fmt(employee.otherDeduction)}</span>
              </div>

              <div className="mt-2 mb-1 text-xs font-semibold text-rose-700 uppercase tracking-wide">
                Extra Deductions
              </div>
              {/* FIX: societyCredit row removed — always 0, not editable, not deducted from net */}
              {([
                ['LIC',               lic],
                ['SMES Advance',      smesAdvance],
                ['Recovery',          recovery],
                ['JR College Credit', jrCollegeCredit],
              ] as [string, number][]).map(([label, val]) => (
                <div
                  key={label}
                  className="flex justify-between py-1 border-b border-rose-100 text-xs bg-rose-50 px-1 rounded"
                >
                  <span className="text-rose-700">{label}</span>
                  <span className="font-medium text-rose-900">{fmt(val)}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Summary */}
          <div className="border border-gray-200 rounded-lg overflow-hidden mb-5">
            <div className="flex justify-between px-5 py-2.5 bg-emerald-50 text-emerald-800 font-bold text-sm">
              <span>Gross Earnings</span>
              <span>{fmt(employee.grossTotal)}</span>
            </div>
            <div className="flex justify-between px-5 py-2.5 bg-red-50 text-red-800 font-bold text-sm border-t border-red-100">
              <span>Total Deductions (Govt + Other + Extra)</span>
              <span>{fmt(totalDeductions)}</span>
            </div>
            <div className="flex justify-between px-5 py-3 bg-blue-50 text-blue-900 font-extrabold text-base border-t-2 border-blue-200">
              <span>Net Salary</span>
              <span>{fmt(employee.netSalary)}</span>
            </div>
          </div>

          {/* Footer */}
          <div className="text-center text-xs text-gray-400 border-t border-gray-200 pt-3">
            This is a computer-generated payslip and does not require a signature.
          </div>
        </div>
      </div>
    </div>
  );
}
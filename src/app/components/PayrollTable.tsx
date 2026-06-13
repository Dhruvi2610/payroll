// src/app/components/PayrollTable.tsx
// FIXES APPLIED (cumulative — all prior fixes kept):
// 1. jrCollegeCredit column in thead, tbody, tfoot
// 2. Extra Deductions group header colSpan = 4 (lic, smesAdvance, recovery, jrCollegeCredit)
// 3. jrCollegeCredit in numericFields
// 4. applyPct stale closure fixed with employeesRef
// 5. GPF/DCPS A/c No column REMOVED
// 6. Government Deductions colSpan = 8
// 7. societyCredit column REMOVED (no edit column, always 0, not deducted from net)
// 8. DA before DA Arrears, HRA before HRA Arrears (matches printed statement)
// 9. dateOfBirth + dateOfRetirement columns ADDED to Employee Details (both exist in DB)
// 10. All colSpans updated: Employee Details 7→9, empty row 37→39, tfoot TOTAL 8→10

import { useState, useRef, useEffect, useCallback } from 'react';
import {
  AlertCircle, Mail, Send, Eye, RotateCcw, Maximize2, X, Save,
} from 'lucide-react';
import { Employee, College } from '../types/payroll';
import { recalculateEmployee } from '../utils/calculations';
import { Button } from './ui/button';
import { sendPayslipEmail } from '../utils/email';
import { toast } from 'sonner';

// ── Date helpers ──────────────────────────────────────────────
const DATE_PICKER_FIELDS = new Set([
  'dateOfAppointment', 'dateOfIncrement', 'dateOfBirth', 'dateOfRetirement',
]);

function toInputDate(val: string): string {
  if (!val) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(val)) return val;
  const p = val.split('/');
  if (p.length === 3)
    return `${p[2]}-${p[1].padStart(2, '0')}-${p[0].padStart(2, '0')}`;
  return '';
}

function fromInputDate(val: string): string {
  if (!val) return '';
  const p = val.split('-');
  if (p.length === 3)
    return `${p[2].padStart(2, '0')}/${p[1].padStart(2, '0')}/${p[0]}`;
  return val;
}

// ── Styles ────────────────────────────────────────────────────
const headerStyles = {
  checkbox:   'bg-slate-100',
  employee:   'bg-blue-100 text-blue-900',
  salary:     'bg-green-100 text-green-900',
  allowances: 'bg-purple-100 text-purple-900',
  nps:        'bg-orange-100 text-orange-900',
  deductions: 'bg-red-100 text-red-900',
  extra:      'bg-rose-100 text-rose-900',
  contact:    'bg-cyan-100 text-cyan-900',
  actions:    'bg-slate-100',
};

// societyCredit intentionally excluded — no edit column, always 0
const numericFields = new Set([
  'sno', 'basicPay', 'gradePay', 'da', 'daArrears', 'hra', 'hraArrears',
  'cla', 'ta', 'otherAllowances', 'nps14Basic', 'nps14DaArrears', 'grossTotal',
  'gpfSubscription', 'nps14', 'nps14DArrears', 'nps10', 'nps10DArrears',
  'totalGpfDcps', 'incomeTax', 'professionalTax', 'totalGovtDeduction',
  'otherDeduction', 'lic', 'smesAdvance', 'recovery',
  'jrCollegeCredit', 'netSalary',
]);

const autoCalcFields = new Set([
  'da', 'hra',
  'nps14Basic', 'nps14DaArrears',
  'nps14', 'nps14DArrears', 'nps10', 'nps10DArrears',
  'grossTotal', 'totalGpfDcps', 'totalGovtDeduction', 'netSalary',
]);

const xtra = (emp: Employee, field: string): number =>
  Number((emp as any)[field] ?? 0);

export interface LivePercents {
  da: number;
  hra: number;
  nps14: number;
  nps10: number;
}

interface PayrollTableProps {
  employees: Employee[];
  college: College;
  month: number;
  year: number;
  onUpdateEmployee: (employee: Employee) => void;
  onShowPayslip: (employee: Employee) => void;
  selectedEmployeeIds: string[];
  onToggleSelectEmployee: (employeeId: string) => void;
  onSelectAll: () => void;
  onDeselectAll: () => void;
  percents: LivePercents;
  onPercentsChange: (p: LivePercents) => void;
  onSavePayroll?: () => Promise<void>;
  isSavingPayroll?: boolean;
}

export function PayrollTable({
  employees,
  college,
  month,
  year,
  onUpdateEmployee,
  onShowPayslip,
  selectedEmployeeIds,
  onToggleSelectEmployee,
  onSelectAll,
  onDeselectAll,
  percents,
  onPercentsChange,
  onSavePayroll,
  isSavingPayroll = false,
}: PayrollTableProps) {

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // FIX: use ref so applyPct never captures stale employees
  const employeesRef = useRef(employees);
  useEffect(() => { employeesRef.current = employees; }, [employees]);

  const applyPct = useCallback((p: LivePercents) => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      employeesRef.current.forEach((emp) => {
        const u = { ...emp };
        if (!u.isManualOverride?.da)  u.da  = Math.round(u.basicPay * p.da  / 100);
        if (!u.isManualOverride?.hra) u.hra = Math.round(u.basicPay * p.hra / 100);
        u.nps14Basic     = Math.round((u.basicPay + u.da) * p.nps14 / 100);
        u.nps14DaArrears = Math.round((u.daArrears || 0)  * p.nps14 / 100);
        if (!u.isManualOverride?.nps14)
          u.nps14 = Math.round((u.basicPay + u.da) * p.nps14 / 100);
        u.nps14DArrears = Math.round((u.daArrears || 0) * p.nps14 / 100);
        if (!u.isManualOverride?.nps10)
          u.nps10 = Math.round((u.basicPay + u.da) * p.nps10 / 100);
        u.nps10DArrears = Math.round((u.daArrears || 0) * p.nps10 / 100);
        onUpdateEmployee(recalculateEmployee(u, p));
      });
    }, 400);
  }, [onUpdateEmployee]);

  const handlePercentChange = (field: keyof LivePercents, value: number) => {
    const newPercents = { ...percents, [field]: value };
    onPercentsChange(newPercents);
    applyPct(newPercents);
  };

  const [editingCell, setEditingCell] = useState<{ employeeId: string; field: string } | null>(null);
  const [editValue,   setEditValue]   = useState('');
  const [isExpanded,  setIsExpanded]  = useState(false);
  const [isSavingModal, setIsSavingModal] = useState(false);
  const inputRef     = useRef<HTMLInputElement>(null);
  const dateInputRef = useRef<HTMLInputElement>(null);
  const [sendingEmail, setSendingEmail] = useState<string | null>(null);

  // Only auto-open the date picker for the 4 date fields.
  // dateOfBirth and dateOfRetirement use the native date input which opens fine on click.
  // Calling showPicker() on text inputs (name, email etc.) throws an error.
  const DATE_AUTO_OPEN = new Set(['dateOfAppointment', 'dateOfIncrement']);

  useEffect(() => {
    if (!editingCell) return;
    if (DATE_AUTO_OPEN.has(editingCell.field)) {
      // Small delay so the input is mounted before we try to open the picker
      const t = setTimeout(() => {
        dateInputRef.current?.focus();
        try { dateInputRef.current?.showPicker?.(); } catch { /* browser may block */ }
      }, 30);
      return () => clearTimeout(t);
    } else if (DATE_PICKER_FIELDS.has(editingCell.field)) {
      // dateOfBirth / dateOfRetirement — just focus, user clicks to open picker
      dateInputRef.current?.focus();
    } else {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [editingCell]);

  const startEdit = (employee: Employee, field: string, value: any) => {
    setEditingCell({ employeeId: employee.id, field });
    setEditValue(
      DATE_PICKER_FIELDS.has(field)
        ? toInputDate(String(value ?? ''))
        : String(value ?? ''),
    );
  };

  const saveEdit = (employee: Employee, field: string, overrideValue?: string) => {
    const raw     = overrideValue ?? editValue;
    const updated = { ...employee };

    if (DATE_PICKER_FIELDS.has(field)) {
      (updated as any)[field] = fromInputDate(raw);
    } else if (numericFields.has(field)) {
      const trimmed = raw.trim();
      const parsed  = trimmed === '' ? 0 : parseFloat(trimmed);
      (updated as any)[field] = isNaN(parsed) ? 0 : parsed;
      if (autoCalcFields.has(field)) {
        updated.isManualOverride = { ...updated.isManualOverride, [field]: true };
      }
    } else {
      (updated as any)[field] = raw;
    }

    onUpdateEmployee(recalculateEmployee(updated, percents));
    setEditingCell(null);
  };

  const resetToAuto = (employee: Employee, field: string) => {
    const updated = {
      ...employee,
      isManualOverride: { ...employee.isManualOverride, [field]: false },
    };
    onUpdateEmployee(recalculateEmployee(updated, percents));
    toast.success(`${field} reset to auto-calculate`);
  };

  const handleKeyDown = (
    e: React.KeyboardEvent,
    employee: Employee,
    field: string,
  ) => {
    if (e.key === 'Enter')  { e.preventDefault(); saveEdit(employee, field); }
    if (e.key === 'Escape') { setEditingCell(null); }
  };

  const handleSendEmail = async (emp: Employee) => {
    setSendingEmail(emp.id);
    try {
      const r = await sendPayslipEmail(emp, college, month, year);
      r.success ? toast.success(r.message) : toast.error(r.message);
    } catch {
      toast.error('Failed to send email');
    } finally {
      setSendingEmail(null);
    }
  };

  const handleSaveAndClose = async () => {
    if (editingCell) setEditingCell(null);
    if (onSavePayroll) {
      setIsSavingModal(true);
      try {
        await onSavePayroll();
        setIsExpanded(false);
      } catch {
        // onSavePayroll shows its own toast on error
      } finally {
        setIsSavingModal(false);
      }
    } else {
      setIsExpanded(false);
      toast.info('Changes are in memory. Use "Save Payroll" in the toolbar to persist.');
    }
  };

  const formatNum = (value: number): string =>
    Number.isInteger(value) ? value.toString() : value.toFixed(2);

  const cell = (employee: Employee, field: string, value: any) => {
    const isEditing  = editingCell?.employeeId === employee.id && editingCell?.field === field;
    const isAuto     = autoCalcFields.has(field);
    const isOverride = !!(employee.isManualOverride?.[field as keyof typeof employee.isManualOverride]);
    const isDate     = DATE_PICKER_FIELDS.has(field);

    if (isDate) {
      if (isEditing) {
        return (
          <input
            ref={dateInputRef}
            type="date"
            value={editValue}
            onChange={(e) => setEditValue(e.target.value)}
            onBlur={() => saveEdit(employee, field)}
            onKeyDown={(e) => handleKeyDown(e, employee, field)}
            className="w-full px-1 py-0.5 border-2 border-blue-500 outline-none bg-white text-xs"
          />
        );
      }
      return (
        <div
          onClick={() => startEdit(employee, field, value)}
          title="Click to pick date"
          className="px-2 py-1 text-xs cursor-pointer hover:bg-blue-50 flex items-center gap-1 min-w-[90px]"
        >
          <span>{String(value ?? '') || <span className="text-gray-400">DD/MM/YYYY</span>}</span>
          <svg className="w-3 h-3 text-gray-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
              d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
          </svg>
        </div>
      );
    }

    if (isEditing) {
      return (
        <input
          ref={inputRef}
          type={numericFields.has(field) ? 'number' : 'text'}
          value={editValue}
          onChange={(e) => setEditValue(e.target.value)}
          onBlur={() => saveEdit(employee, field)}
          onKeyDown={(e) => handleKeyDown(e, employee, field)}
          className="w-full min-w-[70px] px-1 py-0.5 border-2 border-blue-500 outline-none bg-white text-xs"
          step="0.01"
        />
      );
    }

    const display = typeof value === 'number' ? formatNum(value) : (value ?? '');

    if (isAuto && !isOverride) {
      return (
        <div
          onClick={() => startEdit(employee, field, value)}
          title="Auto-calculated — click to override manually"
          className="px-2 py-1 text-xs cursor-pointer bg-gray-50 text-gray-500 hover:bg-blue-50 hover:text-gray-800 min-w-[60px] transition-colors"
        >
          {display}
        </div>
      );
    }

    if (isAuto && isOverride) {
      return (
        <div className="flex items-center gap-0.5 min-w-[60px] bg-orange-50 border-l-2 border-orange-400">
          <div
            onClick={() => startEdit(employee, field, value)}
            title="Manually overridden — click to edit, × to reset to auto"
            className="px-2 py-1 text-xs cursor-pointer hover:bg-orange-100 flex-1 transition-colors"
          >
            {display}
            <AlertCircle className="inline w-2.5 h-2.5 ml-0.5 text-orange-500" />
          </div>
          <button
            onClick={(e) => { e.stopPropagation(); resetToAuto(employee, field); }}
            title="Reset to auto-calculate"
            className="px-0.5 py-1 text-orange-400 hover:text-orange-700 hover:bg-orange-100 transition-colors"
          >
            <RotateCcw className="w-2.5 h-2.5" />
          </button>
        </div>
      );
    }

    return (
      <div
        onClick={() => startEdit(employee, field, value)}
        title="Click to edit"
        className="px-2 py-1 text-xs cursor-pointer hover:bg-blue-50 min-w-[60px] transition-colors"
      >
        {display}
      </div>
    );
  };

  const total = (field: string) => {
    const sum = employees.reduce(
      (s, e) => s + (typeof (e as any)[field] === 'number' ? (e as any)[field] : 0),
      0,
    );
    return Number.isInteger(sum) ? sum.toString() : sum.toFixed(2);
  };

  // ── Column count verification ─────────────────────────────────────────────
  // Row structure (39 total):
  // [1] checkbox
  // [2] sno  [3] name  [4] bankAccountNo  [5] designation  [6] payScale
  // [7] dateOfAppointment  [8] dateOfIncrement  [9] dateOfBirth  [10] dateOfRetirement
  // [11] basicPay  [12] gradePay  [13] da  [14] daArrears  [15] hra  [16] hraArrears
  // [17] cla  [18] ta  [19] otherAllowances
  // [20] nps14Basic  [21] nps14DaArrears
  // [22] grossTotal
  // [23] gpfSubscription  [24] nps14  [25] nps14DArrears  [26] nps10  [27] nps10DArrears
  // [28] totalGpfDcps  [29] incomeTax  [30] professionalTax  [31] totalGovtDeduction
  // [32] otherDeduction
  // [33] lic  [34] smesAdvance  [35] recovery  [36] jrCollegeCredit
  // [37] netSalary
  // [38] email
  // [39] actions
  // ─────────────────────────────────────────────────────────────────────────

  const renderTable = (isModal: boolean = false) => {
    const fontSize      = isModal ? 'text-[9px]' : 'text-xs';
    const headerPadding = isModal ? 'px-1 py-0.5' : 'px-2 py-1';

    const th = (label: string, style: string) => (
      <th
        className={`border border-gray-200 ${headerPadding} text-left font-medium whitespace-nowrap ${fontSize} ${style}`}
      >
        {label}
      </th>
    );

    return (
      <table className={`border-collapse ${fontSize} min-w-max`}>
        <thead className="sticky top-0 z-10">
          <tr>
            <th className={`border border-gray-200 ${headerPadding} ${headerStyles.checkbox}`} colSpan={2} />
            {/* Employee Details: sno name bankAccountNo designation payScale dateOfAppointment dateOfIncrement dateOfBirth dateOfRetirement = 9 cols */}
            <th className={`border border-gray-200 ${headerPadding} text-center font-semibold ${headerStyles.employee}`} colSpan={9}>
              Employee Details
            </th>
            {/* Pay & Allowances: basicPay gradePay da daArrears hra hraArrears cla ta otherAllowances = 9 cols */}
            <th className={`border border-gray-200 ${headerPadding} text-center font-semibold ${headerStyles.salary}`} colSpan={9}>
              Pay &amp; Allowances
            </th>
            {/* NPS (Gross): nps14Basic nps14DaArrears = 2 cols */}
            <th className={`border border-gray-200 ${headerPadding} text-center font-semibold ${headerStyles.nps}`} colSpan={2}>
              NPS (Gross)
            </th>
            {/* Gross Total: 1 col */}
            <th className={`border border-gray-200 ${headerPadding} text-center font-semibold ${headerStyles.salary}`}>
              Gross Total
            </th>
            {/* Government Deductions: gpfSubscription nps14 nps14DArrears nps10 nps10DArrears totalGpfDcps incomeTax professionalTax = 8 cols */}
            <th className={`border border-gray-200 ${headerPadding} text-center font-semibold ${headerStyles.deductions}`} colSpan={8}>
              Government Deductions
            </th>
            {/* Non-Govt: otherDeduction = 1 col */}
            <th className={`border border-gray-200 ${headerPadding} text-center font-semibold ${headerStyles.allowances}`}>
              Non-Govt
            </th>
            {/* Extra Deductions: lic smesAdvance recovery jrCollegeCredit = 4 cols */}
            <th className={`border border-gray-200 ${headerPadding} text-center font-semibold ${headerStyles.extra}`} colSpan={4}>
              Extra Deductions
            </th>
            {/* Net Salary: 1 col */}
            <th className={`border border-gray-200 ${headerPadding} text-center font-semibold ${headerStyles.salary}`}>
              Net Salary
            </th>
            {/* Contact: email = 1 col */}
            <th className={`border border-gray-200 ${headerPadding} text-center font-semibold ${headerStyles.contact}`}>
              Contact
            </th>
            {/* Actions: 1 col */}
            <th className={`border border-gray-200 ${headerStyles.actions}`} />
          </tr>

          <tr className="bg-gray-100">
            <th className={`border border-gray-200 ${headerPadding} ${headerStyles.checkbox}`}>
              <input
                type="checkbox"
                checked={
                  selectedEmployeeIds.length === employees.length && employees.length > 0
                }
                onChange={() =>
                  selectedEmployeeIds.length === employees.length
                    ? onDeselectAll()
                    : onSelectAll()
                }
                className="cursor-pointer"
              />
            </th>
            {th('S.No',                         headerStyles.employee)}
            {th('Name of Employee',             headerStyles.employee)}
            {th('Bank A/C No.',                 headerStyles.employee)}
            {th('Designation',                  headerStyles.employee)}
            {th('Pay Scale',                    headerStyles.employee)}
            {th('Date of Appnt. 📅',            headerStyles.employee)}
            {th('Date of Incre. 📅',            headerStyles.employee)}
            {th('Date of Birth 📅',             headerStyles.employee)}
            {th('Date of Retire. 📅',           headerStyles.employee)}
            {th('Basic Pay',                    headerStyles.salary)}
            {th('G.Pay/D.Pay',                  headerStyles.salary)}
            {th(`DA (${percents.da}%)`,         headerStyles.salary)}
            {th('DA Arrears',                   headerStyles.salary)}
            {th(`HRA (${percents.hra}%)`,       headerStyles.salary)}
            {th('HRA Arrears',                  headerStyles.salary)}
            {th('CLA',                          headerStyles.allowances)}
            {th('TA',                           headerStyles.allowances)}
            {th('Other Allow.',                 headerStyles.allowances)}
            {th(`NPS ${percents.nps14}% Basic+DA`,  headerStyles.nps)}
            {th(`NPS ${percents.nps14}% DA Arr.`,   headerStyles.nps)}
            {th('Gross Total',                  headerStyles.salary)}
            {th('GPF Subscr.',                  headerStyles.deductions)}
            {th(`NPS ${percents.nps14}%`,       headerStyles.deductions)}
            {th(`NPS ${percents.nps14}% DA Arr.`,   headerStyles.deductions)}
            {th(`NPS ${percents.nps10}%`,       headerStyles.deductions)}
            {th(`NPS ${percents.nps10}% DA Arr.`,   headerStyles.deductions)}
            {th('Total GPF/DCPS',               headerStyles.deductions)}
            {th('Income Tax',                   headerStyles.deductions)}
            {th('Prof. Tax',                    headerStyles.deductions)}
            {th('Total Govt. Deduction',        headerStyles.deductions)}
            {th('Other Deduction',              headerStyles.allowances)}
            {th('LIC',                          headerStyles.extra)}
            {th('SMES Advance',                 headerStyles.extra)}
            {th('Recovery',                     headerStyles.extra)}
            {th('JR College Credit',            headerStyles.extra)}
            {th('Net Salary',                   headerStyles.salary)}
            {th('Email ID',                     headerStyles.contact)}
            <th
              className={`border border-gray-200 px-2 py-1 ${isModal ? '' : 'sticky right-0'} bg-gray-100 ${headerStyles.actions}`}
            >
              Actions
            </th>
          </tr>
        </thead>

        <tbody>
          {employees.length === 0 ? (
            <tr>
              {/* 39 total columns */}
              <td colSpan={39} className="text-center py-10 text-gray-400">
                No employees found.
              </td>
            </tr>
          ) : (
            employees.map((emp) => (
              <tr key={emp.id} className="hover:bg-gray-50 border-b border-gray-100">
                <td className="border border-gray-200 px-2 py-1">
                  <input
                    type="checkbox"
                    checked={selectedEmployeeIds.includes(emp.id)}
                    onChange={() => onToggleSelectEmployee(emp.id)}
                    className="cursor-pointer"
                  />
                </td>
                <td className="border border-gray-200">{cell(emp, 'sno',                emp.sno)}</td>
                <td className="border border-gray-200">{cell(emp, 'name',               emp.name)}</td>
                <td className="border border-gray-200">{cell(emp, 'bankAccountNo',      (emp as any).bankAccountNo || '')}</td>
                <td className="border border-gray-200">{cell(emp, 'designation',        emp.designation)}</td>
                <td className="border border-gray-200">{cell(emp, 'payScale',           emp.payScale)}</td>
                <td className="border border-gray-200">{cell(emp, 'dateOfAppointment',  emp.dateOfAppointment)}</td>
                <td className="border border-gray-200">{cell(emp, 'dateOfIncrement',    emp.dateOfIncrement)}</td>
                <td className="border border-gray-200">{cell(emp, 'dateOfBirth',        (emp as any).dateOfBirth || '')}</td>
                <td className="border border-gray-200">{cell(emp, 'dateOfRetirement',   (emp as any).dateOfRetirement || '')}</td>
                <td className="border border-gray-200">{cell(emp, 'basicPay',           emp.basicPay)}</td>
                <td className="border border-gray-200">{cell(emp, 'gradePay',           emp.gradePay)}</td>
                <td className="border border-gray-200">{cell(emp, 'da',                 emp.da)}</td>
                <td className="border border-gray-200">{cell(emp, 'daArrears',          emp.daArrears)}</td>
                <td className="border border-gray-200">{cell(emp, 'hra',                emp.hra)}</td>
                <td className="border border-gray-200">{cell(emp, 'hraArrears',         emp.hraArrears)}</td>
                <td className="border border-gray-200">{cell(emp, 'cla',                emp.cla)}</td>
                <td className="border border-gray-200">{cell(emp, 'ta',                 emp.ta)}</td>
                <td className="border border-gray-200">{cell(emp, 'otherAllowances',    emp.otherAllowances)}</td>
                <td className="border border-gray-200">{cell(emp, 'nps14Basic',         emp.nps14Basic)}</td>
                <td className="border border-gray-200">{cell(emp, 'nps14DaArrears',     emp.nps14DaArrears)}</td>
                <td className="border border-gray-200 bg-green-50">{cell(emp, 'grossTotal',      emp.grossTotal)}</td>
                <td className="border border-gray-200">{cell(emp, 'gpfSubscription',    emp.gpfSubscription)}</td>
                <td className="border border-gray-200">{cell(emp, 'nps14',              emp.nps14)}</td>
                <td className="border border-gray-200">{cell(emp, 'nps14DArrears',      emp.nps14DArrears)}</td>
                <td className="border border-gray-200">{cell(emp, 'nps10',              emp.nps10)}</td>
                <td className="border border-gray-200">{cell(emp, 'nps10DArrears',      emp.nps10DArrears)}</td>
                <td className="border border-gray-200">{cell(emp, 'totalGpfDcps',       emp.totalGpfDcps)}</td>
                <td className="border border-gray-200">{cell(emp, 'incomeTax',          emp.incomeTax)}</td>
                <td className="border border-gray-200">{cell(emp, 'professionalTax',    emp.professionalTax)}</td>
                <td className="border border-gray-200">{cell(emp, 'totalGovtDeduction', emp.totalGovtDeduction)}</td>
                <td className="border border-gray-200">{cell(emp, 'otherDeduction',     emp.otherDeduction)}</td>
                <td className="border border-gray-200 bg-rose-50">{cell(emp, 'lic',             xtra(emp, 'lic'))}</td>
                <td className="border border-gray-200 bg-rose-50">{cell(emp, 'smesAdvance',     xtra(emp, 'smesAdvance'))}</td>
                <td className="border border-gray-200 bg-rose-50">{cell(emp, 'recovery',        xtra(emp, 'recovery'))}</td>
                <td className="border border-gray-200 bg-rose-50">{cell(emp, 'jrCollegeCredit', xtra(emp, 'jrCollegeCredit'))}</td>
                <td className="border border-gray-200 bg-green-50 font-semibold">{cell(emp, 'netSalary', emp.netSalary)}</td>
                <td className="border border-gray-200">{cell(emp, 'email', emp.email)}</td>
                <td className={`border border-gray-200 ${isModal ? '' : 'sticky right-0'} bg-white`}>
                  <div className="px-1 py-1 flex gap-1">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => onShowPayslip(emp)}
                      className="h-6 w-6 p-0"
                    >
                      <Eye className="w-3 h-3" />
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleSendEmail(emp)}
                      disabled={sendingEmail === emp.id}
                      className="h-6 w-6 p-0"
                    >
                      {sendingEmail === emp.id
                        ? <Mail className="w-3 h-3 animate-pulse" />
                        : <Send className="w-3 h-3" />}
                    </Button>
                  </div>
                </td>
              </tr>
            ))
          )}
        </tbody>

        {employees.length > 0 && (
          <tfoot className="bg-gray-100 font-semibold sticky bottom-0 z-10">
            <tr>
              {/* colSpan=10: checkbox + sno + name + bankAccountNo + designation + payScale + dateOfAppointment + dateOfIncrement + dateOfBirth + dateOfRetirement */}
              <td className="border border-gray-200 px-2 py-1 text-xs" colSpan={10}>TOTAL</td>
              {/* 27 individual total cells */}
              <td className="border border-gray-200 px-2 py-1 text-right text-xs">{total('basicPay')}</td>
              <td className="border border-gray-200 px-2 py-1 text-right text-xs">{total('gradePay')}</td>
              <td className="border border-gray-200 px-2 py-1 text-right text-xs">{total('da')}</td>
              <td className="border border-gray-200 px-2 py-1 text-right text-xs">{total('daArrears')}</td>
              <td className="border border-gray-200 px-2 py-1 text-right text-xs">{total('hra')}</td>
              <td className="border border-gray-200 px-2 py-1 text-right text-xs">{total('hraArrears')}</td>
              <td className="border border-gray-200 px-2 py-1 text-right text-xs">{total('cla')}</td>
              <td className="border border-gray-200 px-2 py-1 text-right text-xs">{total('ta')}</td>
              <td className="border border-gray-200 px-2 py-1 text-right text-xs">{total('otherAllowances')}</td>
              <td className="border border-gray-200 px-2 py-1 text-right text-xs">{total('nps14Basic')}</td>
              <td className="border border-gray-200 px-2 py-1 text-right text-xs">{total('nps14DaArrears')}</td>
              <td className="border border-gray-200 px-2 py-1 text-right text-xs bg-green-100">{total('grossTotal')}</td>
              <td className="border border-gray-200 px-2 py-1 text-right text-xs">{total('gpfSubscription')}</td>
              <td className="border border-gray-200 px-2 py-1 text-right text-xs">{total('nps14')}</td>
              <td className="border border-gray-200 px-2 py-1 text-right text-xs">{total('nps14DArrears')}</td>
              <td className="border border-gray-200 px-2 py-1 text-right text-xs">{total('nps10')}</td>
              <td className="border border-gray-200 px-2 py-1 text-right text-xs">{total('nps10DArrears')}</td>
              <td className="border border-gray-200 px-2 py-1 text-right text-xs">{total('totalGpfDcps')}</td>
              <td className="border border-gray-200 px-2 py-1 text-right text-xs">{total('incomeTax')}</td>
              <td className="border border-gray-200 px-2 py-1 text-right text-xs">{total('professionalTax')}</td>
              <td className="border border-gray-200 px-2 py-1 text-right text-xs">{total('totalGovtDeduction')}</td>
              <td className="border border-gray-200 px-2 py-1 text-right text-xs">{total('otherDeduction')}</td>
              <td className="border border-gray-200 px-2 py-1 text-right text-xs bg-rose-50">{total('lic')}</td>
              <td className="border border-gray-200 px-2 py-1 text-right text-xs bg-rose-50">{total('smesAdvance')}</td>
              <td className="border border-gray-200 px-2 py-1 text-right text-xs bg-rose-50">{total('recovery')}</td>
              <td className="border border-gray-200 px-2 py-1 text-right text-xs bg-rose-50">{total('jrCollegeCredit')}</td>
              <td className="border border-gray-200 px-2 py-1 text-right text-xs bg-green-100">{total('netSalary')}</td>
              {/* colSpan=2: email + actions */}
              <td className="border border-gray-200" colSpan={2} />
            </tr>
          </tfoot>
        )}
      </table>
    );
  };

  return (
    <>
      {/* ── Expanded Modal View ── */}
      {isExpanded && (
        <div className="fixed inset-0 z-50 bg-black/80 flex flex-col">
          <div className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold text-gray-900">
                Payroll Data Entry — Expanded View
              </h2>
              <p className="text-xs text-gray-400 mt-0.5">
                {onSavePayroll
                  ? 'Edits are saved live per cell. "Save & Close" also commits to backend.'
                  : 'Edits update React state. Use "Save Payroll" in toolbar to persist to backend.'}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {onSavePayroll && (
                <Button
                  onClick={handleSaveAndClose}
                  disabled={isSavingModal || isSavingPayroll}
                  className="bg-green-600 hover:bg-green-700 text-white"
                >
                  <Save className="w-4 h-4 mr-2" />
                  {isSavingModal ? 'Saving…' : 'Save & Close'}
                </Button>
              )}
              <Button
                onClick={() => setIsExpanded(false)}
                variant="outline"
                className="h-9 w-9 p-0"
                title="Close without saving to backend"
              >
                <X className="w-4 h-4" />
              </Button>
            </div>
          </div>

          {/* Percentage controls */}
          <div className="bg-yellow-50 border-b border-yellow-200 px-6 py-2 overflow-x-auto">
            <div className="flex flex-wrap items-center gap-4">
              <span className="text-xs font-semibold text-yellow-800 whitespace-nowrap">
                Custom %:
              </span>
              {([
                { label: 'DA',      field: 'da'    as keyof LivePercents, val: percents.da    },
                { label: 'HRA',     field: 'hra'   as keyof LivePercents, val: percents.hra   },
                { label: 'NPS 14%', field: 'nps14' as keyof LivePercents, val: percents.nps14 },
                { label: 'NPS 10%', field: 'nps10' as keyof LivePercents, val: percents.nps10 },
              ]).map(({ label, field, val }) => (
                <label
                  key={label}
                  className="flex items-center gap-1 text-xs text-yellow-800 whitespace-nowrap"
                >
                  {label}
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step={0.1}
                    value={val}
                    onChange={(e) =>
                      handlePercentChange(field, parseFloat(e.target.value) || 0)
                    }
                    className="w-14 border border-yellow-300 rounded px-1 py-0.5 text-center bg-white text-xs"
                  />
                  %
                </label>
              ))}
            </div>
          </div>

          <div className="flex-1 overflow-auto bg-white">{renderTable(true)}</div>
        </div>
      )}

      {/* ── Normal View ── */}
      <div className="border border-gray-200 rounded-lg overflow-hidden bg-white">
        <div className="flex items-center justify-between px-4 py-3 bg-gray-50 border-b border-gray-200">
          <h3 className="text-sm font-semibold text-gray-700">Payroll Table</h3>
          <Button
            onClick={() => setIsExpanded(true)}
            variant="outline"
            size="sm"
            className="border-indigo-300 text-indigo-700 hover:bg-indigo-50"
          >
            <Maximize2 className="w-4 h-4 mr-2" />
            Expand
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-4 px-4 py-2 bg-yellow-50 border-b border-yellow-200">
          <span className="text-xs font-semibold text-yellow-800">Custom %:</span>
          {([
            { label: 'DA',      field: 'da'    as keyof LivePercents, val: percents.da    },
            { label: 'HRA',     field: 'hra'   as keyof LivePercents, val: percents.hra   },
            { label: 'NPS 14%', field: 'nps14' as keyof LivePercents, val: percents.nps14 },
            { label: 'NPS 10%', field: 'nps10' as keyof LivePercents, val: percents.nps10 },
          ]).map(({ label, field, val }) => (
            <label key={label} className="flex items-center gap-1 text-xs text-yellow-800">
              {label}
              <input
                type="number"
                min={0}
                max={100}
                step={0.1}
                value={val}
                onChange={(e) =>
                  handlePercentChange(field, parseFloat(e.target.value) || 0)
                }
                className="w-14 border border-yellow-300 rounded px-1 py-0.5 text-center bg-white text-xs"
              />
              %
            </label>
          ))}
          <span className="text-xs text-yellow-600 italic">
            Gray = auto-calc (click to override) &nbsp;|&nbsp;
            <span className="text-orange-600 font-medium">Orange = manually overridden</span>
            &nbsp;|&nbsp;
            <RotateCcw className="inline w-2.5 h-2.5 text-orange-500" /> = reset to auto
            &nbsp;|&nbsp; 📅 = date picker
          </span>
        </div>

        <div className="overflow-auto max-h-[620px]">{renderTable()}</div>
      </div>
    </>
  );
}
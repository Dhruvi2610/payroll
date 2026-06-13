// src/app/components/AddEmployeeModal.tsx
// FIXES:
// 1. societyCredit: 0 in base object (avoids NaN net salary)
// 2. dateOfBirth + dateOfRetirement fields added (in DB, shown on payslip)
// 3. ROOT FIX FOR TYPING: Field and DateField moved OUTSIDE the component.
//    Defined inside = new component type every render = input remounts every
//    keystroke = focus lost. Outside = stable = typing works normally.

import { useState } from 'react';
import { X } from 'lucide-react';
import { Button } from './ui/button';
import { employeesApi } from '../../services/api';
import type { Employee, College } from '../types/payroll';
import { calculateEmployee } from '../utils/calculations';
import { toast } from 'sonner';

// ── Types ─────────────────────────────────────────────────────

interface AddEmployeeModalProps {
  college: College;
  nextSno: number;
  onClose: () => void;
  onAdded: (employee: Employee) => void;
}

interface FormData {
  name: string;
  designation: string;
  email: string;
  payScale: string;
  basicPay: string;
  bankAccountNo: string;
  dateOfBirth: string;
  dateOfRetirement: string;
}

interface Errors {
  name?: string;
  designation?: string;
  email?: string;
  payScale?: string;
  basicPay?: string;
}

const EMPTY: FormData = {
  name: '',
  designation: '',
  email: '',
  payScale: '',
  basicPay: '',
  bankAccountNo: '',
  dateOfBirth: '',
  dateOfRetirement: '',
};

// ── Date helpers ──────────────────────────────────────────────

function toInputDate(v: string): string {
  if (!v) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return v;
  const p = v.split('/');
  if (p.length === 3) return `${p[2]}-${p[1].padStart(2, '0')}-${p[0].padStart(2, '0')}`;
  return '';
}

function fromInputDate(v: string): string {
  if (!v) return '';
  const p = v.split('-');
  if (p.length === 3) return `${p[2].padStart(2, '0')}/${p[1].padStart(2, '0')}/${p[0]}`;
  return v;
}

// ── Field components — MUST be outside AddEmployeeModal ───────
// If inside: new function reference each render → React unmounts/remounts
// the <input> on every keystroke → focus lost → can't type properly.

interface FieldProps {
  label: string;
  fieldKey: keyof FormData;
  value: string;
  error?: string;
  type?: string;
  placeholder?: string;
  required?: boolean;
  hint?: string;
  onChange: (field: keyof FormData, value: string) => void;
}

function Field({
  label, fieldKey, value, error, type = 'text',
  placeholder, required = false, hint, onChange,
}: FieldProps) {
  return (
    <div>
      <label className="block text-xs font-medium text-gray-700 mb-1">
        {label}{' '}
        {required
          ? <span className="text-red-500">*</span>
          : <span className="text-gray-400 font-normal ml-1">(optional)</span>}
      </label>
      <input
        type={type}
        value={value}
        placeholder={placeholder}
        min={type === 'number' ? 0 : undefined}
        step={type === 'number' ? 100 : undefined}
        onChange={(e) => onChange(fieldKey, e.target.value)}
        className={`w-full border rounded-md px-3 py-2 text-sm focus:outline-none
          focus:ring-2 focus:ring-indigo-500
          ${error ? 'border-red-400 bg-red-50' : 'border-gray-300'}`}
      />
      {error && <p className="text-xs text-red-500 mt-1">{error}</p>}
      {hint && !error && <p className="text-xs text-gray-400 mt-1">{hint}</p>}
    </div>
  );
}

interface DateFieldProps {
  label: string;
  fieldKey: 'dateOfBirth' | 'dateOfRetirement';
  value: string;
  hint?: string;
  onChange: (field: keyof FormData, value: string) => void;
}

function DateField({ label, fieldKey, value, hint, onChange }: DateFieldProps) {
  return (
    <div>
      <label className="block text-xs font-medium text-gray-700 mb-1">
        {label}{' '}
        <span className="text-gray-400 font-normal ml-1">(optional)</span>
      </label>
      <input
        type="date"
        value={toInputDate(value)}
        onChange={(e) => onChange(fieldKey, fromInputDate(e.target.value))}
        className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm
                   focus:outline-none focus:ring-2 focus:ring-indigo-500"
      />
      {hint && <p className="text-xs text-gray-400 mt-1">{hint}</p>}
    </div>
  );
}

// ── Modal ─────────────────────────────────────────────────────

export function AddEmployeeModal({
  college,
  nextSno,
  onClose,
  onAdded,
}: AddEmployeeModalProps) {
  const [form,     setForm]     = useState<FormData>(EMPTY);
  const [errors,   setErrors]   = useState<Errors>({});
  const [saving,   setSaving]   = useState(false);
  const [apiError, setApiError] = useState('');

  const set = (field: keyof FormData, value: string) => {
    setForm((f) => ({ ...f, [field]: value }));
    if (field in errors) setErrors((e) => ({ ...e, [field]: undefined }));
    setApiError('');
  };

  const validate = (): boolean => {
    const e: Errors = {};
    if (!form.name.trim())        e.name        = 'Name is required';
    if (!form.designation.trim()) e.designation = 'Designation is required';
    if (!form.email.trim()) {
      e.email = 'Email is required';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      e.email = 'Enter a valid email';
    }
    if (!form.payScale.trim()) e.payScale = 'Pay Scale is required';
    const basic = parseFloat(form.basicPay);
    if (!form.basicPay || isNaN(basic) || basic <= 0)
      e.basicPay = 'Basic Pay must be a positive number';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async () => {
    if (!validate()) return;
    setSaving(true);
    setApiError('');
    try {
      const basicPay = parseFloat(form.basicPay) || 0;

      const base: Omit<Employee, 'id'> = {
        collegeId:          Number(college.id),
        sno:                nextSno,
        name:               form.name.trim(),
        designation:        form.designation.trim(),
        payScale:           form.payScale.trim(),
        email:              form.email.trim().toLowerCase(),
        status:             'active',
        retiredMonth:       null,
        retiredYear:        null,
        dateOfAppointment:  '',
        dateOfIncrement:    '',
        dateOfBirth:        form.dateOfBirth.trim(),
        dateOfRetirement:   form.dateOfRetirement.trim(),
        basicPay,
        gradePay:           0,
        daArrears:          0,
        da:                 0,
        hra:                0,
        hraArrears:         0,
        cla:                0,
        ta:                 0,
        otherAllowances:    0,
        nps14Basic:         0,
        nps14DaArrears:     0,
        grossTotal:         0,
        gpfSubscription:    0,
        nps14:              0,
        nps14DArrears:      0,
        nps10:              0,
        nps10DArrears:      0,
        totalGpfDcps:       0,
        incomeTax:          0,
        professionalTax:    0,
        totalGovtDeduction: 0,
        otherDeduction:     0,
        lic:                0,
        smesAdvance:        0,
        recovery:           0,
        societyCredit:      0,
        jrCollegeCredit:    0,
        netSalary:          0,
        isManualOverride:   {},
        ...(form.bankAccountNo.trim() ? { bankAccountNo: form.bankAccountNo.trim() } : {}),
      };

      const calculated = calculateEmployee(base as Employee);
      const created    = await employeesApi.create(calculated);
      toast.success(`${created.name} added successfully!`);
      onAdded(created);
      onClose();
    } catch (err: any) {
      const msg = err.message ?? 'Failed to add employee';
      if (
        msg.toLowerCase().includes('email') ||
        msg.includes('409') ||
        msg.includes('duplicate')
      ) {
        setErrors((e) => ({ ...e, email: 'This email is already registered' }));
      } else {
        setApiError(msg);
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-md border border-gray-200">

        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
          <div>
            <h2 className="text-base font-semibold text-gray-900">Add New Employee</h2>
            <p className="text-xs text-gray-500 mt-0.5">{college.name} · S.No {nextSno}</p>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form */}
        <div className="px-6 py-5 space-y-4 max-h-[70vh] overflow-y-auto">
          {apiError && (
            <div className="bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-2.5 rounded-lg">
              {apiError}
            </div>
          )}

          <Field
            label="Full Name" fieldKey="name" value={form.name}
            error={errors.name} onChange={set}
            placeholder="e.g. SMT. A. B. SHARMA" required
          />
          <Field
            label="Designation" fieldKey="designation" value={form.designation}
            error={errors.designation} onChange={set}
            placeholder="e.g. ASST. PROF." required
          />
          <Field
            label="Email" fieldKey="email" value={form.email}
            error={errors.email} onChange={set}
            placeholder="employee@college.edu" type="email" required
          />
          <Field
            label="Pay Scale" fieldKey="payScale" value={form.payScale}
            error={errors.payScale} onChange={set}
            placeholder="e.g. 68900-205500 (11)" required
          />
          <Field
            label="Basic Pay" fieldKey="basicPay" value={form.basicPay}
            error={errors.basicPay} onChange={set}
            placeholder="0" type="number" required
          />

          <DateField
            label="Date of Birth" fieldKey="dateOfBirth"
            value={form.dateOfBirth} hint="Used on the printed payslip"
            onChange={set}
          />
          <DateField
            label="Date of Retirement" fieldKey="dateOfRetirement"
            value={form.dateOfRetirement} hint="Used on the printed payslip"
            onChange={set}
          />

          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">
              Bank A/C No.{' '}
              <span className="text-gray-400 font-normal ml-1">(optional)</span>
            </label>
            <input
              type="text"
              value={form.bankAccountNo}
              placeholder="e.g. 12345678901234"
              onChange={(e) => set('bankAccountNo', e.target.value)}
              className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm
                         focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <p className="text-xs text-gray-400 mt-1">
              Shown in the printed salary statement — not visible in the payroll table.
            </p>
          </div>

          <p className="text-xs text-indigo-600 bg-indigo-50 px-3 py-2 rounded-md">
            💡 DA, HRA, NPS, Gross Total &amp; Net Salary are auto-calculated. All other
            fields (dates, CLA, TA, GPF etc.) can be filled directly in the table after adding.
          </p>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-gray-200 flex justify-end gap-3 bg-gray-50 rounded-b-xl">
          <Button variant="outline" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={saving}
            className="bg-indigo-600 hover:bg-indigo-700 text-white min-w-[120px]"
          >
            {saving ? 'Saving…' : 'Add Employee'}
          </Button>
        </div>
      </div>
    </div>
  );
}
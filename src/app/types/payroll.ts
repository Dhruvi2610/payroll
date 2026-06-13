// src/app/types/payroll.ts
// ─── SINGLE SOURCE OF TRUTH FOR ALL TYPES ────────────────────────────────────
// api.ts re-exports from here. Never duplicate these interfaces.

export interface College {
  id: string;       // always string in frontend; use parseInt(college.id) for API calls
  name: string;
  code: string;
  society?: string; // used in YearlyReport salary statement header
}

export interface Employee {
  id: string;
  collegeId: number; // number to match backend (was string — caused silent NaN in API calls)
  sno: number;
  name: string;
  designation: string;
  payScale: string;
  dateOfAppointment: string;
  dateOfIncrement: string;
  dateOfBirth: string;
  dateOfRetirement: string;
  email: string;
  status: 'active' | 'inactive' | 'retired';

  // Retirement tracking
  // Employee is hidden from live view for any month >= retiredMonth/retiredYear
  retiredMonth: number | null; // 1-indexed; first month they DON'T appear
  retiredYear: number | null;

  // Pay & Allowances
  basicPay: number;
  gradePay: number;
  daArrears: number;
  da: number;
  hra: number;
  hraArrears: number;
  cla: number;
  ta: number;
  otherAllowances: number;

  // NPS (Gross — employer contribution, shown in earnings section)
  nps14Basic: number;
  nps14DaArrears: number;
  grossTotal: number;

  // Government Deductions
  gpfSubscription: number;
  nps14: number;
  nps14DArrears: number;
  nps10: number;
  nps10DArrears: number;
  totalGpfDcps: number;
  incomeTax: number;
  professionalTax: number;
  totalGovtDeduction: number;

  // Non-Govt Deduction
  otherDeduction: number;

  // Extra Deductions — all required (not optional) so totals never silently NaN
  lic: number;
  smesAdvance: number;
  recovery: number;
  // NOTE: societyCredit is kept in the type for DB backward-compatibility
  // but it has NO edit column in PayrollTable and is NOT deducted from netSalary.
  // Always treat as 0 in calculations. Use jrCollegeCredit instead.
  societyCredit: number;
  jrCollegeCredit: number;

  netSalary: number;

  // Optional fields
  bankAccountNo?: string;

  isManualOverride?: {
    da?: boolean;
    hra?: boolean;
    nps14?: boolean;
    nps10?: boolean;
    nps14Basic?: boolean;
    nps14DaArrears?: boolean;
    nps14DArrears?: boolean;
    nps10DArrears?: boolean;
    grossTotal?: boolean;
    totalGpfDcps?: boolean;
    totalGovtDeduction?: boolean;
    netSalary?: boolean;
    [key: string]: boolean | undefined;
  };
}

export interface PayrollData {
  collegeId: string;
  month: number;
  year: number;
  employees: Employee[];
}

export interface PercentageConfig {
  type: 'DA' | 'HRA' | 'NPS';
  percentage: number;
  applyToAll: boolean;
  selectedEmployeeIds?: string[];
}
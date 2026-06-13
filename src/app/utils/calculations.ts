// src/app/utils/calculations.ts
// FIXES:
// 1. societyCredit REMOVED from calculateNetSalary — it has no edit column in PayrollTable
//    so it was always 0 but still silently subtracted, causing confusion.
//    jrCollegeCredit remains (it IS in the table).
// 2. Math.round → Math.ceil so any decimal (e.g. 12.1, 12.3) always rounds UP to next integer.
// 3. All other logic preserved exactly.

import { Employee } from '../types/payroll';

export interface LivePercents {
  da: number;
  hra: number;
  nps14: number;
  nps10: number;
}

export const DEFAULT_PERCENTS: LivePercents = {
  da: 58,
  hra: 30,
  nps14: 14,
  nps10: 10,
};

// FIX: Math.ceil so 12.1, 12.3, 12.6 all become 13 (always round up)
const round = (v: number): number => Math.ceil(v);

// ── Allowances ────────────────────────────────────────────────
export const calculateDA = (basicPay: number, pct: number = DEFAULT_PERCENTS.da): number =>
  round((basicPay * pct) / 100);

export const calculateHRA = (basicPay: number, pct: number = DEFAULT_PERCENTS.hra): number =>
  round((basicPay * pct) / 100);

// ── NPS — Gross section (employer contribution shown in earnings) ──
export const calculateNPS14Basic = (
  basicPay: number,
  da: number,
  pct: number = DEFAULT_PERCENTS.nps14,
): number => round(((basicPay + da) * pct) / 100);

export const calculateNPS14DaArrears = (
  daArrears: number,
  pct: number = DEFAULT_PERCENTS.nps14,
): number => round((daArrears * pct) / 100);

// ── NPS — Deduction section ───────────────────────────────────
export const calculateNPS14 = (
  basicPay: number,
  da: number,
  pct: number = DEFAULT_PERCENTS.nps14,
): number => round(((basicPay + da) * pct) / 100);

export const calculateNPS14DArrears = (
  daArrears: number,
  pct: number = DEFAULT_PERCENTS.nps14,
): number => round((daArrears * pct) / 100);

export const calculateNPS10 = (
  basicPay: number,
  da: number,
  pct: number = DEFAULT_PERCENTS.nps10,
): number => round(((basicPay + da) * pct) / 100);

export const calculateNPS10DArrears = (
  daArrears: number,
  pct: number = DEFAULT_PERCENTS.nps10,
): number => round((daArrears * pct) / 100);

// ── Gross Total ───────────────────────────────────────────────
// Includes nps14Basic + nps14DaArrears (employer NPS is part of gross CTC)
export const calculateGrossTotal = (employee: Employee): number =>
  round(
    employee.basicPay +
      employee.gradePay +
      employee.da +
      employee.daArrears +
      employee.hra +
      employee.hraArrears +
      employee.cla +
      employee.ta +
      employee.otherAllowances +
      employee.nps14Basic +
      employee.nps14DaArrears,
  );

// ── Total GPF/DCPS ────────────────────────────────────────────
export const calculateTotalGpfDcps = (employee: Employee): number =>
  round(
    employee.gpfSubscription +
      employee.nps14 +
      employee.nps14DArrears +
      employee.nps10 +
      employee.nps10DArrears,
  );

export const calculateTotalGovtDeduction = (employee: Employee): number =>
  round(employee.totalGpfDcps + employee.incomeTax + employee.professionalTax);

// ── Net Salary ────────────────────────────────────────────────
// FIX: societyCredit is NOT deducted — it has no edit column in PayrollTable
// so it was always 0 but caused silent confusion. jrCollegeCredit IS editable.
export const calculateNetSalary = (employee: Employee): number =>
  round(
    employee.grossTotal -
      employee.totalGovtDeduction -
      employee.otherDeduction -
      (employee.lic || 0) -
      (employee.smesAdvance || 0) -
      (employee.recovery || 0) -
      (employee.jrCollegeCredit || 0),
  );

// ── Full initial calculation ──────────────────────────────────
export const calculateEmployee = (
  employee: Employee,
  percents: LivePercents = DEFAULT_PERCENTS,
): Employee => {
  const u = { ...employee };

  // Step 1: allowances
  u.da = calculateDA(u.basicPay, percents.da);
  u.hra = calculateHRA(u.basicPay, percents.hra);

  // Step 2: NPS (depends on da being set first)
  u.nps14Basic = calculateNPS14Basic(u.basicPay, u.da, percents.nps14);
  u.nps14DaArrears = calculateNPS14DaArrears(u.daArrears, percents.nps14);
  u.nps14 = calculateNPS14(u.basicPay, u.da, percents.nps14);
  u.nps14DArrears = calculateNPS14DArrears(u.daArrears, percents.nps14);
  u.nps10 = calculateNPS10(u.basicPay, u.da, percents.nps10);
  u.nps10DArrears = calculateNPS10DArrears(u.daArrears, percents.nps10);

  // Step 3: totals
  u.grossTotal = calculateGrossTotal(u);
  u.totalGpfDcps = calculateTotalGpfDcps(u);
  u.totalGovtDeduction = calculateTotalGovtDeduction(u);
  u.netSalary = calculateNetSalary(u);

  return u;
};

// ── Safe recalculation (respects manual overrides) ────────────
export const recalculateEmployee = (
  employee: Employee,
  percents: LivePercents = DEFAULT_PERCENTS,
): Employee => {
  const u = { ...employee };

  // Step 1: allowances — must be first, NPS depends on da
  if (!u.isManualOverride?.da) u.da = calculateDA(u.basicPay, percents.da);
  if (!u.isManualOverride?.hra) u.hra = calculateHRA(u.basicPay, percents.hra);

  // Step 2: NPS gross-section
  if (!u.isManualOverride?.nps14Basic)
    u.nps14Basic = calculateNPS14Basic(u.basicPay, u.da, percents.nps14);
  if (!u.isManualOverride?.nps14DaArrears)
    u.nps14DaArrears = calculateNPS14DaArrears(u.daArrears, percents.nps14);

  // Step 3: NPS deduction-section
  if (!u.isManualOverride?.nps14)
    u.nps14 = calculateNPS14(u.basicPay, u.da, percents.nps14);
  if (!u.isManualOverride?.nps14DArrears)
    u.nps14DArrears = calculateNPS14DArrears(u.daArrears, percents.nps14);
  if (!u.isManualOverride?.nps10)
    u.nps10 = calculateNPS10(u.basicPay, u.da, percents.nps10);
  if (!u.isManualOverride?.nps10DArrears)
    u.nps10DArrears = calculateNPS10DArrears(u.daArrears, percents.nps10);

  // Step 4: aggregate totals
  if (!u.isManualOverride?.grossTotal) u.grossTotal = calculateGrossTotal(u);
  if (!u.isManualOverride?.totalGpfDcps) u.totalGpfDcps = calculateTotalGpfDcps(u);
  if (!u.isManualOverride?.totalGovtDeduction)
    u.totalGovtDeduction = calculateTotalGovtDeduction(u);
  if (!u.isManualOverride?.netSalary) u.netSalary = calculateNetSalary(u);

  return u;
};

// ── Apply percentage to a list of employees ───────────────────
export const applyPercentageToEmployees = (
  employees: Employee[],
  type: 'DA' | 'HRA' | 'NPS',
  percentage: number,
  applyToAll: boolean,
  selectedIds?: string[],
  currentPercents: LivePercents = DEFAULT_PERCENTS,
): Employee[] => {
  const effectivePercents: LivePercents = { ...currentPercents };
  if (type === 'DA') effectivePercents.da = percentage;
  if (type === 'HRA') effectivePercents.hra = percentage;
  if (type === 'NPS') effectivePercents.nps14 = percentage;

  return employees.map((emp) => {
    if (!applyToAll && !selectedIds?.includes(emp.id)) return emp;

    const u = { ...emp };

    if (type === 'DA') {
      u.da = calculateDA(u.basicPay, percentage);
      u.isManualOverride = { ...u.isManualOverride, da: false };
    } else if (type === 'HRA') {
      u.hra = calculateHRA(u.basicPay, percentage);
      u.isManualOverride = { ...u.isManualOverride, hra: false };
    } else if (type === 'NPS') {
      u.nps14 = calculateNPS14(u.basicPay, u.da, percentage);
      u.nps10 = calculateNPS10(u.basicPay, u.da, effectivePercents.nps10);
      u.isManualOverride = { ...u.isManualOverride, nps14: false, nps10: false };
    }

    return recalculateEmployee(u, effectivePercents);
  });
};
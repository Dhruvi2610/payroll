// src/services/api.ts
// FIXES:
// 1. getSavedMonths: map snake_case employee_count → camelCase employeeCount
// 2. employeesApi.getAll: use != null guards instead of falsy checks so month=0 is never dropped
// 3. employeesApi: added status param support for completeness
// 4. employeesApi.create: ADDED — was missing, caused crash in AddEmployeeModal

const BASE = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:5000/api';

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error ?? `HTTP ${res.status}`);
  }
  return res.json();
}

// ─── Re-export types ──────────────────────────────────────────────────────────
export interface College {
  id: string;
  name: string;
  code: string;
}

export interface Employee {
  id: string;
  collegeId: number;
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
  retiredMonth: number | null;
  retiredYear: number | null;
  basicPay: number;
  gradePay: number;
  daArrears: number;
  da: number;
  hra: number;
  hraArrears: number;
  cla: number;
  ta: number;
  otherAllowances: number;
  nps14Basic: number;
  nps14DaArrears: number;
  grossTotal: number;
  gpfSubscription: number;
  nps14: number;
  nps14DArrears: number;
  nps10: number;
  nps10DArrears: number;
  totalGpfDcps: number;
  incomeTax: number;
  professionalTax: number;
  totalGovtDeduction: number;
  otherDeduction: number;
  lic: number;
  smesAdvance: number;
  recovery: number;
  societyCredit: number;
  jrCollegeCredit: number;
  netSalary: number;
  bankAccountNo?: string;
  isManualOverride?: {
    da?: boolean;
    hra?: boolean;
    [key: string]: boolean | undefined;
  };
}

// ─── Employees API ────────────────────────────────────────────────────────────
export const employeesApi = {
  getAll: (params: {
    college_id: number;
    limit?: number;
    active_for_month?: number;
    active_for_year?: number;
    status?: string;
  }) => {
    const query = new URLSearchParams({
      college_id: String(params.college_id),
    });
    if (params.limit != null)            query.set('limit',            String(params.limit));
    if (params.active_for_month != null) query.set('active_for_month', String(params.active_for_month));
    if (params.active_for_year  != null) query.set('active_for_year',  String(params.active_for_year));
    if (params.status           != null) query.set('status',           params.status);
    return request<{ data: Employee[] }>(`/employees?${query.toString()}`);
  },

  // FIX #4: create was missing — AddEmployeeModal calls this
  create: (data: Omit<Employee, 'id'> & { id?: string }) =>
    request<Employee>('/employees', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  update: (id: number, data: Partial<Employee>) =>
    request<Employee>(`/employees/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),

  retire: (id: number, retiredMonth: number, retiredYear: number) =>
    request<{
      id: number;
      name: string;
      status: string;
      retiredMonth: number | null;
      retiredYear: number | null;
      message: string;
    }>(`/employees/${id}/retire`, {
      method: 'PUT',
      body: JSON.stringify({ retiredMonth, retiredYear }),
    }),
};

// ─── Payroll API ──────────────────────────────────────────────────────────────
export const payrollApi = {
  getAll: (params: { college_id: number; month: number; year: number; limit?: number }) => {
    const query = new URLSearchParams({
      college_id: String(params.college_id),
      month:      String(params.month),
      year:       String(params.year),
    });
    if (params.limit != null) query.set('limit', String(params.limit));
    return request<{ data: any[] }>(`/payroll?${query.toString()}`);
  },

  saveRecords: (payload: {
    college_id: number;
    month: number;
    year: number;
    employees: Employee[];
  }) =>
    request<{ success: boolean; message: string }>('/payroll/save-records', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};

// ─── Saved months ─────────────────────────────────────────────────────────────
export function getSavedMonths(
  collegeId: number
): Promise<{ month: number; year: number; employeeCount: number }[]> {
  return request<any[]>(`/payroll/saved-months?college_id=${collegeId}`).then(rows =>
    rows.map(r => ({
      month:         Number(r.month),
      year:          Number(r.year),
      employeeCount: Number(r.employeeCount ?? r.employee_count ?? 0),
    }))
  );
}

// ─── Colleges API ─────────────────────────────────────────────────────────────
export const collegesApi = {
  getAll: () => request<College[]>('/colleges'),
  get: (id: number) => request<College>(`/colleges/${id}`),
  create: (payload: { name: string; code: string }) =>
    request<College>('/colleges', { method: 'POST', body: JSON.stringify(payload) }),
  update: (id: number, payload: Partial<College>) =>
    request<College>(`/colleges/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  remove: (id: number) =>
    request<{ message: string }>(`/colleges/${id}`, { method: 'DELETE' }),
};
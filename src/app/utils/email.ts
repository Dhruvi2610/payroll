// src/app/utils/email.ts
// Sends real emails via backend /api/email/send-payslip

import { Employee, College } from '../types/payroll';

const BASE = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:5000/api';

export const sendPayslipEmail = async (
  employee: Employee,
  college: College,
  month: number,
  year: number
): Promise<{ success: boolean; message: string }> => {
  if (!employee.email || !employee.email.includes('@')) {
    return { success: false, message: 'Invalid email address' };
  }

  try {
    const res = await fetch(`${BASE}/email/send-payslip`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ employee, college, month, year }),
    });
    const data = await res.json();
    return { success: data.success, message: data.message };
  } catch (err: any) {
    return { success: false, message: err.message ?? 'Network error' };
  }
};

export const sendBulkPayslipEmails = async (
  employees: Employee[],
  college: College,
  month: number,
  year: number,
  onProgress?: (sent: number, total: number) => void
): Promise<{ success: number; failed: number; messages: string[] }> => {
  const results = { success: 0, failed: 0, messages: [] as string[] };

  for (let i = 0; i < employees.length; i++) {
    const result = await sendPayslipEmail(employees[i], college, month, year);
    if (result.success) results.success++;
    else {
      results.failed++;
      results.messages.push(`${employees[i].name}: ${result.message}`);
    }
    onProgress?.(i + 1, employees.length);
  }

  return results;
};
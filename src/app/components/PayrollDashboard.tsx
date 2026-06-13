// src/app/components/PayrollDashboard.tsx
// FIXES:
// 1. loadSaved: typo "other_ded_uction" → "other_deduction"
// 2. loadSaved: employee id fallback r.id removed — r.id is the *payroll record* id, not employee id
// 3. loadSaved: all numeric conversions use Number(...) with correct field names

import { useState, useEffect } from 'react';
import {
  ArrowLeft, FileSpreadsheet, FileText, Mail, Save,
  Percent, FileBarChart, Plus, Printer, Users,
  Calendar, TrendingUp, UserCheck, RefreshCw, Database, UserMinus,
} from 'lucide-react';
import { College, Employee } from '../types/payroll';
import { Button } from './ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { PayrollTable } from './PayrollTable';
import { ApplyPercentageModal } from './ApplyPercentageModal';
import { PayslipView } from './PayslipView';
import { AddEmployeeModal } from './Addemployeemodal';
import { RetireModal } from './RetireModal';
import { exportToExcel, exportToPDF, printSalaryStatement } from '../utils/export';
import { printPayslips } from '../utils/printPayslips';
import { sendBulkPayslipEmails } from '../utils/email';
import { applyPercentageToEmployees } from '../utils/calculations';
import { employeesApi, payrollApi, getSavedMonths } from '../../services/api';
import { toast } from 'sonner';
import { Progress } from './ui/progress';
import { Card } from './ui/card';

interface PayrollDashboardProps {
  college: College;
  currentYear: number;
  onYearChange: (year: number) => void;
  onBack: () => void;
  onShowYearlyReport: () => void;
}

const MONTH_NAMES = [
  'January','February','March','April','May','June',
  'July','August','September','October','November','December',
];
const MONTH_SHORT = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

export function PayrollDashboard({
  college,
  currentYear,
  onYearChange,
  onBack,
  onShowYearlyReport,
}: PayrollDashboardProps) {
  const currentDate = new Date();
  const [month, setMonth] = useState<number>(currentDate.getMonth());

  const year    = currentYear;
  const setYear = onYearChange;

  const [viewMode,   setViewMode]   = useState<'live' | 'saved'>('live');
  const [employees,  setEmployees]  = useState<Employee[]>([]);
  const [loading,    setLoading]    = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);
  const [hasRecord,  setHasRecord]  = useState(false);

  const [livePercents, setLivePercents] = useState({
    da: 58, hra: 30, nps14: 14, nps10: 10,
  });

  // ── Saved months ──────────────────────────────────────────────
  const [savedMonths, setSavedMonths] = useState<{ month: number; year: number; employeeCount: number }[]>([]);

  const loadSavedMonths = () => {
    getSavedMonths(parseInt(college.id))
      .then(setSavedMonths)
      .catch(() => {});
  };

  useEffect(() => { loadSavedMonths(); }, [college.id]);

  useEffect(() => {
    setSelectedEmployeeIds([]);
  }, [viewMode, month, year]);

  // ── Load employees ────────────────────────────────────────────
  const loadLive = () => {
    setLoading(true);
    employeesApi
      .getAll({
        college_id:       parseInt(college.id),
        limit:            500,
        active_for_month: month + 1,
        active_for_year:  year,
      })
      .then((res) => setEmployees(res.data as unknown as Employee[]))
      .catch(() => toast.error('Failed to load employees'))
      .finally(() => setLoading(false));
  };

  const loadSaved = () => {
    setLoading(true);
    payrollApi
      .getAll({ college_id: parseInt(college.id), month: month + 1, year, limit: 500 })
      .then((res) => {
        const records = res.data as any[];
        setHasRecord(records.length > 0);
        if (records.length > 0) {
          setEmployees(
            records.map(r => ({
              // FIX #2: never fall back to r.id — that is the payroll record id, not the employee id
              id:                 String(r.employeeId ?? r.employee_id ?? ''),
              collegeId:          r.collegeId ?? r.college_id,
              sno:                r.sno ?? 0,
              name:               r.name ?? r.employee_name ?? '',
              designation:        r.designation ?? '',
              payScale:           r.payScale ?? r.pay_scale ?? '',
              dateOfAppointment:  r.dateOfAppointment ?? r.date_of_appointment ?? '',
              dateOfIncrement:    r.dateOfIncrement   ?? r.date_of_increment   ?? '',
              dateOfBirth:        r.dateOfBirth       ?? r.date_of_birth       ?? '',
              dateOfRetirement:   r.dateOfRetirement  ?? r.date_of_retirement  ?? '',
              email:              r.email ?? '',
              bankAccountNo:      r.bankAccountNo ?? r.bank_account_no ?? '',
              status:             (r.status ?? 'active') as 'active' | 'inactive' | 'retired',
              retiredMonth:       r.retiredMonth ?? r.retired_month ?? null,
              retiredYear:        r.retiredYear  ?? r.retired_year  ?? null,
              basicPay:           Number(r.basicPay           ?? r.basic_pay           ?? 0),
              gradePay:           Number(r.gradePay           ?? r.grade_pay           ?? 0),
              daArrears:          Number(r.daArrears          ?? r.da_arrears          ?? 0),
              da:                 Number(r.da                 ?? 0),
              hra:                Number(r.hra                ?? 0),
              hraArrears:         Number(r.hraArrears         ?? r.hra_arrears         ?? 0),
              cla:                Number(r.cla                ?? 0),
              ta:                 Number(r.ta                 ?? 0),
              otherAllowances:    Number(r.otherAllowances    ?? r.other_allowances    ?? 0),
              nps14Basic:         Number(r.nps14Basic         ?? r.nps14_basic         ?? 0),
              nps14DaArrears:     Number(r.nps14DaArrears     ?? r.nps14_da_arrears    ?? 0),
              grossTotal:         Number(r.grossTotal         ?? r.gross_total         ?? 0),
              gpfSubscription:    Number(r.gpfSubscription    ?? r.gpf_subscription    ?? 0),
              nps14:              Number(r.nps14              ?? 0),
              nps14DArrears:      Number(r.nps14DArrears      ?? r.nps14_d_arrears     ?? 0),
              nps10:              Number(r.nps10              ?? 0),
              nps10DArrears:      Number(r.nps10DArrears      ?? r.nps10_d_arrears     ?? 0),
              totalGpfDcps:       Number(r.totalGpfDcps       ?? r.total_gpf_dcps      ?? 0),
              incomeTax:          Number(r.incomeTax          ?? r.income_tax          ?? 0),
              professionalTax:    Number(r.professionalTax    ?? r.professional_tax    ?? 0),
              totalGovtDeduction: Number(r.totalGovtDeduction ?? r.total_govt_deduction ?? 0),
              // FIX #1: was "r.other_ded_uction" (typo with extra underscore)
              otherDeduction:     Number(r.otherDeduction     ?? r.other_deduction     ?? 0),
              lic:                Number(r.lic                ?? 0),
              smesAdvance:        Number(r.smesAdvance        ?? r.smes_advance        ?? 0),
              recovery:           Number(r.recovery           ?? 0),
              societyCredit:      Number(r.societyCredit      ?? r.society_credit      ?? 0),
              jrCollegeCredit:    Number(r.jrCollegeCredit    ?? r.jr_college_credit   ?? 0),
              netSalary:          Number(r.netSalary          ?? r.net_salary          ?? 0),
              isManualOverride:   r.isManualOverride ?? {},
            }))
          );
        } else {
          setEmployees([]);
        }
      })
      .catch(() => toast.error('Failed to load saved payroll'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (viewMode === 'live') loadLive();
    else loadSaved();
  }, [college.id, refreshKey, viewMode, month, year]);

  useEffect(() => {
    payrollApi
      .getAll({ college_id: parseInt(college.id), month: month + 1, year, limit: 1 })
      .then((res) => setHasRecord((res.data?.length ?? 0) > 0))
      .catch(() => {});
  }, [college.id, month, year]);

  const handleRefresh = () => setRefreshKey(k => k + 1);

  const handleUpdateEmployee = (employee: Employee) => {
    setEmployees(prev => prev.map(e => e.id === employee.id ? employee : e));
    if (viewMode === 'live') {
      employeesApi
        .update(parseInt(employee.id), employee as any)
        .catch(() => { toast.error('Failed to save'); setRefreshKey(k => k + 1); });
    }
  };

  // ── Modals ────────────────────────────────────────────────────
  const [showAddModal,            setShowAddModal]            = useState(false);
  const [showPercentageModal,     setShowPercentageModal]     = useState(false);
  const [showRetireModal,         setShowRetireModal]         = useState(false);
  const [selectedPayslipEmployee, setSelectedPayslipEmployee] = useState<Employee | null>(null);
  const [isRetiring,              setIsRetiring]              = useState(false);

  // ── Selection ─────────────────────────────────────────────────
  const [selectedEmployeeIds, setSelectedEmployeeIds] = useState<string[]>([]);
  const handleToggleSelectEmployee = (id: string) =>
    setSelectedEmployeeIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  const handleSelectAll   = () => setSelectedEmployeeIds(employees.map(e => e.id));
  const handleDeselectAll = () => setSelectedEmployeeIds([]);

  // ── Retire handler ────────────────────────────────────────────
  const selectedForRetire = employees.filter(e => selectedEmployeeIds.includes(e.id));

  const handleRetireConfirm = async (retiredMonth: number, retiredYear: number) => {
    setIsRetiring(true);
    try {
      await Promise.all(
        selectedForRetire.map(emp =>
          employeesApi.retire(parseInt(emp.id), retiredMonth, retiredYear)
        )
      );
      toast.success(
        `${selectedForRetire.length} employee${selectedForRetire.length > 1 ? 's' : ''} retired from ${retiredMonth}/${retiredYear}`
      );
      setShowRetireModal(false);
      setSelectedEmployeeIds([]);
      setRefreshKey(k => k + 1);
    } catch (err: any) {
      toast.error(err.message ?? 'Failed to retire employee(s)');
    } finally {
      setIsRetiring(false);
    }
  };

  // ── Actions ───────────────────────────────────────────────────
  const [isSavingPayroll, setIsSavingPayroll] = useState(false);
  const [isSendingEmails, setIsSendingEmails] = useState(false);
  const [emailProgress,   setEmailProgress]   = useState(0);

  const handleSavePayroll = async () => {
    if (employees.length === 0) {
      toast.error('No employees to save');
      return;
    }
    setIsSavingPayroll(true);
    try {
      const result = await payrollApi.saveRecords({
        college_id: parseInt(college.id),
        month: month + 1,
        year,
        employees,
      });
      toast.success(result.message ?? `Payroll saved for ${MONTH_NAMES[month]} ${year}`);
      setHasRecord(true);
      loadSavedMonths();
    } catch (err: any) {
      toast.error(err.message ?? 'Failed to save payroll');
    } finally {
      setIsSavingPayroll(false);
    }
  };

  const handleApplyPercentage = (type: 'DA' | 'HRA' | 'NPS', pct: number, all: boolean) => {
    if (type === 'DA')  setLivePercents(p => ({ ...p, da:    pct }));
    if (type === 'HRA') setLivePercents(p => ({ ...p, hra:   pct }));
    if (type === 'NPS') setLivePercents(p => ({ ...p, nps14: pct }));

    const updated = applyPercentageToEmployees(
      employees, type, pct, all, selectedEmployeeIds, livePercents
    );
    updated.forEach(emp => handleUpdateEmployee(emp));
    toast.success(`${type} updated to ${pct}% and applied`);
  };

  const handleExportExcel = () => {
    exportToExcel(employees, college.name, month, year, college);
    toast.success('Excel downloading…');
  };
  const handleExportPDF = () => {
    exportToPDF(employees, college.name, month, year);
    toast.success('PDF ready');
  };
  const handlePrintStatement = () => {
    printSalaryStatement(employees, college.name, month, year, college.code);
    toast.success('Opening print preview…');
  };

  const handlePrintPayslips = () => {
    const list = selectedEmployeeIds.length > 0
      ? employees.filter(e => selectedEmployeeIds.includes(e.id))
      : employees;
    printPayslips(list, college, month, year);
  };

  const handleSendAllPayslips = async () => {
    const list = selectedEmployeeIds.length > 0
      ? employees.filter(e => selectedEmployeeIds.includes(e.id))
      : employees;
    setIsSendingEmails(true);
    setEmailProgress(0);
    const result = await sendBulkPayslipEmails(list, college, month, year, (s, t) => setEmailProgress((s / t) * 100));
    setIsSendingEmails(false);
    setEmailProgress(0);
    if (result.success > 0) toast.success(`${result.success} emails sent`);
    if (result.failed  > 0) toast.error(`${result.failed} emails failed`);
  };

  const years = Array.from({ length: 10 }, (_, i) => currentDate.getFullYear() - 5 + i);

  return (
    <div className="min-h-screen bg-gray-50">

      {/* ── Header ── */}
      <div className="bg-white border-b border-gray-200/80 shadow-sm">
        <div className="max-w-[1800px] mx-auto px-6 py-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-4">
              <Button variant="ghost" size="sm" onClick={onBack} className="hover:bg-gray-100 text-gray-700">
                <ArrowLeft className="w-4 h-4 mr-2" />Back
              </Button>
              <div className="border-l border-gray-300 pl-4">
                <h1 className="text-xl font-semibold text-gray-900">{college.name}</h1>
                <p className="text-xs text-gray-500 mt-0.5">Code: {college.code}</p>
              </div>
            </div>
            <Button variant="outline" onClick={onShowYearlyReport}
              className="bg-gradient-to-r from-indigo-500/10 to-purple-500/10 text-indigo-700 border border-indigo-200/50 hover:bg-indigo-50">
              <FileBarChart className="w-4 h-4 mr-2" />Yearly Report
            </Button>
          </div>

          <div className="flex items-center gap-4 flex-wrap">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-gray-500" strokeWidth={1.5} />
              <label className="text-sm font-medium text-gray-600">Month:</label>
              <Select value={String(month)} onValueChange={v => setMonth(parseInt(v))}>
                <SelectTrigger className="w-[150px] border-gray-300"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {MONTH_NAMES.map((name, i) => <SelectItem key={i} value={String(i)}>{name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-gray-500" strokeWidth={1.5} />
              <label className="text-sm font-medium text-gray-600">Year:</label>
              <Select value={String(year)} onValueChange={v => setYear(parseInt(v))}>
                <SelectTrigger className="w-[120px] border-gray-300"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {years.map(y => <SelectItem key={y} value={String(y)}>{y}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-center gap-1 bg-gray-100 rounded-lg p-1">
              <button
                onClick={() => setViewMode('live')}
                className={`px-3 py-1 rounded-md text-xs font-medium transition-all ${
                  viewMode === 'live' ? 'bg-white shadow text-indigo-700' : 'text-gray-500 hover:text-gray-700'
                }`}
              >
                Live Data
              </button>
              <button
                onClick={() => setViewMode('saved')}
                className={`px-3 py-1 rounded-md text-xs font-medium transition-all flex items-center gap-1 ${
                  viewMode === 'saved' ? 'bg-white shadow text-indigo-700' : 'text-gray-500 hover:text-gray-700'
                }`}
              >
                <Database className="w-3 h-3" />
                {MONTH_SHORT[month]} {year}
                {hasRecord && <span className="w-1.5 h-1.5 rounded-full bg-green-500 ml-1" />}
              </button>
            </div>

            <div className="flex-1" />
            <Button variant="outline" size="sm" onClick={handleRefresh} disabled={loading}
              className="border-gray-200 text-gray-600 hover:bg-gray-50">
              <RefreshCw className={`w-4 h-4 mr-2 ${loading ? 'animate-spin' : ''}`} />Refresh
            </Button>
            {viewMode === 'live' && (
              <Button variant="outline" size="sm" onClick={() => setShowAddModal(true)}
                className="border-emerald-200 text-emerald-700 hover:bg-emerald-50">
                <Plus className="w-4 h-4 mr-2" />Add Employee
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* ── Saved Month History Strip ── */}
      {savedMonths.length > 0 && (
        <div className="bg-indigo-50/60 border-b border-indigo-100">
          <div className="max-w-[1800px] mx-auto px-6 py-2 flex items-center gap-2 overflow-x-auto">
            <span className="text-xs font-semibold text-indigo-500 whitespace-nowrap shrink-0 flex items-center gap-1">
              <Database className="w-3 h-3" /> Saved:
            </span>
            {savedMonths.map(({ month: m, year: y, employeeCount }) => {
              const isActive = m === month + 1 && y === year;
              return (
                <button
                  key={`${m}-${y}`}
                  onClick={() => { setMonth(m - 1); setYear(y); setViewMode('saved'); }}
                  title={`${MONTH_NAMES[m - 1]} ${y} — ${employeeCount} employees`}
                  className={`shrink-0 px-2.5 py-1 rounded-full text-xs font-medium transition-all border ${
                    isActive
                      ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                      : 'bg-white text-indigo-700 border-indigo-200 hover:bg-indigo-100'
                  }`}
                >
                  {MONTH_SHORT[m - 1]} {y}
                  <span className={`ml-1 text-[10px] ${isActive ? 'text-indigo-200' : 'text-indigo-400'}`}>
                    ({employeeCount})
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* ── Action Bar ── */}
      <div className="bg-white border-b border-gray-200/80">
        <div className="max-w-[1800px] mx-auto px-6 py-3 flex items-center gap-2 flex-wrap">
          {viewMode === 'live' && (
            <Button size="sm" onClick={handleSavePayroll} disabled={isSavingPayroll}
              className="bg-indigo-600 hover:bg-indigo-700 text-white">
              <Save className="w-4 h-4 mr-2" strokeWidth={1.5} />
              {isSavingPayroll ? 'Saving…' : `Save Payroll ${MONTH_SHORT[month]} ${year}`}
            </Button>
          )}
          {viewMode === 'saved' && hasRecord && (
            <Button size="sm" onClick={handleSavePayroll} disabled={isSavingPayroll}
              className="bg-amber-600 hover:bg-amber-700 text-white">
              <Save className="w-4 h-4 mr-2" strokeWidth={1.5} />
              {isSavingPayroll ? 'Saving…' : `Update Saved ${MONTH_SHORT[month]} ${year}`}
            </Button>
          )}
          {viewMode === 'live' && (
            <Button size="sm" variant="outline" onClick={() => setShowPercentageModal(true)}
              className="border-gray-300 hover:bg-gray-50 text-gray-700">
              <Percent className="w-4 h-4 mr-2" strokeWidth={1.5} />Apply Percentage
            </Button>
          )}

          {viewMode === 'live' && selectedEmployeeIds.length > 0 && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => setShowRetireModal(true)}
              className="border-amber-300 text-amber-700 hover:bg-amber-50"
            >
              <UserMinus className="w-4 h-4 mr-2" strokeWidth={1.5} />
              Retire Selected ({selectedEmployeeIds.length})
            </Button>
          )}

          <Button size="sm" variant="outline" onClick={handlePrintPayslips}
            className="border-gray-300 hover:bg-gray-50 text-gray-700">
            <Printer className="w-4 h-4 mr-2" strokeWidth={1.5} />
            Print Payslips{selectedEmployeeIds.length > 0 && ` (${selectedEmployeeIds.length})`}
          </Button>
          <Button size="sm" variant="outline" onClick={handleExportExcel}
            className="border-gray-300 hover:bg-gray-50 text-gray-700">
            <FileSpreadsheet className="w-4 h-4 mr-2" strokeWidth={1.5} />Export Excel
          </Button>
          <Button size="sm" variant="outline" onClick={handlePrintStatement}
            className="border-purple-300 hover:bg-purple-50 text-purple-700">
            <Printer className="w-4 h-4 mr-2" strokeWidth={1.5} />Print Statement
          </Button>
          <Button size="sm" variant="outline" onClick={handleExportPDF}
            className="border-gray-300 hover:bg-gray-50 text-gray-700">
            <FileText className="w-4 h-4 mr-2" strokeWidth={1.5} />Export PDF
          </Button>
          <Button size="sm" variant="outline" onClick={handleSendAllPayslips} disabled={isSendingEmails}
            className="border-gray-300 hover:bg-gray-50 text-gray-700">
            <Mail className="w-4 h-4 mr-2" strokeWidth={1.5} />
            Send All Payslips{selectedEmployeeIds.length > 0 && ` (${selectedEmployeeIds.length})`}
          </Button>

          <div className="ml-auto text-xs text-gray-400 italic">
            {viewMode === 'live'
              ? 'Showing live employee data — edits auto-save to employees table'
              : hasRecord
                ? `Viewing saved payroll for ${MONTH_NAMES[month]} ${year} — edits stay local until you click Update Saved`
                : `No saved payroll for ${MONTH_NAMES[month]} ${year} — switch to Live to create`
            }
          </div>
        </div>
      </div>

      {/* ── Email Progress ── */}
      {isSendingEmails && (
        <div className="bg-indigo-50/50 border-b border-indigo-200/50">
          <div className="max-w-[1800px] mx-auto px-6 py-3 flex items-center gap-4">
            <span className="text-sm font-medium text-gray-700">Sending emails…</span>
            <Progress value={emailProgress} className="flex-1" />
            <span className="text-sm text-gray-600">{Math.round(emailProgress)}%</span>
          </div>
        </div>
      )}

      {/* ── Main Content ── */}
      <div className="max-w-[1800px] mx-auto px-6 py-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          <Card className="p-5 bg-gradient-to-br from-indigo-500/5 to-indigo-500/10 border border-indigo-200/40 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="bg-gradient-to-br from-indigo-500/10 to-indigo-600/20 p-2.5 rounded-lg border border-indigo-200/50">
                <Users className="w-5 h-5 text-indigo-600" strokeWidth={1.5} />
              </div>
              <div>
                <p className="text-xs text-gray-600 font-medium uppercase tracking-wide">Total Employees</p>
                <p className="text-2xl font-semibold text-gray-900 mt-0.5">{loading ? '…' : employees.length}</p>
              </div>
            </div>
          </Card>
          <Card className="p-5 bg-gradient-to-br from-purple-500/5 to-purple-500/10 border border-purple-200/40 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="bg-gradient-to-br from-purple-500/10 to-purple-600/20 p-2.5 rounded-lg border border-purple-200/50">
                <UserCheck className="w-5 h-5 text-purple-600" strokeWidth={1.5} />
              </div>
              <div>
                <p className="text-xs text-gray-600 font-medium uppercase tracking-wide">Selected</p>
                <p className="text-2xl font-semibold text-gray-900 mt-0.5">{selectedEmployeeIds.length}</p>
              </div>
            </div>
          </Card>
          <Card className="p-5 bg-gradient-to-br from-emerald-500/5 to-emerald-500/10 border border-emerald-200/40 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="bg-gradient-to-br from-emerald-500/10 to-emerald-600/20 p-2.5 rounded-lg border border-emerald-200/50">
                <TrendingUp className="w-5 h-5 text-emerald-600" strokeWidth={1.5} />
              </div>
              <div>
                <p className="text-xs text-gray-600 font-medium uppercase tracking-wide">Total Payroll</p>
                <p className="text-2xl font-semibold text-gray-900 mt-0.5">
                  {loading ? '…' : `₹${employees.reduce((s, e) => s + e.netSalary, 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`}
                </p>
              </div>
            </div>
          </Card>
        </div>

        {loading ? (
          <div className="bg-white rounded-lg border border-gray-200 p-12 text-center text-gray-400">
            <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-3 text-indigo-400" />
            Loading…
          </div>
        ) : viewMode === 'saved' && !hasRecord ? (
          <div className="bg-white rounded-lg border border-dashed border-gray-300 p-16 text-center">
            <Database className="w-12 h-12 text-gray-300 mx-auto mb-4" />
            <p className="text-gray-500 font-medium">No payroll saved for {MONTH_NAMES[month]} {year}</p>
            <p className="text-gray-400 text-sm mt-2">Switch to <strong>Live Data</strong>, make edits, then click <strong>Save Payroll</strong></p>
            <Button className="mt-4" variant="outline" onClick={() => setViewMode('live')}>
              Switch to Live Data
            </Button>
          </div>
        ) : (
          <PayrollTable
            employees={employees}
            college={college}
            month={month}
            year={year}
            onUpdateEmployee={handleUpdateEmployee}
            onShowPayslip={setSelectedPayslipEmployee}
            selectedEmployeeIds={selectedEmployeeIds}
            onToggleSelectEmployee={handleToggleSelectEmployee}
            onSelectAll={handleSelectAll}
            onDeselectAll={handleDeselectAll}
            percents={livePercents}
            onPercentsChange={setLivePercents}
            onSavePayroll={handleSavePayroll}
            isSavingPayroll={isSavingPayroll}
          />
        )}
      </div>

      {/* ── Modals ── */}
      {showAddModal && (
        <AddEmployeeModal
          college={college}
          nextSno={employees.length + 1}
          onClose={() => setShowAddModal(false)}
          onAdded={emp => setEmployees(prev => [...prev, emp])}
        />
      )}

      <ApplyPercentageModal
        isOpen={showPercentageModal}
        onClose={() => setShowPercentageModal(false)}
        onApply={handleApplyPercentage}
        selectedCount={selectedEmployeeIds.length}
        currentPercents={livePercents}
      />

      {showRetireModal && (
        <RetireModal
          isOpen={showRetireModal}
          employees={selectedForRetire}
          currentMonth={month}
          currentYear={year}
          onClose={() => setShowRetireModal(false)}
          onConfirm={handleRetireConfirm}
          isLoading={isRetiring}
        />
      )}

      {selectedPayslipEmployee && (
        <PayslipView
          employee={selectedPayslipEmployee}
          college={college}
          month={month}
          year={year}
          onClose={() => setSelectedPayslipEmployee(null)}
          onPrint={() => {}}
          percents={livePercents}
        />
      )}
    </div>
  );
}
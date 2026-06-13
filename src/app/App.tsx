import { useState } from 'react';
import { CollegeSelection } from './components/CollegeSelection';
import { PayrollDashboard } from './components/PayrollDashboard';
import { YearlyReport } from './components/YearlyReport';
import { College } from './types/payroll';
import { Toaster } from './components/ui/sonner';

type View = 'colleges' | 'dashboard' | 'yearly';

export default function App() {
  const [view, setView] = useState<View>('colleges');
  const [selectedCollege, setSelectedCollege] = useState<College | null>(null);
  const [dashboardYear, setDashboardYear] = useState(new Date().getFullYear());

  // ✅ Handle changing college selection and reset state cleanly
  const handleSelectCollege = (college: College) => {
    setSelectedCollege(college);
    setDashboardYear(new Date().getFullYear()); // Reset back to current year for new colleges
    setView('dashboard');
  };

  // ✅ Handle backing out of a college completely
  const handleBackToColleges = () => {
    setSelectedCollege(null);
    setView('colleges');
  };

  // ── YEARLY REPORT VIEW ───────────────────────────────────────────────────
  if (view === 'yearly' && selectedCollege) {
    return (
      <>
        <YearlyReport
          college={selectedCollege}
          year={dashboardYear}
          onBack={() => setView('dashboard')}
        />
        <Toaster />
      </>
    );
  }

  // ── DASHBOARD VIEW ───────────────────────────────────────────────────────
  if (view === 'dashboard' && selectedCollege) {
    return (
      <>
        <PayrollDashboard
          college={selectedCollege}
          currentYear={dashboardYear}
          onYearChange={setDashboardYear} // Added: Keeps main year state in sync with dropdown adjustments
          onBack={handleBackToColleges}
          onShowYearlyReport={() => setView('yearly')}
        />
        <Toaster />
      </>
    );
  }

  // ── COLLEGE SELECTION ────────────────────────────────────────────────────
  return (
    <>
      <CollegeSelection
        onSelectCollege={handleSelectCollege}
        onAddCollege={handleSelectCollege}
      />
      <Toaster />
    </>
  );
}
// src/app/components/RetireModal.tsx
// Shown when user clicks "Retire" on selected employees.
// Lets the user confirm the retirement effective month/year.
// From that month onwards the employee will be hidden in Live Data view.
// Historical saved payroll records are preserved.

import { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from './ui/dialog';
import { Button } from './ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { Label } from './ui/label';
import { UserMinus, AlertTriangle } from 'lucide-react';
import { Employee } from '../types/payroll';

interface RetireModalProps {
  isOpen: boolean;
  employees: Employee[];          // selected employees to retire
  currentMonth: number;           // 0-indexed current dashboard active month (0 = Jan, 11 = Dec)
  currentYear: number;
  onClose: () => void;
  onConfirm: (retiredMonth: number, retiredYear: number) => void;
  isLoading?: boolean;
}

const MONTH_NAMES = [
  'January','February','March','April','May','June',
  'July','August','September','October','November','December',
];

export function RetireModal({
  isOpen,
  employees,
  currentMonth,
  currentYear,
  onClose,
  onConfirm,
  isLoading = false,
}: RetireModalProps) {
  // Convert 0-indexed month system to human/backend 1-indexed system
  // Default logic: target the month immediately following the currently viewed payroll month
  const defaultRetireMonth = currentMonth === 11 ? 1 : currentMonth + 2; 
  const defaultRetireYear  = currentMonth === 11 ? currentYear + 1 : currentYear;

  const [retireMonth, setRetireMonth] = useState<number>(defaultRetireMonth);
  const [retireYear,  setRetireYear]  = useState<number>(defaultRetireYear);

  // Sync state correctly if the modal context changes while open
  useEffect(() => {
    if (isOpen) {
      setRetireMonth(currentMonth === 11 ? 1 : currentMonth + 2);
      setRetireYear(currentMonth === 11 ? currentYear + 1 : currentYear);
    }
  }, [isOpen, currentMonth, currentYear]);

  const years = Array.from({ length: 5 }, (_, i) => currentYear + i);

  const handleConfirm = () => {
    onConfirm(retireMonth, retireYear);
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md border-gray-200">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-amber-700">
            <UserMinus className="w-5 h-5" />
            Retire Employee{employees.length > 1 ? 's' : ''}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {/* Who is being retired */}
          <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 space-y-1">
            <p className="text-xs font-semibold text-amber-800 uppercase tracking-wide">
              {employees.length} employee{employees.length > 1 ? 's' : ''} selected:
            </p>
            {employees.slice(0, 5).map(e => (
              <p key={e.id} className="text-sm text-amber-900 font-medium">{e.name}</p>
            ))}
            {employees.length > 5 && (
              <p className="text-xs text-amber-600">…and {employees.length - 5} more</p>
            )}
          </div>

          {/* Warning */}
          <div className="flex gap-2 bg-orange-50 border border-orange-200 rounded-lg p-3">
            <AlertTriangle className="w-4 h-4 text-orange-500 shrink-0 mt-0.5" />
            <p className="text-xs text-orange-700">
              From the selected month onwards, this employee will <strong>not appear</strong> in
              Live Data. Their historical payroll records remain intact and viewable in Saved view.
              This action can be undone by editing the employee record.
            </p>
          </div>

          {/* Retire FROM month/year */}
          <div>
            <Label className="text-sm font-medium text-gray-700 mb-2 block">
              Retire effective from (first month they will NOT appear):
            </Label>
            <div className="flex gap-3">
              <div className="flex-1">
                <Select
                  value={String(retireMonth)}
                  onValueChange={v => setRetireMonth(parseInt(v))}
                >
                  <SelectTrigger className="border-gray-300 w-full">
                    <SelectValue placeholder="Select Month" />
                  </SelectTrigger>
                  <SelectContent>
                    {MONTH_NAMES.map((name, i) => (
                      <SelectItem key={i + 1} value={String(i + 1)}>{name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="w-28">
                <Select
                  value={String(retireYear)}
                  onValueChange={v => setRetireYear(parseInt(v))}
                >
                  <SelectTrigger className="border-gray-300 w-full">
                    <SelectValue placeholder="Select Year" />
                  </SelectTrigger>
                  <SelectContent>
                    {years.map(y => (
                      <SelectItem key={y} value={String(y)}>{y}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <p className="text-xs text-gray-500 mt-1.5">
              E.g. if ABC retires at end of June, select <strong>July</strong> — she will appear
              in June payroll but not in July onwards.
            </p>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} className="border-gray-300">
            Cancel
          </Button>
          <Button
            onClick={handleConfirm}
            disabled={isLoading || employees.length === 0}
            className="bg-amber-600 hover:bg-amber-700 text-white"
          >
            <UserMinus className="w-4 h-4 mr-2" />
            {isLoading ? 'Retiring…' : `Confirm Retirement`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
// src/app/components/ApplyPercentageModal.tsx
// FIXES:
// 1. useEffect dependency array now includes `type` and `currentPercents`
//    (previously missing → stale closure, showed wrong % after switching type)
// 2. currentPercents prop now required — modal shows live active percentages
// 3. All other logic preserved exactly.

import { useState, useEffect } from 'react';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from './ui/dialog';
import { Label } from './ui/label';
import { Input } from './ui/input';
import { Button } from './ui/button';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from './ui/select';
import { RadioGroup, RadioGroupItem } from './ui/radio-group';

interface LivePercents {
  da: number;
  hra: number;
  nps14: number;
  nps10: number;
}

interface ApplyPercentageModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApply: (type: 'DA' | 'HRA' | 'NPS', percentage: number, applyToAll: boolean) => void;
  selectedCount: number;
  currentPercents: LivePercents;
}

export function ApplyPercentageModal({
  isOpen,
  onClose,
  onApply,
  selectedCount,
  currentPercents,
}: ApplyPercentageModalProps) {
  const [type,    setType]    = useState<'DA' | 'HRA' | 'NPS'>('DA');
  const [applyTo, setApplyTo] = useState<'all' | 'selected'>('all');

  const defaultPctForType = (t: 'DA' | 'HRA' | 'NPS'): string => {
    if (t === 'DA')  return String(currentPercents.da);
    if (t === 'HRA') return String(currentPercents.hra);
    return String(currentPercents.nps14);
  };

  const [percentage, setPercentage] = useState<string>(defaultPctForType('DA'));

  // FIX: include `type` and `currentPercents` in deps so the displayed %
  // stays in sync when the user switches type or when percents change externally.
  useEffect(() => {
    if (isOpen) setPercentage(defaultPctForType(type));
  }, [isOpen, type, currentPercents.da, currentPercents.hra, currentPercents.nps14]);

  const handleTypeChange = (value: string) => {
    const t = value as 'DA' | 'HRA' | 'NPS';
    setType(t);
    setPercentage(defaultPctForType(t));
  };

  const handleApply = () => {
    const percentValue = parseFloat(percentage);
    if (isNaN(percentValue) || percentValue < 0 || percentValue > 100) {
      alert('Please enter a valid percentage between 0 and 100');
      return;
    }
    onApply(type, percentValue, applyTo === 'all');
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md border-gray-200">
        <DialogHeader>
          <DialogTitle className="text-gray-900">Apply Percentage</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="type" className="text-gray-700">Field Type</Label>
            <Select value={type} onValueChange={handleTypeChange}>
              <SelectTrigger id="type" className="border-gray-300">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="DA">DA — currently {currentPercents.da}%</SelectItem>
                <SelectItem value="HRA">HRA — currently {currentPercents.hra}%</SelectItem>
                <SelectItem value="NPS">NPS 14% — currently {currentPercents.nps14}%</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="percentage" className="text-gray-700">New Percentage</Label>
            <Input
              id="percentage"
              type="number"
              value={percentage}
              onChange={(e) => setPercentage(e.target.value)}
              placeholder="Enter percentage"
              min="0"
              max="100"
              step="0.01"
              className="border-gray-300"
            />
          </div>

          <div className="space-y-2">
            <Label className="text-gray-700">Apply To</Label>
            <RadioGroup
              value={applyTo}
              onValueChange={(value) => setApplyTo(value as 'all' | 'selected')}
            >
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="all" id="all" />
                <Label htmlFor="all" className="font-normal cursor-pointer text-gray-700">
                  All Employees
                </Label>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="selected" id="selected" />
                <Label htmlFor="selected" className="font-normal cursor-pointer text-gray-700">
                  Selected Employees ({selectedCount})
                </Label>
              </div>
            </RadioGroup>
          </div>
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={onClose}
            className="border-gray-300 hover:bg-gray-50"
          >
            Cancel
          </Button>
          <Button onClick={handleApply} className="bg-indigo-600 hover:bg-indigo-700">
            Apply
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
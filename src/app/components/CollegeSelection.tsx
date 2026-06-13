// src/app/components/CollegeSelection.tsx
import { useEffect, useState } from 'react';
import { Plus, GraduationCap, Building2 } from 'lucide-react';
import { Button } from './ui/button';
import { Card } from './ui/card';
import { collegesApi, type College } from '../../services/api';

interface CollegeSelectionProps {
  onSelectCollege: (college: College) => void;
  onAddCollege: (newCollege: College) => void;
}

export function CollegeSelection({ onSelectCollege, onAddCollege }: CollegeSelectionProps) {
  const [colleges, setColleges] = useState<College[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Modal state for adding a new college
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({ name: '', code: '' });
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    collegesApi.getAll()
      .then((data) => setColleges(data.map(c => ({ ...c, id: String(c.id) }))))
      .catch(() => setError('Failed to load colleges'))
      .finally(() => setLoading(false));
  }, []);

  const handleAddCollege = async () => {
    if (!form.name.trim() || !form.code.trim()) {
      setFormError('Both name and code are required');
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      const newCollege = await collegesApi.create(form);
      // Ensure id is string to match types/payroll.ts College interface
      const normalized = { ...newCollege, id: String(newCollege.id) };
      setColleges((prev) => [...prev, normalized]);
      setShowModal(false);
      setForm({ name: '', code: '' });
      onAddCollege(normalized);
    } catch (err: any) {
      setFormError(err.message ?? 'Failed to add college');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 p-8">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-10 text-center">
          <div className="flex items-center justify-center gap-3 mb-4">
            <div className="bg-gradient-to-br from-indigo-500/10 to-purple-500/10 p-4 rounded-lg border border-indigo-200/40">
              <GraduationCap className="w-9 h-9 text-indigo-600" strokeWidth={1.5} />
            </div>
          </div>
          <h1 className="text-3xl font-semibold text-gray-900 mb-2">
            College Payroll Management System
          </h1>
          <p className="text-gray-500 text-base">Select a college to manage payroll</p>
        </div>

        {/* Error */}
        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg text-red-600 text-sm text-center">
            {error}
          </div>
        )}

        {/* Loading */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {[1, 2, 3].map((i) => (
              <Card key={i} className="p-5 border border-gray-200/60 bg-white">
                <div className="animate-pulse flex items-start gap-4">
                  <div className="w-10 h-10 bg-gray-200 rounded-md" />
                  <div className="flex-1 space-y-2">
                    <div className="h-4 bg-gray-200 rounded w-3/4" />
                    <div className="h-3 bg-gray-200 rounded w-1/3" />
                  </div>
                </div>
              </Card>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {colleges.map((college) => (
              <Card
                key={college.id}
                className="group relative cursor-pointer hover:shadow-lg transition-all duration-200 border border-gray-200/60 bg-white hover:border-indigo-300/50"
                onClick={() => onSelectCollege(college)}
              >
                <div className="p-5 relative">
                  <div className="flex items-start gap-4">
                    <div className="bg-gradient-to-br from-indigo-500/10 to-purple-500/10 p-2.5 rounded-md border border-indigo-200/40">
                      <Building2 className="w-5 h-5 text-indigo-600" strokeWidth={1.5} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="text-sm font-medium text-gray-900 mb-1.5 leading-snug group-hover:text-indigo-600 transition-colors">
                        {college.name}
                      </h3>
                      <p className="text-xs text-gray-500 font-mono">{college.code}</p>
                    </div>
                  </div>
                </div>
              </Card>
            ))}

            {/* Add New College Card */}
            <Card
              className="group p-5 cursor-pointer hover:shadow-lg transition-all duration-200 border border-dashed border-gray-300 hover:border-indigo-400 bg-white flex items-center justify-center min-h-[100px]"
              onClick={() => setShowModal(true)}
            >
              <div className="text-center">
                <div className="mx-auto w-11 h-11 bg-gradient-to-br from-indigo-500/10 to-purple-500/10 rounded-lg flex items-center justify-center mb-2.5 group-hover:from-indigo-500/20 group-hover:to-purple-500/20 transition-all border border-indigo-200/40">
                  <Plus className="w-5 h-5 text-indigo-600" strokeWidth={2} />
                </div>
                <p className="font-medium text-sm text-gray-700 group-hover:text-indigo-600 transition-colors">
                  Add New College
                </p>
              </div>
            </Card>
          </div>
        )}
      </div>

      {/* Add College Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md mx-4 p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Add New College</h2>

            {formError && (
              <p className="mb-3 text-sm text-red-600 bg-red-50 border border-red-200 rounded-md p-2">
                {formError}
              </p>
            )}

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  College Name
                </label>
                <input
                  type="text"
                  className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  placeholder="e.g. Engineering College"
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  College Code
                </label>
                <input
                  type="text"
                  className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  placeholder="e.g. ENG-001"
                  value={form.code}
                  onChange={(e) => setForm((f) => ({ ...f, code: e.target.value }))}
                />
              </div>
            </div>

            <div className="flex justify-end gap-3 mt-6">
              <Button
                variant="outline"
                onClick={() => { setShowModal(false); setFormError(null); setForm({ name: '', code: '' }); }}
                disabled={saving}
              >
                Cancel
              </Button>
              <Button
                onClick={handleAddCollege}
                disabled={saving}
                className="bg-indigo-600 hover:bg-indigo-700 text-white"
              >
                {saving ? 'Adding...' : 'Add College'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
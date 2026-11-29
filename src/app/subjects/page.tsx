'use client';

import React, { useState, useEffect } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { DataTable, Column } from '@/components/ui/DataTable';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Modal } from '@/components/ui/Modal';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { BookOpen, Plus, Edit2, Trash2 } from 'lucide-react';

export default function SubjectsPage() {
  const [activeTab, setActiveTab] = useState<'internship' | 'college'>('internship');

  // Internship Subjects
  const [internshipSubjects, setInternshipSubjects] = useState<any[]>([]);
  const [iLoading, setILoading] = useState(true);
  const [iModalOpen, setIModalOpen] = useState(false);
  const [editingI, setEditingI] = useState<any | null>(null);
  const [iName, setIName] = useState('');
  const [iDesc, setIDesc] = useState('');
  const [iStatus, setIStatus] = useState<'ACTIVE' | 'INACTIVE'>('ACTIVE');
  const [iDelete, setIDelete] = useState<any | null>(null);

  // College Subjects
  const [collegeSubjects, setCollegeSubjects] = useState<any[]>([]);
  const [colleges, setColleges] = useState<any[]>([]);
  const [cLoading, setCLoading] = useState(true);
  const [cModalOpen, setCModalOpen] = useState(false);
  const [editingC, setEditingC] = useState<any | null>(null);
  const [cName, setCName] = useState('');
  const [cCode, setCCode] = useState('');
  const [cCollegeId, setCCollegeId] = useState('');
  const [cStatus, setCStatus] = useState<'ACTIVE' | 'INACTIVE'>('ACTIVE');
  const [cDelete, setCDelete] = useState<any | null>(null);

  const fetchInternshipSubjects = async () => {
    setILoading(true);
    try {
      const res = await fetch('/api/internship-subjects');
      const data = await res.json();
      if (data.success) setInternshipSubjects(data.data);
    } finally {
      setILoading(false);
    }
  };

  const fetchCollegeSubjects = async () => {
    setCLoading(true);
    try {
      const res = await fetch('/api/college-subjects');
      const data = await res.json();
      if (data.success) setCollegeSubjects(data.data);
    } finally {
      setCLoading(false);
    }
  };

  useEffect(() => {
    fetchInternshipSubjects();
    fetchCollegeSubjects();

    async function loadColleges() {
      const res = await fetch('/api/colleges?activeOnly=true');
      const data = await res.json();
      if (data.success) setColleges(data.data);
    }
    loadColleges();
  }, []);

  // Save Internship Subject
  const handleSaveInternship = async (e: React.FormEvent) => {
    e.preventDefault();
    const url = editingI ? `/api/internship-subjects/${editingI.id}` : '/api/internship-subjects';
    const method = editingI ? 'PUT' : 'POST';

    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: iName, description: iDesc, status: iStatus }),
    });
    const data = await res.json();
    if (data.success) {
      setIModalOpen(false);
      fetchInternshipSubjects();
    } else {
      alert(data.message);
    }
  };

  // Delete Internship Subject
  const handleDeleteInternship = async () => {
    if (!iDelete) return;
    const res = await fetch(`/api/internship-subjects/${iDelete.id}`, { method: 'DELETE' });
    const data = await res.json();
    if (data.success) {
      setIDelete(null);
      fetchInternshipSubjects();
    } else {
      alert(data.message);
    }
  };

  // Save College Subject
  const handleSaveCollege = async (e: React.FormEvent) => {
    e.preventDefault();
    const url = editingC ? `/api/college-subjects/${editingC.id}` : '/api/college-subjects';
    const method = editingC ? 'PUT' : 'POST';

    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: cName,
        code: cCode,
        collegeId: cCollegeId || null,
        status: cStatus,
      }),
    });
    const data = await res.json();
    if (data.success) {
      setCModalOpen(false);
      fetchCollegeSubjects();
    } else {
      alert(data.message);
    }
  };

  // Delete College Subject
  const handleDeleteCollege = async () => {
    if (!cDelete) return;
    const res = await fetch(`/api/college-subjects/${cDelete.id}`, { method: 'DELETE' });
    const data = await res.json();
    if (data.success) {
      setCDelete(null);
      fetchCollegeSubjects();
    } else {
      alert(data.message);
    }
  };

  const internshipColumns: Column<any>[] = [
    {
      header: 'Internship Subject Domain',
      accessorKey: 'name',
      cell: (row) => (
        <div>
          <span className="font-bold text-slate-900 block">{row.name}</span>
          <span className="text-xs text-slate-500">{row.description || 'No description provided'}</span>
        </div>
      ),
    },
    {
      header: 'Students Enrolled',
      cell: (row) => <span className="font-semibold text-slate-800">{row._count?.students || 0}</span>,
    },
    {
      header: 'Assignments',
      cell: (row) => <span className="text-slate-600">{row._count?.assignments || 0}</span>,
    },
    {
      header: 'Status',
      cell: (row) => <StatusBadge status={row.status} size="sm" />,
    },
    {
      header: 'Actions',
      cell: (row) => (
        <div className="flex items-center gap-1">
          <button
            onClick={() => {
              setEditingI(row);
              setIName(row.name);
              setIDesc(row.description || '');
              setIStatus(row.status);
              setIModalOpen(true);
            }}
            className="p-1.5 text-slate-500 hover:text-blue-600 rounded-lg hover:bg-slate-100"
          >
            <Edit2 className="w-4 h-4" />
          </button>
          <button
            onClick={() => setIDelete(row)}
            className="p-1.5 text-slate-500 hover:text-rose-600 rounded-lg hover:bg-slate-100"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      ),
    },
  ];

  const collegeColumns: Column<any>[] = [
    {
      header: 'Subject / Branch',
      accessorKey: 'name',
      cell: (row) => (
        <div>
          <span className="font-bold text-slate-900 block">{row.name}</span>
          {row.code && <span className="text-xs font-mono text-blue-700">{row.code}</span>}
        </div>
      ),
    },
    {
      header: 'Affiliated College',
      cell: (row) => (
        <span className="text-xs font-medium text-slate-700">
          {row.college ? row.college.name : 'Universal (Available to all colleges)'}
        </span>
      ),
    },
    {
      header: 'Enrolled Students',
      cell: (row) => <span className="font-semibold text-slate-800">{row._count?.students || 0}</span>,
    },
    {
      header: 'Status',
      cell: (row) => <StatusBadge status={row.status} size="sm" />,
    },
    {
      header: 'Actions',
      cell: (row) => (
        <div className="flex items-center gap-1">
          <button
            onClick={() => {
              setEditingC(row);
              setCName(row.name);
              setCCode(row.code || '');
              setCCollegeId(row.collegeId || '');
              setCStatus(row.status);
              setCModalOpen(true);
            }}
            className="p-1.5 text-slate-500 hover:text-blue-600 rounded-lg hover:bg-slate-100"
          >
            <Edit2 className="w-4 h-4" />
          </button>
          <button
            onClick={() => setCDelete(row)}
            className="p-1.5 text-slate-500 hover:text-rose-600 rounded-lg hover:bg-slate-100"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-slate-900 tracking-tight">Subject & Department Management</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Manage VisionX internship curriculum tracks and college departments/degree branches
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              if (activeTab === 'internship') {
                setEditingI(null);
                setIName('');
                setIDesc('');
                setIStatus('ACTIVE');
                setIModalOpen(true);
              } else {
                setEditingC(null);
                setCName('');
                setCCode('');
                setCCollegeId('');
                setCStatus('ACTIVE');
                setCModalOpen(true);
              }
            }}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-sm transition-colors"
          >
            <Plus className="w-4 h-4" />
            {activeTab === 'internship' ? 'Add Internship Subject' : 'Add College Department'}
          </button>
        </div>

        {/* Tab Toggle */}
        <div className="flex border-b border-slate-200 gap-4 text-xs font-semibold">
          <button
            onClick={() => setActiveTab('internship')}
            className={`py-3 border-b-2 font-medium transition-colors ${
              activeTab === 'internship'
                ? 'border-blue-600 text-blue-700 font-bold'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            Internship Subjects ({internshipSubjects.length})
          </button>
          <button
            onClick={() => setActiveTab('college')}
            className={`py-3 border-b-2 font-medium transition-colors ${
              activeTab === 'college'
                ? 'border-blue-600 text-blue-700 font-bold'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            College Departments ({collegeSubjects.length})
          </button>
        </div>

        {activeTab === 'internship' ? (
          <DataTable columns={internshipColumns} data={internshipSubjects} loading={iLoading} />
        ) : (
          <DataTable columns={collegeColumns} data={collegeSubjects} loading={cLoading} />
        )}

        {/* Internship Modal */}
        <Modal
          isOpen={iModalOpen}
          onClose={() => setIModalOpen(false)}
          title={editingI ? 'Edit Internship Subject' : 'Add Internship Subject'}
        >
          <form onSubmit={handleSaveInternship} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                Subject Name <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Python & AI Development"
                value={iName}
                onChange={(e) => setIName(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                Description
              </label>
              <textarea
                rows={3}
                placeholder="Curriculum overview and objectives..."
                value={iDesc}
                onChange={(e) => setIDesc(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                Status
              </label>
              <select
                value={iStatus}
                onChange={(e) => setIStatus(e.target.value as any)}
                className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg"
              >
                <option value="ACTIVE">ACTIVE</option>
                <option value="INACTIVE">INACTIVE</option>
              </select>
            </div>

            <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIModalOpen(false)}
                className="px-4 py-2 text-xs font-medium text-slate-600 bg-white border border-slate-200 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-sm"
              >
                Save
              </button>
            </div>
          </form>
        </Modal>

        {/* College Subject Modal */}
        <Modal
          isOpen={cModalOpen}
          onClose={() => setCModalOpen(false)}
          title={editingC ? 'Edit College Department' : 'Add College Department'}
        >
          <form onSubmit={handleSaveCollege} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                Subject / Department Name <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Computer Science & Engineering"
                value={cName}
                onChange={(e) => setCName(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Code
                </label>
                <input
                  type="text"
                  placeholder="e.g. CSE"
                  value={cCode}
                  onChange={(e) => setCCode(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 uppercase"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Status
                </label>
                <select
                  value={cStatus}
                  onChange={(e) => setCStatus(e.target.value as any)}
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg"
                >
                  <option value="ACTIVE">ACTIVE</option>
                  <option value="INACTIVE">INACTIVE</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                College Association (Optional)
              </label>
              <select
                value={cCollegeId}
                onChange={(e) => setCCollegeId(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg"
              >
                <option value="">Universal (Available across all colleges)</option>
                {colleges.map((col) => (
                  <option key={col.id} value={col.id}>
                    {col.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCModalOpen(false)}
                className="px-4 py-2 text-xs font-medium text-slate-600 bg-white border border-slate-200 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-sm"
              >
                Save
              </button>
            </div>
          </form>
        </Modal>

        {/* Delete Dialogs */}
        <ConfirmDialog
          isOpen={!!iDelete}
          onClose={() => setIDelete(null)}
          onConfirm={handleDeleteInternship}
          title="Delete Internship Subject"
          message={`Are you sure you want to delete ${iDelete?.name}?`}
        />

        <ConfirmDialog
          isOpen={!!cDelete}
          onClose={() => setCDelete(null)}
          onConfirm={handleDeleteCollege}
          title="Delete College Subject"
          message={`Are you sure you want to delete ${cDelete?.name}?`}
        />
      </div>
    </DashboardLayout>
  );
}

'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { useAuth } from '@/context/AuthContext';
import { DataTable, Column } from '@/components/ui/DataTable';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Modal } from '@/components/ui/Modal';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import {
  UserPlus,
  Eye,
  KeyRound,
  Trash2,
  Edit2,
  CheckCircle,
  FileSpreadsheet,
} from 'lucide-react';
import { format } from 'date-fns';

export default function StudentsPage() {
  const { user } = useAuth();
  const [students, setStudents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [collegeFilter, setCollegeFilter] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ page: 1, pageSize: 10, total: 0, totalPages: 1 });

  // Dropdown options for filter & create
  const [colleges, setColleges] = useState<any[]>([]);
  const [internshipSubjects, setInternshipSubjects] = useState<any[]>([]);

  // Modals state
  const [resetModalStudent, setResetModalStudent] = useState<any | null>(null);
  const [tempPassword, setTempPassword] = useState('VisionX@' + Math.floor(1000 + Math.random() * 9000));
  const [resetLoading, setResetLoading] = useState(false);
  const [resetSuccess, setResetSuccess] = useState('');

  const [deleteStudent, setDeleteStudent] = useState<any | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  // Fetch student list
  const fetchStudents = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        pageSize: '10',
        search,
      });
      if (collegeFilter) params.append('collegeId', collegeFilter);
      if (subjectFilter) params.append('internshipSubjectId', subjectFilter);
      if (statusFilter) params.append('status', statusFilter);

      const res = await fetch(`/api/students?${params.toString()}`);
      const data = await res.json();
      if (data.success) {
        setStudents(data.data);
        if (data.pagination) setPagination(data.pagination);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStudents();
  }, [page, search, collegeFilter, subjectFilter, statusFilter]);

  // Load colleges & subjects for filters
  useEffect(() => {
    async function loadOptions() {
      try {
        const [cRes, sRes] = await Promise.all([
          fetch('/api/colleges?activeOnly=true'),
          fetch('/api/internship-subjects?activeOnly=true'),
        ]);
        const [cData, sData] = await Promise.all([cRes.json(), sRes.json()]);
        if (cData.success) setColleges(cData.data);
        if (sData.success) setInternshipSubjects(sData.data);
      } catch (e) {
        console.error(e);
      }
    }
    loadOptions();
  }, []);

  const handleResetPassword = async () => {
    if (!resetModalStudent) return;
    setResetLoading(true);
    setResetSuccess('');
    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentId: resetModalStudent.id,
          newPassword: tempPassword,
          forceReset: true,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setResetSuccess(data.message);
      }
    } catch {
      alert('Failed to reset password');
    } finally {
      setResetLoading(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteStudent) return;
    setDeleteLoading(true);
    try {
      const res = await fetch(`/api/students/${deleteStudent.id}`, { method: 'DELETE' });
      const data = await res.json();
      if (data.success) {
        setDeleteStudent(null);
        fetchStudents();
      } else {
        alert(data.message);
      }
    } catch {
      alert('Delete failed');
    } finally {
      setDeleteLoading(false);
    }
  };

  const isAdmin = user?.role === 'SUPER_ADMIN' || user?.role === 'ADMIN';
  const isViewOnly = user?.role === 'COLLEGE' || user?.role === 'COLLEGE_TEACHER';

  const columns: Column<any>[] = [
    {
      header: 'Student Name',
      cell: (row) => (
        <div>
          <Link
            href={`/students/${row.id}`}
            className="font-bold text-slate-900 hover:text-blue-600 transition-colors"
          >
            {row.name}
          </Link>
          <p className="text-[11px] text-slate-400">{row.user.email}</p>
        </div>
      ),
    },
    {
      header: 'University ID',
      accessorKey: 'universityId',
      cell: (row) => <span className="font-mono text-xs font-semibold text-blue-600">{row.universityId}</span>,
    },
    {
      header: 'College & Dept',
      cell: (row) => (
        <div>
          <span className="block text-slate-800 font-medium truncate max-w-44" title={row.college.name}>
            {row.college.name}
          </span>
          <span className="text-[11px] text-slate-500">{row.collegeSubject.name}</span>
        </div>
      ),
    },
    {
      header: 'Internship Subject',
      cell: (row) => (
        <span className="font-medium text-slate-700">{row.internshipSubject.name}</span>
      ),
    },
    {
      header: 'Duration',
      cell: (row) => (
        <span className="text-xs text-slate-600 font-semibold">
          {row.durationValue} {row.durationType}
        </span>
      ),
    },
    {
      header: 'Status',
      cell: (row) => <StatusBadge status={row.status} size="sm" />,
    },
    {
      header: 'Attendance',
      cell: (row) => (
        <span
          className={`font-semibold text-xs ${
            row.attendancePercentage >= 80 ? 'text-emerald-600' : 'text-amber-600'
          }`}
        >
          {row.attendancePercentage}%
        </span>
      ),
    },
    {
      header: 'Progress',
      cell: (row) => (
        <div className="w-20">
          <div className="flex justify-between text-[10px] text-slate-500 font-bold mb-0.5">
            <span>{row.overallProgress}%</span>
          </div>
          <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-blue-600 rounded-full"
              style={{ width: `${row.overallProgress}%` }}
            />
          </div>
        </div>
      ),
    },
    {
      header: 'Actions',
      cell: (row) => (
        <div className="flex items-center gap-1">
          <Link
            href={`/students/${row.id}`}
            className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50 transition-colors"
            title="View Student Profile"
          >
            <Eye className="w-4 h-4" />
          </Link>

          {isAdmin && (
            <>
              <button
                type="button"
                onClick={() => {
                  setResetModalStudent(row);
                  setTempPassword('VisionX@' + Math.floor(1000 + Math.random() * 9000));
                  setResetSuccess('');
                }}
                className="p-1.5 rounded-lg text-slate-500 hover:text-amber-600 hover:bg-amber-50 transition-colors"
                title="Reset Password"
              >
                <KeyRound className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => setDeleteStudent(row)}
                className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                title="Deactivate / Delete"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </>
          )}
        </div>
      ),
    },
  ];

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-slate-900 tracking-tight">Student Management</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Browse enrolled students, review progress, track attendance, and manage student accounts
            </p>
          </div>

          {isAdmin && (
            <Link
              href="/register"
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-sm transition-colors"
            >
              <UserPlus className="w-4 h-4" />
              Create / Enroll Student
            </Link>
          )}
        </div>

        {/* Data Table */}
        <DataTable
          columns={columns}
          data={students}
          loading={loading}
          searchPlaceholder="Search by name, university ID or email..."
          searchValue={search}
          onSearchChange={setSearch}
          filters={
            <>
              {isViewOnly ? (
                <div className="text-xs bg-blue-600 text-blue-600 border border-blue-200 rounded-lg px-2.5 py-1.5 font-bold flex items-center gap-1.5">
                  <span>🏛️ {user?.collegeName || 'Assigned College'}</span>
                </div>
              ) : (
                <select
                  value={collegeFilter}
                  onChange={(e) => setCollegeFilter(e.target.value)}
                  className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-2 font-medium focus:outline-none"
                >
                  <option value="">All Colleges</option>
                  {colleges.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              )}

              <select
                value={subjectFilter}
                onChange={(e) => setSubjectFilter(e.target.value)}
                className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-2 font-medium focus:outline-none"
              >
                <option value="">All Subjects</option>
                {internshipSubjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-2 font-medium focus:outline-none"
              >
                <option value="">All Statuses</option>
                <option value="ACTIVE">ACTIVE</option>
                <option value="COMPLETED">COMPLETED</option>
                <option value="INACTIVE">INACTIVE</option>
                <option value="SUSPENDED">SUSPENDED</option>
              </select>
            </>
          }
          pagination={{
            page: pagination.page,
            pageSize: pagination.pageSize,
            total: pagination.total,
            totalPages: pagination.totalPages,
            onPageChange: (newPage) => setPage(newPage),
          }}
        />

        {/* Reset Password Modal */}
        <Modal
          isOpen={!!resetModalStudent}
          onClose={() => setResetModalStudent(null)}
          title={`Reset Student Password`}
          description={`Generate temporary login password for ${resetModalStudent?.name} (${resetModalStudent?.universityId})`}
          maxWidth="md"
        >
          <div className="space-y-4">
            {resetSuccess ? (
              <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs rounded-xl flex items-start gap-2">
                <CheckCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">{resetSuccess}</p>
                  <p className="mt-1">
                    Temporary Password:{' '}
                    <span className="font-mono font-bold bg-white px-2 py-0.5 border border-emerald-300 rounded">
                      {tempPassword}
                    </span>
                  </p>
                  <p className="text-[11px] text-emerald-600 mt-1">
                    Student will be prompted to choose a new password upon login.
                  </p>
                </div>
              </div>
            ) : (
              <>
                <p className="text-xs text-slate-600">
                  Per security regulations, student passwords cannot be retrieved or viewed. Setting a
                  temporary password will immediately update their hashed credentials and flag their
                  account to require a password update upon sign in.
                </p>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Temporary Password
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={tempPassword}
                      onChange={(e) => setTempPassword(e.target.value)}
                      className="flex-1 px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-blue-500500/20"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setTempPassword('VisionX@' + Math.floor(1000 + Math.random() * 9000))
                      }
                      className="px-3 py-2 text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg transition-colors"
                    >
                      Regenerate
                    </button>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setResetModalStudent(null)}
                    className="px-4 py-2 text-xs font-medium text-slate-600 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleResetPassword}
                    disabled={resetLoading}
                    className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-sm disabled:opacity-50"
                  >
                    {resetLoading ? 'Updating...' : 'Set Temporary Password'}
                  </button>
                </div>
              </>
            )}
          </div>
        </Modal>

        {/* Delete Confirmation Dialog */}
        <ConfirmDialog
          isOpen={!!deleteStudent}
          onClose={() => setDeleteStudent(null)}
          onConfirm={handleDeleteConfirm}
          title="Deactivate Student Account"
          message={`Are you sure you want to deactivate ${deleteStudent?.name} (${deleteStudent?.universityId})? Their records will be soft-deleted and login will be suspended.`}
          confirmLabel="Deactivate"
          loading={deleteLoading}
        />
      </div>
    </DashboardLayout>
  );
}

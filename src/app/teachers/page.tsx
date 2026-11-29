'use client';

import React, { useState, useEffect } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { useAuth } from '@/context/AuthContext';
import { DataTable, Column } from '@/components/ui/DataTable';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Modal } from '@/components/ui/Modal';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import {
  UserPlus,
  Edit2,
  Trash2,
  Users,
  BookOpen,
  KeyRound,
  Building2,
  GraduationCap,
  Copy,
  Check,
  Lock,
  Eye,
} from 'lucide-react';

export default function TeachersPage() {
  const { user } = useAuth();
  const [teachers, setTeachers] = useState<any[]>([]);
  const [colleges, setColleges] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedCollegeFilter, setSelectedCollegeFilter] = useState('');

  // Create Modal state
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [collegeId, setCollegeId] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('Teacher@123');
  const [phone, setPhone] = useState('');
  const [department, setDepartment] = useState('');
  const [collegeDepartments, setCollegeDepartments] = useState<any[]>([]);
  const [selectedSubjectIds, setSelectedSubjectIds] = useState<string[]>([]);
  const [createLoading, setCreateLoading] = useState(false);
  const [createError, setCreateError] = useState('');

  // Edit Teacher Modal state
  const [editingTeacher, setEditingTeacher] = useState<any | null>(null);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editDepartment, setEditDepartment] = useState('');
  const [editCollegeId, setEditCollegeId] = useState('');
  const [editCollegeDepartments, setEditCollegeDepartments] = useState<any[]>([]);
  const [editStatus, setEditStatus] = useState<'ACTIVE' | 'INACTIVE'>('ACTIVE');
  const [editLoading, setEditLoading] = useState(false);

  // Assign Modal
  const [assignTeacher, setAssignTeacher] = useState<any | null>(null);
  const [assignSubjectIds, setAssignSubjectIds] = useState<string[]>([]);
  const [assignStudentIds, setAssignStudentIds] = useState<string[]>([]);
  const [allStudents, setAllStudents] = useState<any[]>([]);
  const [internshipSubjects, setInternshipSubjects] = useState<any[]>([]);
  const [assignLoading, setAssignLoading] = useState(false);

  // Reset Password Modal
  const [resetModalTeacher, setResetModalTeacher] = useState<any | null>(null);
  const [tempPassword, setTempPassword] = useState('Teacher@' + Math.floor(1000 + Math.random() * 9000));
  const [resetLoading, setResetLoading] = useState(false);
  const [resetError, setResetError] = useState('');
  const [successTempPassword, setSuccessTempPassword] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // Delete Dialog
  const [deleteTeacher, setDeleteTeacher] = useState<any | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const isAdmin = user?.role === 'SUPER_ADMIN' || user?.role === 'ADMIN';
  const isViewOnly = user?.role === 'COLLEGE' || user?.role === 'COLLEGE_TEACHER';

  const fetchTeachers = async () => {
    setLoading(true);
    try {
      const url = selectedCollegeFilter
        ? `/api/teachers?collegeId=${selectedCollegeFilter}`
        : '/api/teachers';
      const res = await fetch(url);
      const data = await res.json();
      if (data.success) {
        setTeachers(data.data || []);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTeachers();
  }, [selectedCollegeFilter]);

  useEffect(() => {
    async function loadAuxData() {
      try {
        const [cRes, sRes, stRes] = await Promise.all([
          fetch('/api/auth/active-colleges'),
          fetch('/api/internship-subjects?activeOnly=true'),
          fetch('/api/students?pageSize=100'),
        ]);
        const [cData, sData, stData] = await Promise.all([cRes.json(), sRes.json(), stRes.json()]);
        if (cData.success) setColleges(cData.data || []);
        if (sData.success) setInternshipSubjects(sData.data || []);
        if (stData.success) setAllStudents(stData.data || []);
      } catch (err) {
        console.error(err);
      }
    }
    loadAuxData();
  }, []);

  // Fetch departments for Create Modal when collegeId changes
  useEffect(() => {
    if (!collegeId) {
      setCollegeDepartments([]);
      return;
    }
    async function loadDepts() {
      try {
        const res = await fetch(`/api/college-subjects?collegeId=${collegeId}&activeOnly=true`);
        const data = await res.json();
        if (data.success) setCollegeDepartments(data.data || []);
      } catch (e) {
        console.error(e);
      }
    }
    loadDepts();
  }, [collegeId]);

  // Fetch departments for Edit Modal when editCollegeId changes
  useEffect(() => {
    if (!editCollegeId) {
      setEditCollegeDepartments([]);
      return;
    }
    async function loadEditDepts() {
      try {
        const res = await fetch(`/api/college-subjects?collegeId=${editCollegeId}&activeOnly=true`);
        const data = await res.json();
        if (data.success) setEditCollegeDepartments(data.data || []);
      } catch (e) {
        console.error(e);
      }
    }
    loadEditDepts();
  }, [editCollegeId]);

  const handleOpenCreateModal = () => {
    setName('');
    setEmail('');
    setCollegeId(colleges[0]?.id || '');
    setUsername('');
    setPassword('Teacher@123');
    setPhone('');
    setDepartment('');
    setSelectedSubjectIds([]);
    setCreateError('');
    setCreateModalOpen(true);
  };

  const handleCreateTeacher = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError('');
    setCreateLoading(true);

    try {
      const res = await fetch('/api/teachers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          email,
          collegeId,
          username: username || undefined,
          password,
          phone,
          department,
          subjectIds: selectedSubjectIds,
        }),
      });
      const data = await res.json();
      if (!data.success) {
        setCreateError(data.message || 'Failed to create teacher');
      } else {
        setCreateModalOpen(false);
        fetchTeachers();
      }
    } catch {
      setCreateError('An error occurred while creating teacher');
    } finally {
      setCreateLoading(false);
    }
  };

  const handleOpenEdit = (t: any) => {
    setEditingTeacher(t);
    setEditName(t.name);
    setEditPhone(t.phone || '');
    setEditDepartment(t.department || '');
    setEditCollegeId(t.collegeId || '');
    setEditStatus(t.status || 'ACTIVE');
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTeacher) return;
    setEditLoading(true);

    try {
      const res = await fetch(`/api/teachers/${editingTeacher.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: editName,
          phone: editPhone || undefined,
          department: editDepartment || undefined,
          collegeId: editCollegeId || undefined,
          status: editStatus,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setEditingTeacher(null);
        fetchTeachers();
      } else {
        alert(data.message);
      }
    } catch {
      alert('Failed to update teacher');
    } finally {
      setEditLoading(false);
    }
  };

  const handleOpenAssignModal = (teacher: any) => {
    setAssignTeacher(teacher);
    setAssignSubjectIds(teacher.assignedSubjects?.map((s: any) => s.internshipSubject.id) || []);
    setAssignStudentIds(teacher.assignedStudents?.map((s: any) => s.student.id) || []);
  };

  const handleSaveAssignments = async () => {
    if (!assignTeacher) return;
    setAssignLoading(true);
    try {
      const res = await fetch(`/api/teachers/${assignTeacher.id}/assignments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentIds: assignStudentIds,
          subjectIds: assignSubjectIds,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setAssignTeacher(null);
        fetchTeachers();
      } else {
        alert(data.message);
      }
    } catch {
      alert('Failed to save assignments');
    } finally {
      setAssignLoading(false);
    }
  };

  const handleOpenResetPassword = (t: any) => {
    setResetModalTeacher(t);
    setTempPassword('Teacher@' + Math.floor(1000 + Math.random() * 9000));
    setResetError('');
    setSuccessTempPassword(null);
  };

  const handleExecuteResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetModalTeacher?.user?.id) return;

    setResetError('');
    setResetLoading(true);

    try {
      const res = await fetch('/api/credentials', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: resetModalTeacher.user.id,
          newPassword: tempPassword,
          forceChange: true,
        }),
      });
      const data = await res.json();

      if (!data.success) {
        setResetError(data.message || 'Failed to reset password');
      } else {
        setSuccessTempPassword(tempPassword);
        fetchTeachers();
      }
    } catch {
      setResetError('An error occurred during password reset');
    } finally {
      setResetLoading(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTeacher) return;
    setDeleteLoading(true);
    try {
      const res = await fetch(`/api/teachers/${deleteTeacher.id}`, { method: 'DELETE' });
      const data = await res.json();
      if (data.success) {
        setDeleteTeacher(null);
        fetchTeachers();
      } else {
        alert(data.message);
      }
    } catch {
      alert('Failed to delete teacher');
    } finally {
      setDeleteLoading(false);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const filteredTeachers = teachers.filter((t) =>
    search
      ? t.name.toLowerCase().includes(search.toLowerCase()) ||
        (t.user?.email && t.user.email.toLowerCase().includes(search.toLowerCase())) ||
        (t.user?.username && t.user.username.toLowerCase().includes(search.toLowerCase())) ||
        (t.college?.name && t.college.name.toLowerCase().includes(search.toLowerCase()))
      : true
  );

  const columns: Column<any>[] = [
    {
      header: 'Teacher Name',
      cell: (row) => (
        <div>
          <span className="font-bold text-slate-900 block">{row.name}</span>
          <span className="text-xs text-slate-500">{row.user?.email || '-'}</span>
          {row.phone && <span className="text-[10px] text-slate-400 block">{row.phone}</span>}
        </div>
      ),
    },
    {
      header: 'College',
      cell: (row) => (
        <div>
          <span className="font-semibold text-slate-800 text-xs block">
            {row.college?.name || 'Unassigned'}
          </span>
          {row.college?.code && (
            <span className="text-[10px] font-mono text-blue-700 bg-blue-50 px-1 rounded">
              {row.college.code}
            </span>
          )}
        </div>
      ),
    },
    {
      header: 'Username',
      cell: (row) => (
        <span className="font-mono text-xs font-bold text-blue-600">
          {row.user?.username || '-'}
        </span>
      ),
    },
    {
      header: 'Department',
      accessorKey: 'department',
      cell: (row) => <span className="text-slate-700 font-medium text-xs">{row.department || 'General'}</span>,
    },
    {
      header: 'Assigned Students',
      cell: (row) => (
        <span className="font-bold text-slate-800 text-xs flex items-center gap-1">
          <Users className="w-3.5 h-3.5 text-blue-600" />
          {row.assignedStudents?.length || 0}
        </span>
      ),
    },
    {
      header: 'Status',
      cell: (row) => <StatusBadge status={row.status} size="sm" />,
    },
    ...(isAdmin
      ? [
          {
            header: 'Actions',
            cell: (row: any) => (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => handleOpenResetPassword(row)}
                  className="p-1.5 text-slate-500 hover:text-amber-600 rounded-lg hover:bg-amber-50 transition-colors"
                  title="Reset Password"
                >
                  <KeyRound className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleOpenAssignModal(row)}
                  className="px-2 py-1 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors"
                  title="Assign Cohort"
                >
                  Cohort
                </button>
                <button
                  type="button"
                  onClick={() => handleOpenEdit(row)}
                  className="p-1.5 text-slate-500 hover:text-blue-600 rounded-lg hover:bg-slate-100 transition-colors"
                  title="Edit Teacher"
                >
                  <Edit2 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteTeacher(row)}
                  className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg transition-colors"
                  title="Deactivate"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ),
          },
        ]
      : []),
  ];

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
              <GraduationCap className="w-5 h-5 text-blue-600" />
              {isViewOnly ? 'College Faculty & Teachers' : 'College Teacher Management'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {isViewOnly
                ? `Authorized faculty roster for ${user?.collegeName || 'your college'}. (View-Only Mode)`
                : 'Create teacher accounts, link to specific colleges, assign subject domains, and manage cohorts.'}
            </p>
          </div>

          {isAdmin && (
            <button
              type="button"
              onClick={handleOpenCreateModal}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-sm transition-colors"
            >
              <UserPlus className="w-4 h-4" />
              Add College Teacher
            </button>
          )}
        </div>

        {/* View-Only Alert for College */}
        {isViewOnly && (
          <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-200200/80 text-blue-600 text-xs flex items-center gap-2.5">
            <Eye className="w-4 h-4 text-blue-600 flex-shrink-0" />
            <p>
              You are viewing the teachers assigned to <strong>{user?.collegeName || 'your college'}</strong>. As a view-only user, teacher modification and credential management are restricted to the ERP Administrator.
            </p>
          </div>
        )}

        {/* Filter Toolbar for Admin */}
        {isAdmin && colleges.length > 0 && (
          <div className="flex items-center gap-2">
            <label className="text-xs font-bold text-slate-600">Filter by College:</label>
            <select
              value={selectedCollegeFilter}
              onChange={(e) => setSelectedCollegeFilter(e.target.value)}
              className="px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500500/20 font-medium"
            >
              <option value="">All Colleges ({colleges.length})</option>
              {colleges.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} {c.code ? `(${c.code})` : ''}
                </option>
              ))}
            </select>
          </div>
        )}

        <DataTable
          columns={columns}
          data={filteredTeachers}
          loading={loading}
          searchPlaceholder="Search teachers by name, username, or college..."
          searchValue={search}
          onSearchChange={setSearch}
        />

        {/* Create Teacher Modal */}
        <Modal
          isOpen={createModalOpen}
          onClose={() => setCreateModalOpen(false)}
          title="Create College Teacher Account"
          description="Provision a new teacher account assigned to a specific college."
          maxWidth="xl"
        >
          <form onSubmit={handleCreateTeacher} className="space-y-4">
            {createError && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl font-medium">
                {createError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Assign to College <span className="text-rose-500">*</span>
                </label>
                <select
                  required
                  value={collegeId}
                  onChange={(e) => setCollegeId(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500500/20 font-medium"
                >
                  <option value="">-- Select Partner College --</option>
                  {colleges.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} {c.code ? `(${c.code})` : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Teacher Full Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Dr. John Doe"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500500/20"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Department
                </label>
                {collegeDepartments.length > 0 ? (
                  <select
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500500/20 font-medium"
                  >
                    <option value="">-- Select College Department --</option>
                    {collegeDepartments.map((d: any) => (
                      <option key={d.id} value={d.name}>
                        {d.name} {d.code ? `(${d.code})` : ''}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    placeholder="e.g. Computer Science & Engineering"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500500/20"
                  />
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Email Address <span className="text-rose-500">*</span>
                </label>
                <input
                  type="email"
                  required
                  placeholder="john.doe@abccollege.edu"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500500/20"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Phone
                </label>
                <input
                  type="text"
                  placeholder="+91 98765 43210"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500500/20"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Username (for Login)
                </label>
                <input
                  type="text"
                  placeholder="e.g. john_01"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500500/20 font-mono"
                />
                <p className="text-[10px] text-slate-400 mt-0.5">If left blank, email prefix will be used.</p>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Initial Temporary Password
                </label>
                <input
                  type="text"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500500/20 font-mono"
                />
                <p className="text-[10px] text-slate-400 mt-0.5">Hashed in database. User will be prompted to change.</p>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCreateModalOpen(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 bg-white border border-slate-200 rounded-xl hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={createLoading}
                className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-sm disabled:opacity-50"
              >
                {createLoading ? 'Creating...' : 'Create Teacher Account'}
              </button>
            </div>
          </form>
        </Modal>

        {/* Edit Teacher Modal */}
        <Modal
          isOpen={!!editingTeacher}
          onClose={() => setEditingTeacher(null)}
          title={`Edit Teacher: ${editingTeacher?.name}`}
        >
          <form onSubmit={handleSaveEdit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Teacher Name</label>
              <input
                type="text"
                required
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">College</label>
              <select
                value={editCollegeId}
                onChange={(e) => setEditCollegeId(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl font-medium"
              >
                {colleges.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Department</label>
                {editCollegeDepartments.length > 0 ? (
                  <select
                    value={editDepartment}
                    onChange={(e) => setEditDepartment(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl font-medium"
                  >
                    <option value="">-- Select College Department --</option>
                    {editCollegeDepartments.map((d: any) => (
                      <option key={d.id} value={d.name}>
                        {d.name} {d.code ? `(${d.code})` : ''}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    value={editDepartment}
                    onChange={(e) => setEditDepartment(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl"
                  />
                )}
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Status</label>
                <select
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value as any)}
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl font-medium"
                >
                  <option value="ACTIVE">ACTIVE</option>
                  <option value="INACTIVE">INACTIVE</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Phone</label>
              <input
                type="text"
                value={editPhone}
                onChange={(e) => setEditPhone(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl"
              />
            </div>
            <div className="pt-2 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingTeacher(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={editLoading}
                className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl"
              >
                {editLoading ? 'Saving...' : 'Update Teacher'}
              </button>
            </div>
          </form>
        </Modal>

        {/* Assign Cohort Modal */}
        <Modal
          isOpen={!!assignTeacher}
          onClose={() => setAssignTeacher(null)}
          title={`Assign Cohorts to ${assignTeacher?.name}`}
          maxWidth="2xl"
        >
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1.5">
                Assign Subject Domains
              </label>
              <div className="grid grid-cols-2 gap-2 max-h-48 overflow-y-auto p-2 bg-slate-50 rounded-xl border border-slate-200">
                {internshipSubjects.map((sub) => (
                  <label key={sub.id} className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={assignSubjectIds.includes(sub.id)}
                      onChange={(e) => {
                        if (e.target.checked) setAssignSubjectIds([...assignSubjectIds, sub.id]);
                        else setAssignSubjectIds(assignSubjectIds.filter((id) => id !== sub.id));
                      }}
                      className="rounded border-slate-300 text-blue-600"
                    />
                    <span>{sub.name}</span>
                  </label>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1.5">
                Assign Individual Students ({assignStudentIds.length} selected)
              </label>
              <div className="grid grid-cols-2 gap-2 max-h-56 overflow-y-auto p-2 bg-slate-50 rounded-xl border border-slate-200">
                {allStudents.map((st) => (
                  <label key={st.id} className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer p-1 rounded hover:bg-white">
                    <input
                      type="checkbox"
                      checked={assignStudentIds.includes(st.id)}
                      onChange={(e) => {
                        if (e.target.checked) setAssignStudentIds([...assignStudentIds, st.id]);
                        else setAssignStudentIds(assignStudentIds.filter((id) => id !== st.id));
                      }}
                      className="rounded border-slate-300 text-blue-600"
                    />
                    <div className="truncate">
                      <span className="font-semibold block truncate">{st.name}</span>
                      <span className="text-[10px] text-slate-400 block">{st.universityId}</span>
                    </div>
                  </label>
                ))}
              </div>
            </div>

            <div className="pt-2 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setAssignTeacher(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={assignLoading}
                onClick={handleSaveAssignments}
                className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-sm"
              >
                {assignLoading ? 'Saving...' : 'Save Assignments'}
              </button>
            </div>
          </div>
        </Modal>

        {/* Reset Password Modal */}
        <Modal
          isOpen={!!resetModalTeacher}
          onClose={() => setResetModalTeacher(null)}
          title={`Reset Password for ${resetModalTeacher?.name}`}
          description="Issue a new temporary password for this teacher account."
        >
          {successTempPassword ? (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-blue-50 border border-blue-200200 space-y-2 text-xs">
                <span className="font-bold text-blue-700 block">Temporary Password Generated:</span>
                <div className="flex items-center justify-between p-2 bg-white rounded border border-blue-200">
                  <span className="font-mono text-base font-bold text-blue-600">{successTempPassword}</span>
                  <button
                    type="button"
                    onClick={() => copyToClipboard(successTempPassword)}
                    className="p-1 text-blue-600600 hover:bg-blue-50 rounded text-xs font-semibold flex items-center gap-1"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copied ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
                <p className="text-slate-500 text-[11px]">
                  Provide this password to the teacher. They will be forced to change it on their next login.
                </p>
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setResetModalTeacher(null)}
                  className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl"
                >
                  Done
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleExecuteResetPassword} className="space-y-4">
              {resetError && (
                <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl font-medium">
                  {resetError}
                </div>
              )}

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
                <p>
                  <strong className="text-slate-700">Teacher:</strong> {resetModalTeacher?.name}
                </p>
                <p>
                  <strong className="text-slate-700">College:</strong> {resetModalTeacher?.college?.name}
                </p>
                <p>
                  <strong className="text-slate-700">Username:</strong>{' '}
                  <span className="font-mono text-blue-700 font-bold">
                    {resetModalTeacher?.user?.username}
                  </span>
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Temporary Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    minLength={6}
                    value={tempPassword}
                    onChange={(e) => setTempPassword(e.target.value)}
                    className="w-full pl-9 pr-4 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500500/20 font-mono font-bold"
                  />
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setResetModalTeacher(null)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={resetLoading}
                  className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-sm disabled:opacity-50"
                >
                  {resetLoading ? 'Resetting...' : 'Reset Password'}
                </button>
              </div>
            </form>
          )}
        </Modal>

        {/* Delete Confirmation */}
        <ConfirmDialog
          isOpen={!!deleteTeacher}
          onClose={() => setDeleteTeacher(null)}
          onConfirm={handleDeleteConfirm}
          title="Deactivate Teacher"
          message={`Are you sure you want to deactivate ${deleteTeacher?.name}? Their login will be disabled.`}
          confirmLabel="Deactivate"
          loading={deleteLoading}
        />
      </div>
    </DashboardLayout>
  );
}

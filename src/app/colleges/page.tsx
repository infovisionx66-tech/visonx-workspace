'use client';

import React, { useState, useEffect } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { useAuth } from '@/context/AuthContext';
import { DataTable, Column } from '@/components/ui/DataTable';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Modal } from '@/components/ui/Modal';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import {
  Building2,
  Plus,
  Edit2,
  Trash2,
  Eye,
  KeyRound,
  GraduationCap,
  Users,
  Copy,
  Check,
  RefreshCw,
  Lock,
} from 'lucide-react';

export default function CollegesPage() {
  const { user } = useAuth();
  const [colleges, setColleges] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  // Create / Edit modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCollege, setEditingCollege] = useState<any | null>(null);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [location, setLocation] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('College@123');
  const [status, setStatus] = useState<'ACTIVE' | 'INACTIVE'>('ACTIVE');
  const [saveLoading, setSaveLoading] = useState(false);
  const [formError, setFormError] = useState('');

  // View College Details modal
  const [viewDetailsCollege, setViewDetailsCollege] = useState<any | null>(null);

  // Reset Password modal
  const [resetModalCollege, setResetModalCollege] = useState<any | null>(null);
  const [tempPassword, setTempPassword] = useState('College@' + Math.floor(1000 + Math.random() * 9000));
  const [resetLoading, setResetLoading] = useState(false);
  const [resetError, setResetError] = useState('');
  const [successTempPassword, setSuccessTempPassword] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // Delete dialog
  const [deleteCollege, setDeleteCollege] = useState<any | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const fetchColleges = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/colleges');
      const data = await res.json();
      if (data.success) {
        setColleges(data.data || []);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchColleges();
  }, []);

  const handleOpenCreate = () => {
    setEditingCollege(null);
    setName('');
    setCode('');
    setEmail('');
    setPhone('');
    setAddress('');
    setLocation('');
    setUsername('');
    setPassword('College@123');
    setStatus('ACTIVE');
    setFormError('');
    setModalOpen(true);
  };

  const handleOpenEdit = (c: any) => {
    setEditingCollege(c);
    setName(c.name);
    setCode(c.code || '');
    setEmail(c.email || c.users?.[0]?.email || '');
    setPhone(c.phone || '');
    setAddress(c.address || '');
    setLocation(c.location || '');
    setUsername(c.users?.[0]?.username || '');
    setPassword('');
    setStatus(c.status);
    setFormError('');
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setSaveLoading(true);

    try {
      const url = editingCollege ? `/api/colleges/${editingCollege.id}` : '/api/colleges';
      const method = editingCollege ? 'PUT' : 'POST';

      const payload: any = {
        name,
        code: code || undefined,
        email: email || undefined,
        phone: phone || undefined,
        address: address || undefined,
        location: location || undefined,
        username: username || undefined,
        status,
      };

      if (!editingCollege) {
        payload.password = password || 'College@123';
      }

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();

      if (!data.success) {
        setFormError(data.message || 'Operation failed');
      } else {
        setModalOpen(false);
        fetchColleges();
      }
    } catch {
      setFormError('An error occurred');
    } finally {
      setSaveLoading(false);
    }
  };

  const handleOpenResetPassword = (c: any) => {
    const colUser = c.users?.[0];
    if (!colUser) {
      alert('No user account linked to this college. Please edit the college to assign a username first.');
      return;
    }
    setResetModalCollege(c);
    setTempPassword('College@' + Math.floor(1000 + Math.random() * 9000));
    setResetError('');
    setSuccessTempPassword(null);
  };

  const handleExecuteResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetModalCollege) return;
    const colUser = resetModalCollege.users?.[0];
    if (!colUser) return;

    setResetError('');
    setResetLoading(true);

    try {
      const res = await fetch('/api/credentials', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: colUser.id,
          newPassword: tempPassword,
          forceChange: true,
        }),
      });
      const data = await res.json();

      if (!data.success) {
        setResetError(data.message || 'Failed to reset password');
      } else {
        setSuccessTempPassword(tempPassword);
        fetchColleges();
      }
    } catch {
      setResetError('An error occurred during password reset');
    } finally {
      setResetLoading(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteCollege) return;
    setDeleteLoading(true);
    try {
      const res = await fetch(`/api/colleges/${deleteCollege.id}`, { method: 'DELETE' });
      const data = await res.json();
      if (data.success) {
        setDeleteCollege(null);
        fetchColleges();
      } else {
        alert(data.message);
      }
    } catch {
      alert('Failed to delete college');
    } finally {
      setDeleteLoading(false);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const filtered = colleges.filter((c) =>
    search
      ? c.name.toLowerCase().includes(search.toLowerCase()) ||
        (c.code && c.code.toLowerCase().includes(search.toLowerCase())) ||
        (c.users?.[0]?.username && c.users[0].username.toLowerCase().includes(search.toLowerCase()))
      : true
  );

  const columns: Column<any>[] = [
    {
      header: 'College Name',
      accessorKey: 'name',
      cell: (row) => (
        <div>
          <span className="font-bold text-slate-900 block">{row.name}</span>
          <span className="text-xs text-slate-400">{row.location || row.address || 'Address unlisted'}</span>
        </div>
      ),
    },
    {
      header: 'Code',
      accessorKey: 'code',
      cell: (row) => (
        <span className="font-mono text-xs font-semibold text-blue-700 bg-blue-50 px-2 py-0.5 rounded">
          {row.code || '-'}
        </span>
      ),
    },
    {
      header: 'Username',
      cell: (row) => (
        <span className="font-mono text-xs font-bold text-slate-800">
          {row.users?.[0]?.username || '-'}
        </span>
      ),
    },
    {
      header: 'Contact Info',
      cell: (row) => (
        <div className="text-xs text-slate-600">
          <div>{row.email || row.users?.[0]?.email || '-'}</div>
          {row.phone && <div className="text-slate-400 text-[11px]">{row.phone}</div>}
        </div>
      ),
    },
    {
      header: 'Teachers',
      cell: (row) => (
        <span className="font-semibold text-slate-800 text-xs flex items-center gap-1">
          <GraduationCap className="w-3.5 h-3.5 text-blue-600" />
          {row._count?.teachers || row.teachers?.length || 0}
        </span>
      ),
    },
    {
      header: 'Students',
      cell: (row) => (
        <span className="font-semibold text-slate-800 text-xs flex items-center gap-1">
          <Users className="w-3.5 h-3.5 text-blue-600" />
          {row._count?.students || 0}
        </span>
      ),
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
            type="button"
            onClick={() => setViewDetailsCollege(row)}
            className="p-1.5 text-slate-500 hover:text-blue-600 rounded-lg hover:bg-blue-50 transition-colors"
            title="View Details & Associated Teachers"
          >
            <Eye className="w-4 h-4" />
          </button>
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
            onClick={() => handleOpenEdit(row)}
            className="p-1.5 text-slate-500 hover:text-blue-600 rounded-lg hover:bg-slate-100 transition-colors"
            title="Edit College"
          >
            <Edit2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setDeleteCollege(row)}
            className="p-1.5 text-slate-500 hover:text-rose-600 rounded-lg hover:bg-rose-50 transition-colors"
            title="Deactivate / Delete"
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
            <h2 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
              <Building2 className="w-5 h-5 text-blue-600" />
              Colleges & Institutions Management
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Create, view, manage, and configure secure view-only portal accounts for partnering colleges.
            </p>
          </div>

          <button
            type="button"
            onClick={handleOpenCreate}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-sm transition-colors"
          >
            <Plus className="w-4 h-4" />
            Create College Account
          </button>
        </div>

        <DataTable
          columns={columns}
          data={filtered}
          loading={loading}
          searchPlaceholder="Search colleges by name, code, or username..."
          searchValue={search}
          onSearchChange={setSearch}
        />

        {/* Create / Edit College Modal */}
        <Modal
          isOpen={modalOpen}
          onClose={() => setModalOpen(false)}
          title={editingCollege ? `Edit ${editingCollege.name}` : 'Create New College Account'}
          description="Provision institutional account details and view-only credentials."
          maxWidth="xl"
        >
          <form onSubmit={handleSave} className="space-y-4">
            {formError && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl font-medium">
                {formError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  College Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. ABC College of Engineering"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500500/20"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  College Code / ID
                </label>
                <input
                  type="text"
                  placeholder="e.g. ABC"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500500/20 uppercase font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Account Status
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as any)}
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500500/20 font-medium"
                >
                  <option value="ACTIVE">ACTIVE (Visible in Login)</option>
                  <option value="INACTIVE">INACTIVE (Hidden in Login)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Official Email
                </label>
                <input
                  type="email"
                  placeholder="principal@abccollege.edu"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500500/20"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Phone Number
                </label>
                <input
                  type="text"
                  placeholder="+91 98765 43210"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500500/20"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Address
                </label>
                <input
                  type="text"
                  placeholder="Main Campus, Academic Block, Trivandrum"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500500/20"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Location / City
                </label>
                <input
                  type="text"
                  placeholder="e.g. Trivandrum, Kerala"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500500/20"
                />
              </div>
            </div>

            {/* Login Credentials Section */}
            <div className="pt-3 border-t border-slate-100">
              <h4 className="text-xs font-bold text-blue-700 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <KeyRound className="w-3.5 h-3.5" />
                College Portal Login Credentials
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Username
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. abc_admin"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500500/20 font-mono"
                  />
                  <p className="text-[10px] text-slate-400 mt-1">If blank, code or name will be auto-used.</p>
                </div>

                {!editingCollege && (
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                      Initial Temporary Password
                    </label>
                    <input
                      type="text"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500500/20 font-mono"
                    />
                    <p className="text-[10px] text-slate-400 mt-1">Hashed securely; user will be prompted to change.</p>
                  </div>
                )}
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 bg-white border border-slate-200 rounded-xl hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saveLoading}
                className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-sm disabled:opacity-50"
              >
                {saveLoading ? 'Saving...' : editingCollege ? 'Update College' : 'Create College & Account'}
              </button>
            </div>
          </form>
        </Modal>

        {/* View Details Modal */}
        <Modal
          isOpen={!!viewDetailsCollege}
          onClose={() => setViewDetailsCollege(null)}
          title={`College Details: ${viewDetailsCollege?.name}`}
          maxWidth="2xl"
        >
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-3.5 bg-slate-50 rounded-xl text-xs">
              <div>
                <span className="text-[10px] font-bold text-slate-400 uppercase block">Code</span>
                <span className="font-mono font-bold text-blue-600">{viewDetailsCollege?.code || '-'}</span>
              </div>
              <div>
                <span className="text-[10px] font-bold text-slate-400 uppercase block">Status</span>
                <StatusBadge status={viewDetailsCollege?.status || 'ACTIVE'} size="sm" />
              </div>
              <div>
                <span className="text-[10px] font-bold text-slate-400 uppercase block">Username</span>
                <span className="font-mono font-bold text-slate-800">{viewDetailsCollege?.users?.[0]?.username || '-'}</span>
              </div>
              <div>
                <span className="text-[10px] font-bold text-slate-400 uppercase block">Email</span>
                <span className="text-slate-800">{viewDetailsCollege?.email || viewDetailsCollege?.users?.[0]?.email || '-'}</span>
              </div>
              <div>
                <span className="text-[10px] font-bold text-slate-400 uppercase block">Phone</span>
                <span className="text-slate-800">{viewDetailsCollege?.phone || '-'}</span>
              </div>
              <div>
                <span className="text-[10px] font-bold text-slate-400 uppercase block">Enrolled Students</span>
                <span className="font-bold text-blue-600">{viewDetailsCollege?._count?.students || 0}</span>
              </div>
              <div className="col-span-2 sm:col-span-3">
                <span className="text-[10px] font-bold text-slate-400 uppercase block">Address</span>
                <span className="text-slate-800">{viewDetailsCollege?.address || viewDetailsCollege?.location || 'Unlisted'}</span>
              </div>
            </div>

            <div>
              <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <GraduationCap className="w-4 h-4 text-blue-600" />
                Teachers Belonging to this College ({viewDetailsCollege?.teachers?.length || 0})
              </h4>
              <div className="border border-slate-200 rounded-xl overflow-hidden text-xs">
                {viewDetailsCollege?.teachers?.length > 0 ? (
                  <table className="w-full text-left">
                    <thead className="bg-slate-50 border-b border-slate-200 text-[10px] uppercase font-bold text-slate-500">
                      <tr>
                        <th className="p-2.5">Teacher Name</th>
                        <th className="p-2.5">Department</th>
                        <th className="p-2.5">Username</th>
                        <th className="p-2.5">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {viewDetailsCollege.teachers.map((t: any) => (
                        <tr key={t.id} className="hover:bg-slate-50/50">
                          <td className="p-2.5 font-bold text-slate-800">{t.name}</td>
                          <td className="p-2.5 text-slate-600">{t.department || '-'}</td>
                          <td className="p-2.5 font-mono text-blue-600">{t.user?.username || '-'}</td>
                          <td className="p-2.5"><StatusBadge status={t.status} size="sm" /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <div className="p-4 text-center text-slate-400">
                    No teachers assigned to this college yet.
                  </div>
                )}
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={() => setViewDetailsCollege(null)}
                className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-sm"
              >
                Close
              </button>
            </div>
          </div>
        </Modal>

        {/* Reset Password Modal */}
        <Modal
          isOpen={!!resetModalCollege}
          onClose={() => setResetModalCollege(null)}
          title={`Reset Password for ${resetModalCollege?.name}`}
          description="Issue a new temporary password for this college portal account."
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
                  Provide this password to the college administrator. They will be forced to change it on next login.
                </p>
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setResetModalCollege(null)}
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
                  <strong className="text-slate-700">Account Username:</strong>{' '}
                  <span className="font-mono text-blue-700 font-bold">
                    {resetModalCollege?.users?.[0]?.username}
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
                  onClick={() => setResetModalCollege(null)}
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

        {/* Delete Dialog */}
        <ConfirmDialog
          isOpen={!!deleteCollege}
          onClose={() => setDeleteCollege(null)}
          onConfirm={handleDeleteConfirm}
          title="Delete / Deactivate College"
          message={`Are you sure you want to deactivate ${deleteCollege?.name}? If students are enrolled, delete will be prevented to protect academic history.`}
          confirmLabel="Deactivate College"
          loading={deleteLoading}
        />
      </div>
    </DashboardLayout>
  );
}

'use client';

import React, { useState, useEffect } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { useAuth } from '@/context/AuthContext';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Modal } from '@/components/ui/Modal';
import {
  KeyRound,
  Building2,
  GraduationCap,
  RefreshCw,
  Copy,
  Check,
  Search,
  Lock,
  User,
  ShieldAlert,
  ArrowRight,
} from 'lucide-react';

interface CollegeCredential {
  collegeId: string;
  collegeName: string;
  collegeCode: string | null;
  collegeStatus: string;
  userId: string | null;
  username: string;
  email: string;
  accountStatus: string;
  passwordStatus: string;
  mustChangePassword: boolean;
  lastLoginAt: string | null;
  updatedAt: string;
  teacherCount: number;
  studentCount: number;
}

interface TeacherCredential {
  teacherProfileId: string;
  teacherName: string;
  department: string | null;
  collegeId: string | null;
  collegeName: string;
  collegeCode: string;
  userId: string | null;
  username: string;
  email: string;
  role: string;
  accountStatus: string;
  passwordStatus: string;
  mustChangePassword: boolean;
  lastLoginAt: string | null;
  updatedAt: string;
}

export default function CredentialsPage() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<'COLLEGES' | 'TEACHERS'>('COLLEGES');
  const [colleges, setColleges] = useState<CollegeCredential[]>([]);
  const [teachers, setTeachers] = useState<TeacherCredential[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  // Reset Password Modal
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [targetAccount, setTargetAccount] = useState<{
    userId: string;
    name: string;
    username: string;
    type: 'College' | 'Teacher';
    institution?: string;
  } | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [forceChange, setForceChange] = useState(true);
  const [resetLoading, setResetLoading] = useState(false);
  const [resetError, setResetError] = useState('');

  // Success result modal
  const [successResult, setSuccessResult] = useState<{
    username: string;
    tempPassword: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  const fetchCredentials = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/credentials');
      const data = await res.json();
      if (data.success) {
        setColleges(data.data.colleges || []);
        setTeachers(data.data.teachers || []);
      }
    } catch (err) {
      console.error('Failed to load credentials:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCredentials();
  }, []);

  const generateRandomPassword = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%';
    let pass = 'Temp@';
    for (let i = 0; i < 6; i++) {
      pass += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return pass;
  };

  const handleOpenReset = (acc: {
    userId: string | null;
    name: string;
    username: string;
    type: 'College' | 'Teacher';
    institution?: string;
  }) => {
    if (!acc.userId) {
      alert('This entity does not have an active login account created yet. Please edit the entity first.');
      return;
    }
    setTargetAccount({
      userId: acc.userId,
      name: acc.name,
      username: acc.username,
      type: acc.type,
      institution: acc.institution,
    });
    setNewPassword(generateRandomPassword());
    setForceChange(true);
    setResetError('');
    setResetModalOpen(true);
  };

  const handleExecuteReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetAccount) return;
    setResetError('');
    setResetLoading(true);

    try {
      const res = await fetch('/api/credentials', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: targetAccount.userId,
          newPassword,
          forceChange,
        }),
      });
      const data = await res.json();

      if (!data.success) {
        setResetError(data.message || 'Failed to reset password');
      } else {
        setResetModalOpen(false);
        setSuccessResult({
          username: targetAccount.username,
          tempPassword: newPassword,
        });
        fetchCredentials();
      }
    } catch {
      setResetError('An error occurred during password reset');
    } finally {
      setResetLoading(false);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const filteredColleges = colleges.filter((c) =>
    search
      ? c.collegeName.toLowerCase().includes(search.toLowerCase()) ||
        c.username.toLowerCase().includes(search.toLowerCase()) ||
        (c.collegeCode && c.collegeCode.toLowerCase().includes(search.toLowerCase()))
      : true
  );

  const filteredTeachers = teachers.filter((t) =>
    search
      ? t.teacherName.toLowerCase().includes(search.toLowerCase()) ||
        t.username.toLowerCase().includes(search.toLowerCase()) ||
        t.collegeName.toLowerCase().includes(search.toLowerCase())
      : true
  );

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
              <KeyRound className="w-5 h-5 text-blue-600" />
              Login Credentials Management
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Securely view account usernames, monitor authentication statuses, and issue temporary password resets.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={fetchCredentials}
              className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 transition-colors"
              title="Refresh credentials"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {/* Security Notice Alert */}
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200/80 text-amber-900 text-xs flex items-start gap-3">
          <ShieldAlert className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-bold text-sm text-amber-800">Zero Plaintext Password Storage Policy</p>
            <p className="text-amber-700 leading-relaxed">
              Passwords are cryptographically hashed using salted bcrypt and are never stored or displayed in plaintext.
              If an institution administrator or teacher forgets their login password, use the <strong>Reset Password</strong> action below to generate a temporary password and hand it to them securely.
            </p>
          </div>
        </div>

        {/* Tabs and Search */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('COLLEGES')}
              className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all ${
                activeTab === 'COLLEGES'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              <Building2 className="w-4 h-4" />
              Colleges ({colleges.length})
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('TEACHERS')}
              className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all ${
                activeTab === 'TEACHERS'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              <GraduationCap className="w-4 h-4" />
              Teachers ({teachers.length})
            </button>
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder={`Search ${activeTab.toLowerCase()} by name or username...`}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500500/20 focus:border-blue-200"
            />
          </div>
        </div>

        {/* Table View */}
        {activeTab === 'COLLEGES' ? (
          <div className="overflow-hidden bg-white border border-slate-200 rounded-2xl shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/75 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                    <th className="py-3 px-4">College</th>
                    <th className="py-3 px-4">Username</th>
                    <th className="py-3 px-4">Email Contact</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Password Status</th>
                    <th className="py-3 px-4">Last Login</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loading ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-400">
                        Loading college credentials...
                      </td>
                    </tr>
                  ) : filteredColleges.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-400">
                        No college accounts found matching your search.
                      </td>
                    </tr>
                  ) : (
                    filteredColleges.map((c) => (
                      <tr key={c.collegeId} className="hover:bg-slate-50/60 transition-colors">
                        <td className="py-3 px-4">
                          <span className="font-bold text-slate-900 block">{c.collegeName}</span>
                          {c.collegeCode && (
                            <span className="text-[10px] font-mono text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded">
                              {c.collegeCode}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 font-mono font-bold text-blue-600">
                          {c.username}
                        </td>
                        <td className="py-3 px-4 text-slate-600">
                          {c.email}
                        </td>
                        <td className="py-3 px-4">
                          <StatusBadge status={c.accountStatus} size="sm" />
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                              c.mustChangePassword
                                ? 'bg-amber-50 text-amber-700 border-amber-200'
                                : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            }`}
                          >
                            {c.mustChangePassword ? 'Pending Change' : 'Active'}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-slate-500 text-[11px]">
                          {c.lastLoginAt ? new Date(c.lastLoginAt).toLocaleDateString() : 'Never'}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() =>
                              handleOpenReset({
                                userId: c.userId,
                                name: c.collegeName,
                                username: c.username,
                                type: 'College',
                              })
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg transition-colors"
                          >
                            <KeyRound className="w-3.5 h-3.5" />
                            Reset Password
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="overflow-hidden bg-white border border-slate-200 rounded-2xl shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/75 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                    <th className="py-3 px-4">Teacher</th>
                    <th className="py-3 px-4">College</th>
                    <th className="py-3 px-4">Username</th>
                    <th className="py-3 px-4">Email</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Password Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loading ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-400">
                        Loading teacher credentials...
                      </td>
                    </tr>
                  ) : filteredTeachers.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-400">
                        No teacher accounts found matching your search.
                      </td>
                    </tr>
                  ) : (
                    filteredTeachers.map((t) => (
                      <tr key={t.teacherProfileId} className="hover:bg-slate-50/60 transition-colors">
                        <td className="py-3 px-4">
                          <span className="font-bold text-slate-900 block">{t.teacherName}</span>
                          {t.department && <span className="text-[10px] text-slate-400">{t.department}</span>}
                        </td>
                        <td className="py-3 px-4 font-semibold text-slate-800">
                          {t.collegeName}
                        </td>
                        <td className="py-3 px-4 font-mono font-bold text-blue-600">
                          {t.username}
                        </td>
                        <td className="py-3 px-4 text-slate-600">
                          {t.email}
                        </td>
                        <td className="py-3 px-4">
                          <StatusBadge status={t.accountStatus} size="sm" />
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                              t.mustChangePassword
                                ? 'bg-amber-50 text-amber-700 border-amber-200'
                                : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            }`}
                          >
                            {t.mustChangePassword ? 'Pending Change' : 'Active'}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() =>
                              handleOpenReset({
                                userId: t.userId,
                                name: t.teacherName,
                                username: t.username,
                                type: 'Teacher',
                                institution: t.collegeName,
                              })
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg transition-colors"
                          >
                            <KeyRound className="w-3.5 h-3.5" />
                            Reset Password
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Reset Password Modal */}
        <Modal
          isOpen={resetModalOpen}
          onClose={() => setResetModalOpen(false)}
          title={`Reset Password for ${targetAccount?.name}`}
          description="Generate a secure temporary password for this account. Passwords are never stored in plaintext."
        >
          <form onSubmit={handleExecuteReset} className="space-y-4">
            {resetError && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl font-medium">
                {resetError}
              </div>
            )}

            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
              <p>
                <strong className="text-slate-700">Account Username:</strong>{' '}
                <span className="font-mono text-blue-700 font-bold">{targetAccount?.username}</span>
              </p>
              {targetAccount?.institution && (
                <p>
                  <strong className="text-slate-700">Institution:</strong> {targetAccount.institution}
                </p>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-bold text-slate-700 uppercase">
                  New Temporary Password
                </label>
                <button
                  type="button"
                  onClick={() => setNewPassword(generateRandomPassword())}
                  className="text-[11px] font-semibold text-blue-600 hover:text-blue-700600 flex items-center gap-1"
                >
                  <RefreshCw className="w-3 h-3" />
                  Generate Random
                </button>
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500500/20 font-mono font-bold"
                />
              </div>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="forceChangeCheck"
                checked={forceChange}
                onChange={(e) => setForceChange(e.target.checked)}
                className="w-4 h-4 text-blue-600 rounded border-slate-300 focus:ring-blue-500"
              />
              <label htmlFor="forceChangeCheck" className="text-xs text-slate-700 font-medium">
                Force password change on next login (Recommended)
              </label>
            </div>

            <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setResetModalOpen(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={resetLoading}
                className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-sm disabled:opacity-50 flex items-center gap-1.5"
              >
                {resetLoading ? 'Resetting...' : 'Save & Issue Password'}
              </button>
            </div>
          </form>
        </Modal>

        {/* Temporary Password Handoff Dialog */}
        <Modal
          isOpen={!!successResult}
          onClose={() => setSuccessResult(null)}
          title="Password Reset Successful"
          description="Copy and share these credentials securely with the user."
        >
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-blue-50 border border-blue-200200 space-y-3">
              <div>
                <span className="text-[10px] uppercase font-bold text-blue-700 block">Username</span>
                <span className="font-mono text-sm font-bold text-slate-900 block">
                  {successResult?.username}
                </span>
              </div>

              <div>
                <span className="text-[10px] uppercase font-bold text-blue-700 block">Temporary Password</span>
                <div className="flex items-center justify-between mt-1 p-2.5 bg-white border border-blue-200 rounded-lg">
                  <span className="font-mono text-base font-bold text-blue-600 tracking-wider">
                    {successResult?.tempPassword}
                  </span>
                  <button
                    type="button"
                    onClick={() => copyToClipboard(successResult?.tempPassword || '')}
                    className="p-1.5 rounded text-blue-600600 hover:bg-blue-50 transition-colors flex items-center gap-1 text-xs font-semibold"
                  >
                    {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                    <span>{copied ? 'Copied!' : 'Copy'}</span>
                  </button>
                </div>
              </div>
            </div>

            <p className="text-xs text-slate-500 leading-relaxed">
              Advise the user to sign in using their assigned College portal with this temporary password. They will be prompted to set their own permanent password.
            </p>

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={() => setSuccessResult(null)}
                className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-sm"
              >
                Done
              </button>
            </div>
          </div>
        </Modal>
      </div>
    </DashboardLayout>
  );
}

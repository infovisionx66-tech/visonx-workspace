'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { useAuth } from '@/context/AuthContext';
import { StatsCard } from '@/components/ui/StatsCard';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Modal } from '@/components/ui/Modal';
import {
  Users,
  GraduationCap,
  Building2,
  BookOpen,
  FileCheck2,
  CalendarCheck,
  Award,
  Clock,
  ArrowRight,
  TrendingUp,
  FileText,
  AlertCircle,
  CheckCircle2,
  Eye,
  LogOut,
  ShieldCheck,
  Check,
  X,
  ExternalLink,
  Paperclip,
} from 'lucide-react';
import { format } from 'date-fns';

export default function DashboardPage() {
  const { user, logout } = useAuth();
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  // Admin Quick Review & Sanction State
  const [quickReviewSub, setQuickReviewSub] = useState<any | null>(null);
  const [quickMarks, setQuickMarks] = useState<number | string>(85);
  const [quickFeedback, setQuickFeedback] = useState<string>('');
  const [quickAction, setQuickAction] = useState<'APPROVED' | 'REJECTED'>('APPROVED');
  const [actionLoading, setActionLoading] = useState(false);
  const [actionMessage, setActionMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [adminApprovalTab, setAdminApprovalTab] = useState<'SUBMISSIONS' | 'ATTENDANCE' | 'EVALUATIONS'>('SUBMISSIONS');
  const [selectedEvaluationIds, setSelectedEvaluationIds] = useState<string[]>([]);
  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [rejectingEvalIds, setRejectingEvalIds] = useState<string[]>([]);
  const [rejectionReason, setRejectionReason] = useState('');

  useEffect(() => {
    async function loadStats() {
      try {
        const res = await fetch('/api/dashboard/stats');
        const data = await res.json();
        if (data.success) {
          setStats(data.data);
        }
      } catch (err) {
        console.error('Failed to load dashboard stats:', err);
      } finally {
        setLoading(false);
      }
    }
    loadStats();
  }, []);

  const handleQuickReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickReviewSub) return;
    setActionLoading(true);
    try {
      const parsedMarks =
        quickAction === 'APPROVED'
          ? quickMarks !== '' && quickMarks !== null && !isNaN(Number(quickMarks))
            ? Number(quickMarks)
            : quickReviewSub.assignment?.maxMarks || 85
          : quickMarks !== '' && quickMarks !== null && !isNaN(Number(quickMarks))
          ? Number(quickMarks)
          : null;

      const defaultFeedback =
        quickAction === 'APPROVED'
          ? 'Approved by Administrator. Good work!'
          : 'Submission rejected. Please review task requirements and contact your mentor.';

      const res = await fetch(`/api/submissions/${quickReviewSub.id}/review`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: quickAction,
          marks: parsedMarks,
          feedback: quickFeedback.trim() || defaultFeedback,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setActionMessage({
          type: 'success',
          text: `Successfully ${quickAction === 'APPROVED' ? 'approved' : 'rejected'} submission!`,
        });
        setQuickReviewSub(null);
        setQuickFeedback('');
        // Reload dashboard stats
        const resStats = await fetch('/api/dashboard/stats');
        const dataStats = await resStats.json();
        if (dataStats.success) setStats(dataStats.data);
      } else {
        setActionMessage({ type: 'error', text: data.message || 'Failed to submit review' });
      }
    } catch {
      setActionMessage({ type: 'error', text: 'Error submitting review' });
    } finally {
      setActionLoading(false);
      setTimeout(() => setActionMessage(null), 4000);
    }
  };

  const handleBulkApproveEvaluations = async (
    ids: string[],
    action: 'APPROVE' | 'REJECT' = 'APPROVE',
    reason?: string
  ) => {
    if (ids.length === 0) return;
    setActionLoading(true);
    try {
      const res = await fetch('/api/evaluations', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          evaluationIds: ids,
          action,
          finalRemarks: reason?.trim() || (action === 'REJECT' ? 'Evaluation report rejected. Please adjust content details and resubmit.' : undefined),
        }),
      });
      const data = await res.json();
      if (data.success) {
        setActionMessage({
          type: 'success',
          text:
            action === 'APPROVE'
              ? `Successfully approved and published ${ids.length} evaluation report(s)! Candidate overall progress updated.`
              : `Rejected and returned ${ids.length} evaluation report(s) for candidate revision.`,
        });
        setSelectedEvaluationIds([]);
        // Reload dashboard stats
        const resStats = await fetch('/api/dashboard/stats');
        const dataStats = await resStats.json();
        if (dataStats.success) setStats(dataStats.data);
      } else {
        setActionMessage({ type: 'error', text: data.message || 'Failed to update evaluation reports' });
      }
    } catch {
      setActionMessage({ type: 'error', text: 'Error updating evaluation reports' });
    } finally {
      setActionLoading(false);
      setTimeout(() => setActionMessage(null), 4000);
    }
  };

  const openRejectModal = (ids: string[]) => {
    setRejectingEvalIds(ids);
    setRejectionReason('');
    setRejectModalOpen(true);
  };

  const confirmRejection = async () => {
    if (rejectingEvalIds.length === 0) return;
    await handleBulkApproveEvaluations(rejectingEvalIds, 'REJECT', rejectionReason);
    setRejectModalOpen(false);
  };

  const handleSanctionAttendance = async (ids: string[], action: 'SANCTION' | 'MARK_ABSENT') => {
    if (ids.length === 0) return;
    setActionLoading(true);
    try {
      const res = await fetch('/api/attendance', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ attendanceIds: ids, action }),
      });
      const data = await res.json();
      if (data.success) {
        setActionMessage({
          type: 'success',
          text:
            action === 'SANCTION'
              ? `Sanctioned ${ids.length} attendance record(s) as Present!`
              : `Marked ${ids.length} record(s) as Absent.`,
        });
        // Reload stats
        const resStats = await fetch('/api/dashboard/stats');
        const dataStats = await resStats.json();
        if (dataStats.success) setStats(dataStats.data);
      } else {
        setActionMessage({ type: 'error', text: data.message || 'Failed to sanction attendance' });
      }
    } catch {
      setActionMessage({ type: 'error', text: 'Error sanctioning attendance' });
    } finally {
      setActionLoading(false);
      setTimeout(() => setActionMessage(null), 4000);
    }
  };

  if (!user) return null;

  const isAdmin = user.role === 'SUPER_ADMIN' || user.role === 'ADMIN';
  const isTeacher = user.role === 'TEACHER';
  const isStudent = user.role === 'STUDENT';
  const isCollege = user.role === 'COLLEGE';
  const isCollegeTeacher = user.role === 'COLLEGE_TEACHER';
  const isViewOnly = isCollege || isCollegeTeacher;

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Welcome Banner */}
        <div className="rounded-2xl bg-gradient-to-r from-blue-700 via-blue-800 to-blue-950 p-4 sm:p-6 text-white shadow-lg relative overflow-hidden">
          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-blue-500/80 backdrop-blur-md border border-white/25 uppercase tracking-wider">
                  <span>
                    <span className="text-white">VISION </span>
                    <span className="text-black">X</span>
                  </span>
                  <span className="text-white">WORKSPACE</span>
                </span>
                {isViewOnly && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-400 text-amber-950">
                    <Eye className="w-3.5 h-3.5" />
                    VIEW-ONLY ACCESS
                  </span>
                )}
              </div>

              <h2 className="text-xl sm:text-2xl font-bold tracking-tight">
                {isCollege ? (
                  <>
                    Logged in as: <span className="text-amber-200">{stats?.collegeName || user.collegeName || user.name}</span>
                  </>
                ) : isCollegeTeacher ? (
                  <>
                    Logged in as: <span className="text-amber-200">{user.name}</span>
                    {user.collegeName && <span className="text-blue-100 text-lg font-normal"> ({user.collegeName})</span>}
                    {(user.department || stats?.department) && (
                      <span className="ml-2 inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-400/20 text-amber-200 border border-amber-300/30">
                        Dept: {user.department || stats?.department}
                      </span>
                    )}
                  </>
                ) : isStudent ? (
                  `Welcome, ${stats?.profile?.name || user.name}`
                ) : (
                  `Welcome to vision x workspace, ${user.name}`
                )}
              </h2>

              <p className="text-xs text-blue-100 mt-1 max-w-xl">
                {isCollege && 'Institutional view-only dashboard. Access attendance compliance, academic progress, and evaluation reports for your students.'}
                {isCollegeTeacher && 'Faculty view-only dashboard. Review your college cohort performance, verified attendance, and student evaluations.'}
                {isAdmin && 'Comprehensive oversight of students, teachers, institutions, attendance metrics, and completions.'}
                {isTeacher && 'Manage your assigned cohorts, evaluate PDF submissions, mark attendance, and track student outcomes.'}
                {isStudent && `${stats?.profile?.internshipSubject || 'Internship'} Program • ${stats?.profile?.durationValue || 0} ${stats?.profile?.durationType || 'Days'} Track`}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {isViewOnly && (
                <>
                  <Link
                    href="/students"
                    className="px-4 py-2 text-xs font-semibold bg-white text-blue-900 rounded-xl hover:bg-blue-50 shadow-md transition-all flex items-center gap-1.5"
                  >
                    <Users className="w-4 h-4" />
                    View Students
                  </Link>
                  <button
                    onClick={logout}
                    className="px-3.5 py-2 text-xs font-semibold bg-white/20 hover:bg-rose-600 text-white rounded-xl transition-all flex items-center gap-1.5"
                  >
                    <LogOut className="w-4 h-4" />
                    Logout
                  </button>
                </>
              )}

              {isStudent && (
                <Link
                  href="/assignments"
                  className="px-4 py-2 text-xs font-semibold bg-white text-blue-900 rounded-xl hover:bg-blue-50 shadow-md transition-all flex items-center gap-1.5"
                >
                  <FileCheck2 className="w-4 h-4" />
                  View Assignments
                </Link>
              )}
              {isTeacher && (
                <Link
                  href="/attendance"
                  className="px-4 py-2 text-xs font-semibold bg-white text-blue-900 rounded-xl hover:bg-blue-50 shadow-md transition-all flex items-center gap-1.5"
                >
                  <CalendarCheck className="w-4 h-4" />
                  Mark Today&apos;s Attendance
                </Link>
              )}
              {isAdmin && (
                <Link
                  href="/students"
                  className="px-4 py-2 text-xs font-semibold bg-white text-blue-900 rounded-xl hover:bg-blue-50 shadow-md transition-all flex items-center gap-1.5"
                >
                  <Users className="w-4 h-4" />
                  Manage Students
                </Link>
              )}
            </div>
          </div>
        </div>

        {/* VIEW-ONLY: COLLEGE & COLLEGE TEACHER DASHBOARD */}
        {isViewOnly && (
          <div className="space-y-6">
            {/* Permission Banner */}
            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <ShieldCheck className="w-5 h-5 text-amber-600 flex-shrink-0" />
                <div>
                  <p className="font-bold text-sm text-amber-800">
                    Read-Only Protected Institution Environment
                  </p>
                  <p className="text-amber-700">
                    All administrative actions, data edits, and credential changes are locked. Data is restricted strictly to {stats?.collegeName || user.collegeName || 'your college'}
                    {isCollegeTeacher && (user.department || stats?.department) ? ` — Department of ${user.department || stats?.department}` : ''}.
                  </p>
                </div>
              </div>
              <span className="font-mono text-[11px] font-bold bg-amber-200 text-amber-900 px-2.5 py-1 rounded-lg">
                READ: YES • WRITE: NO
              </span>
            </div>

            {/* Key Scoped Metrics */}
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
              <StatsCard
                title={isCollegeTeacher ? 'Department Students' : 'Total College Students'}
                value={loading ? '...' : stats?.totalStudents ?? 0}
                icon={Users}
                color="blue"
              />
              <StatsCard
                title="Active Interns"
                value={loading ? '...' : stats?.activeStudents ?? 0}
                icon={GraduationCap}
                color="blue"
              />
              <StatsCard
                title="Completed Internships"
                value={loading ? '...' : stats?.completedStudents ?? 0}
                icon={Award}
                color="emerald"
              />
              <StatsCard
                title="College Faculty"
                value={loading ? '...' : stats?.totalTeachers ?? 0}
                icon={Building2}
                color="indigo"
              />
              <StatsCard
                title="Avg Attendance"
                value={loading ? '...' : `${stats?.avgAttendance ?? 0}%`}
                icon={CalendarCheck}
                color="emerald"
              />
              <StatsCard
                title="Avg Evaluation Score"
                value={loading ? '...' : `${stats?.avgEvaluationScore ?? 0}%`}
                icon={Award}
                color="amber"
              />
            </div>

            {/* Recent Students Table for this College */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider">
                    Enrolled Students for {stats?.collegeName || user.collegeName}
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Live view-only snapshot of student progress and attendance
                  </p>
                </div>
                <Link
                  href="/students"
                  className="text-xs font-semibold text-blue-600 hover:text-blue-800 flex items-center gap-1"
                >
                  View Full Student Roster →
                </Link>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-500 uppercase">
                      <th className="py-2.5 px-3">Student Name</th>
                      <th className="py-2.5 px-3">University ID</th>
                      <th className="py-2.5 px-3">Domain</th>
                      <th className="py-2.5 px-3">Attendance</th>
                      <th className="py-2.5 px-3">Progress</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {stats?.recentStudents?.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-6 text-center text-slate-400">
                          No students enrolled for this college yet.
                        </td>
                      </tr>
                    ) : (
                      stats?.recentStudents?.map((st: any) => (
                        <tr key={st.id} className="hover:bg-slate-50/50">
                          <td className="py-2.5 px-3 font-bold text-slate-900">{st.name}</td>
                          <td className="py-2.5 px-3 font-mono text-blue-700 font-semibold">{st.universityId}</td>
                          <td className="py-2.5 px-3 text-slate-600">{st.internshipSubject?.name || '-'}</td>
                          <td className="py-2.5 px-3 font-semibold text-slate-700">{st.attendancePercentage}%</td>
                          <td className="py-2.5 px-3">
                            <div className="flex items-center gap-2">
                              <div className="h-1.5 w-16 bg-slate-100 rounded-full overflow-hidden">
                                <div
                                  className="h-full bg-blue-600 rounded-full"
                                  style={{ width: `${st.overallProgress}%` }}
                                />
                              </div>
                              <span className="text-[10px] text-slate-500">{st.overallProgress}%</span>
                            </div>
                          </td>
                          <td className="py-2.5 px-3">
                            <StatusBadge status={st.status} size="sm" />
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <Link
                              href={`/students/${st.id}`}
                              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors"
                            >
                              <Eye className="w-3 h-3" />
                              View
                            </Link>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Fast View-Only Nav Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Link
                href="/attendance"
                className="p-5 rounded-2xl bg-white border border-slate-200 hover:border-blue-300 hover:shadow-md transition-all group flex items-start gap-4"
              >
                <div className="p-3 rounded-xl bg-blue-50 text-blue-600 group-hover:scale-105 transition-transform">
                  <CalendarCheck className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-slate-800">Attendance Records</h4>
                  <p className="text-xs text-slate-500 mt-1">
                    Inspect daily check-in logs and cumulative compliance for all students in your college.
                  </p>
                </div>
              </Link>

              <Link
                href="/evaluations"
                className="p-5 rounded-2xl bg-white border border-slate-200 hover:border-blue-300 hover:shadow-md transition-all group flex items-start gap-4"
              >
                <div className="p-3 rounded-xl bg-blue-50 text-blue-600 group-hover:scale-105 transition-transform">
                  <Award className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-slate-800">Evaluations & Grades</h4>
                  <p className="text-xs text-slate-500 mt-1">
                    Review academic scores, published scorecards, and mentor feedback.
                  </p>
                </div>
              </Link>

              <Link
                href="/reports"
                className="p-5 rounded-2xl bg-white border border-slate-200 hover:border-blue-300 hover:shadow-md transition-all group flex items-start gap-4"
              >
                <div className="p-3 rounded-xl bg-emerald-50 text-emerald-600 group-hover:scale-105 transition-transform">
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-slate-800">Reports & Transcripts</h4>
                  <p className="text-xs text-slate-500 mt-1">
                    Download verified institutional reports, attendance sheets, and evaluation scorecards.
                  </p>
                </div>
              </Link>
            </div>
          </div>
        )}

        {/* ADMIN DASHBOARD */}
        {isAdmin && (
          <div className="space-y-6">
            {/* Top 10 Metrics */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
              <StatsCard
                title="Total Students"
                value={loading ? '...' : stats?.totalStudents ?? 0}
                icon={Users}
                color="blue"
              />
              <StatsCard
                title="Active Students"
                value={loading ? '...' : stats?.activeStudents ?? 0}
                icon={GraduationCap}
                color="blue"
              />
              <StatsCard
                title="Completed"
                value={loading ? '...' : stats?.completedStudents ?? 0}
                icon={Award}
                color="emerald"
              />
              <StatsCard
                title="Active Colleges"
                value={loading ? '...' : stats?.totalColleges ?? 0}
                icon={Building2}
                color="indigo"
              />
              <StatsCard
                title="Active Teachers"
                value={loading ? '...' : stats?.totalTeachers ?? 0}
                icon={GraduationCap}
                color="blue"
              />
              <StatsCard
                title="Subjects"
                value={loading ? '...' : stats?.totalInternshipSubjects ?? 0}
                icon={BookOpen}
                color="amber"
              />
              <StatsCard
                title="Pending Reviews"
                value={loading ? '...' : stats?.pendingReviews ?? 0}
                icon={FileCheck2}
                color="rose"
              />
              <StatsCard
                title="Pending Evaluations"
                value={loading ? '...' : stats?.pendingEvaluations ?? 0}
                icon={Award}
                color="blue"
              />
              <StatsCard
                title="Avg Attendance"
                value={loading ? '...' : `${stats?.avgAttendance ?? 0}%`}
                icon={CalendarCheck}
                color="emerald"
              />
              <StatsCard
                title="Avg Evaluation"
                value={loading ? '...' : `${stats?.avgEvaluationScore ?? 0}%`}
                icon={Award}
                color="blue"
              />
            </div>

            {/* Breakdown Charts */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* College Breakdown */}
              <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm p-5">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2">
                    <Building2 className="w-4 h-4 text-blue-600" />
                    Students by College
                  </h3>
                  <Link href="/colleges" className="text-xs font-semibold text-blue-600 hover:underline">
                    View Colleges →
                  </Link>
                </div>
                <div className="space-y-3">
                  {stats?.studentsByCollege?.length === 0 ? (
                    <p className="text-xs text-slate-400 py-4 text-center">No college data yet</p>
                  ) : (
                    stats?.studentsByCollege?.map((item: any, idx: number) => (
                      <div key={idx} className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="font-medium text-slate-700">{item.name}</span>
                          <span className="font-bold text-slate-900">{item.count} students</span>
                        </div>
                        <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-blue-600 rounded-full"
                            style={{
                              width: `${
                                stats.totalStudents > 0
                                  ? Math.round((item.count / stats.totalStudents) * 100)
                                  : 0
                              }%`,
                            }}
                          />
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Subject Breakdown */}
              <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm p-5">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2">
                    <BookOpen className="w-4 h-4 text-blue-600" />
                    Students by Internship Domain
                  </h3>
                  <Link href="/subjects" className="text-xs font-semibold text-blue-600 hover:underline">
                    View Subjects →
                  </Link>
                </div>
                <div className="space-y-3">
                  {stats?.studentsBySubject?.length === 0 ? (
                    <p className="text-xs text-slate-400 py-4 text-center">No domain data yet</p>
                  ) : (
                    stats?.studentsBySubject?.map((item: any, idx: number) => (
                      <div key={idx} className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="font-medium text-slate-700">{item.name}</span>
                          <span className="font-bold text-slate-900">{item.count} students</span>
                        </div>
                        <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-blue-600 rounded-full"
                            style={{
                              width: `${
                                stats.totalStudents > 0
                                  ? Math.round((item.count / stats.totalStudents) * 100)
                                  : 0
                              }%`,
                            }}
                          />
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            {/* Admin Approvals & Sanctioning Center */}
            <div className="bg-white rounded-2xl border border-blue-200 shadow-sm p-4 sm:p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="flex h-2.5 w-2.5 rounded-full bg-blue-600 animate-pulse" />
                    <h3 className="text-base font-bold text-slate-900 tracking-tight">
                      Admin Approvals & Sanctioning Center
                    </h3>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    Directly review student PDF assignment submissions, assign grades, and sanction attendance logs
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 bg-slate-100/80 p-1 rounded-xl text-xs font-semibold w-full sm:w-auto">
                  <button
                    type="button"
                    onClick={() => setAdminApprovalTab('SUBMISSIONS')}
                    className={`flex-1 sm:flex-initial px-3 py-1.5 rounded-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer text-center ${
                      adminApprovalTab === 'SUBMISSIONS'
                        ? 'bg-white text-blue-700 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <FileCheck2 className="w-3.5 h-3.5 shrink-0" />
                    <span className="xs:inline">Submissions</span> ({stats?.pendingReviews || 0})
                  </button>
                  <button
                    type="button"
                    onClick={() => setAdminApprovalTab('ATTENDANCE')}
                    className={`flex-1 sm:flex-initial px-3 py-1.5 rounded-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer text-center ${
                      adminApprovalTab === 'ATTENDANCE'
                        ? 'bg-white text-blue-700 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <CalendarCheck className="w-3.5 h-3.5 shrink-0" />
                    <span className="xs:inline">Attendance</span> ({stats?.pendingAttendanceCount || 0})
                  </button>
                  <button
                    type="button"
                    onClick={() => setAdminApprovalTab('EVALUATIONS')}
                    className={`flex-1 sm:flex-initial px-3 py-1.5 rounded-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer text-center ${
                      adminApprovalTab === 'EVALUATIONS'
                        ? 'bg-white text-blue-700 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Award className="w-3.5 h-3.5 shrink-0" />
                    <span className="xs:inline">Evaluations</span> ({stats?.pendingEvaluationsList?.length || 0})
                  </button>
                </div>
              </div>

              {actionMessage && (
                <div
                  className={`p-3 rounded-xl text-xs flex items-center gap-2 font-medium ${
                    actionMessage.type === 'success'
                      ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                      : 'bg-rose-50 text-rose-800 border border-rose-200'
                  }`}
                >
                  {actionMessage.type === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                  )}
                  {actionMessage.text}
                </div>
              )}

              {/* TAB 1: PENDING SUBMISSIONS */}
              {adminApprovalTab === 'SUBMISSIONS' && (
                <div className="space-y-3">
                  {stats?.recentSubmissions?.length === 0 ? (
                    <div className="py-10 text-center">
                      <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto mb-2 opacity-90" />
                      <p className="text-sm font-bold text-slate-800">No Pending Submissions</p>
                      <p className="text-xs text-slate-400 mt-1">
                        All student submissions have been reviewed and scored.
                      </p>
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100 border border-slate-100 rounded-xl overflow-hidden">
                      {stats?.recentSubmissions?.map((sub: any) => (
                        <div
                          key={sub.id}
                          className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
                        >
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <h4 className="text-sm font-bold text-slate-900">{sub.assignment?.title}</h4>
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                                Max {sub.assignment?.maxMarks || 100} pts
                              </span>
                            </div>
                            <p className="text-xs text-slate-600">
                              Submitted by <span className="font-semibold text-slate-800">{sub.student?.name}</span>{' '}
                              <span className="font-mono text-slate-400">({sub.student?.universityId})</span> •{' '}
                              <span className="text-slate-500">
                                {sub.student?.college?.name || sub.student?.internshipSubject?.name}
                              </span>
                            </p>
                            <p className="text-[11px] text-slate-400">
                              Version {sub.currentVersion || 1} • Submitted{' '}
                              {sub.createdAt ? format(new Date(sub.createdAt), 'dd/MM/yyyy hh:mm a') : 'Recently'}
                            </p>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                setQuickReviewSub(sub);
                                setQuickMarks(sub.assignment?.maxMarks || 100);
                                setQuickFeedback('Approved by Administrator. Good work!');
                                setQuickAction('APPROVED');
                              }}
                              className="px-3.5 py-1.5 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5" />
                              Approve & Grade
                            </button>
                            <Link
                              href={`/submissions/${sub.id}`}
                              className="px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors flex items-center gap-1"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                              Full Review
                            </Link>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                  <div className="flex justify-end pt-1">
                    <Link href="/submissions" className="text-xs font-semibold text-blue-600 hover:underline">
                      View All Submissions & History →
                    </Link>
                  </div>
                </div>
              )}

              {/* TAB 2: PENDING ATTENDANCE LOGS */}
              {adminApprovalTab === 'ATTENDANCE' && (
                <div className="space-y-3">
                  {stats?.pendingAttendance?.length === 0 ? (
                    <div className="py-10 text-center">
                      <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto mb-2 opacity-90" />
                      <p className="text-sm font-bold text-slate-800">No Pending Attendance Logs</p>
                      <p className="text-xs text-slate-400 mt-1">
                        All student-submitted attendance records have been sanctioned.
                      </p>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-slate-500">
                          Showing {stats?.pendingAttendance?.length} record(s) awaiting sanction
                        </span>
                        <button
                          type="button"
                          disabled={actionLoading}
                          onClick={() => {
                            const ids = stats.pendingAttendance.map((a: any) => a.id);
                            handleSanctionAttendance(ids, 'SANCTION');
                          }}
                          className="px-3 py-1 text-xs font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition-colors flex items-center gap-1 cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          Sanction All ({stats?.pendingAttendance?.length}) as Present
                        </button>
                      </div>

                      <div className="divide-y divide-slate-100 border border-slate-100 rounded-xl overflow-hidden">
                        {stats?.pendingAttendance?.map((att: any) => (
                          <div
                            key={att.id}
                            className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors"
                          >
                            <div className="space-y-0.5">
                              <div className="flex items-center gap-2">
                                <span className="text-xs font-bold font-mono text-blue-700">
                                  {format(new Date(att.date), 'dd/MM/yyyy')}
                                </span>
                                <span className="text-xs font-bold text-slate-900">{att.student?.name}</span>
                                <span className="text-[11px] font-mono text-slate-400">
                                  ({att.student?.universityId})
                                </span>
                              </div>
                              <p className="text-xs text-slate-500">
                                Status: <span className="font-semibold text-slate-700">{att.status}</span> •{' '}
                                {att.checkInTime || '09:00 AM'} - {att.checkOutTime || '05:00 PM'} ({att.hoursWorked || 8} hrs)
                              </p>
                              {att.remarks && (
                                <p className="text-[11px] text-slate-500 italic">
                                  Note: {att.remarks}
                                </p>
                              )}
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                disabled={actionLoading}
                                onClick={() => handleSanctionAttendance([att.id], 'SANCTION')}
                                className="px-3 py-1 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg shadow-xs transition-colors flex items-center gap-1 cursor-pointer"
                              >
                                <Check className="w-3.5 h-3.5" />
                                Sanction Present
                              </button>
                              <button
                                type="button"
                                disabled={actionLoading}
                                onClick={() => handleSanctionAttendance([att.id], 'MARK_ABSENT')}
                                className="px-2.5 py-1 text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-rose-50 hover:text-rose-600 rounded-lg transition-colors cursor-pointer"
                              >
                                Mark Absent
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                  <div className="flex justify-end pt-1">
                    <Link href="/attendance" className="text-xs font-semibold text-blue-600 hover:underline">
                      Open Attendance Control Register →
                    </Link>
                  </div>
                </div>
              )}

              {/* TAB 3: PENDING EVALUATIONS BULK APPROVAL */}
              {adminApprovalTab === 'EVALUATIONS' && (
                <div className="space-y-3">
                  {(!stats?.pendingEvaluationsList || stats?.pendingEvaluationsList?.length === 0) ? (
                    <div className="py-10 text-center">
                      <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto mb-2 opacity-90" />
                      <p className="text-sm font-bold text-slate-800">No Pending Evaluations</p>
                      <p className="text-xs text-slate-400 mt-1">
                        All student evaluation reports have been reviewed, sanctioned, and certified.
                      </p>
                    </div>
                  ) : (
                    <>
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-blue-50/60 p-3 rounded-xl border border-blue-100 text-xs">
                        <div className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            id="selectAllEvals"
                            checked={
                              stats.pendingEvaluationsList.length > 0 &&
                              selectedEvaluationIds.length === stats.pendingEvaluationsList.length
                            }
                            onChange={(e) => {
                              if (e.target.checked) {
                                setSelectedEvaluationIds(stats.pendingEvaluationsList.map((ev: any) => ev.id));
                              } else {
                                setSelectedEvaluationIds([]);
                              }
                            }}
                            className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                          />
                          <label htmlFor="selectAllEvals" className="font-semibold text-blue-900 cursor-pointer">
                            {selectedEvaluationIds.length > 0
                              ? `${selectedEvaluationIds.length} of ${stats.pendingEvaluationsList.length} report(s) selected`
                              : `Select All (${stats.pendingEvaluationsList.length} awaiting sanction)`}
                          </label>
                        </div>

                        <div className="flex items-center gap-2">
                          {selectedEvaluationIds.length > 0 && (
                            <>
                              <button
                                type="button"
                                disabled={actionLoading}
                                onClick={() => handleBulkApproveEvaluations(selectedEvaluationIds, 'APPROVE')}
                                className="px-3.5 py-1.5 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer"
                              >
                                <Check className="w-3.5 h-3.5" />
                                Bulk Approve ({selectedEvaluationIds.length})
                              </button>
                              <button
                                type="button"
                                disabled={actionLoading}
                                onClick={() => openRejectModal(selectedEvaluationIds)}
                                className="px-3.5 py-1.5 text-xs font-semibold text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg transition-colors flex items-center gap-1 cursor-pointer"
                              >
                                <X className="w-3.5 h-3.5" />
                                Reject Selected ({selectedEvaluationIds.length})
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            disabled={actionLoading}
                            onClick={() => {
                              const ids = stats.pendingEvaluationsList.map((ev: any) => ev.id);
                              handleBulkApproveEvaluations(ids, 'APPROVE');
                            }}
                            className="px-3.5 py-1.5 text-xs font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                            Approve All ({stats.pendingEvaluationsList.length})
                          </button>
                        </div>
                      </div>

                      <div className="divide-y divide-slate-100 border border-slate-100 rounded-xl overflow-hidden">
                        {stats.pendingEvaluationsList.map((ev: any) => {
                          const isSelected = selectedEvaluationIds.includes(ev.id);
                          return (
                            <div
                              key={ev.id}
                              className={`p-4 flex flex-col md:flex-row md:items-start justify-between gap-4 transition-colors ${
                                isSelected ? 'bg-blue-50/40' : 'hover:bg-slate-50/70'
                              }`}
                            >
                              <div className="flex items-start gap-3 flex-1">
                                <input
                                  type="checkbox"
                                  checked={isSelected}
                                  onChange={(e) => {
                                    if (e.target.checked) {
                                      setSelectedEvaluationIds((prev) => [...prev, ev.id]);
                                    } else {
                                      setSelectedEvaluationIds((prev) => prev.filter((id) => id !== ev.id));
                                    }
                                  }}
                                  className="mt-1 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                                />
                                <div className="space-y-1.5 flex-1">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="text-xs font-bold text-slate-900">{ev.student?.name}</span>
                                    <span className="text-[11px] font-mono text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded border border-blue-200 font-semibold">
                                      {ev.student?.universityId}
                                    </span>
                                    <span className="text-[11px] text-slate-500">
                                      • {ev.template?.name || 'Evaluation Report'}
                                    </span>
                                    <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                                      Self-Score: {ev.percentage || 0}% ({ev.totalScore || 0}/{ev.maxPossibleScore || 100})
                                    </span>
                                    <span className="text-[10px] text-slate-400">
                                      Submitted: {format(new Date(ev.createdAt), 'dd/MM/yyyy HH:mm')}
                                    </span>
                                  </div>

                                  {ev.teacherComments && (
                                    <div className="text-xs text-slate-700 bg-slate-50 p-2.5 rounded-lg border border-slate-200">
                                      <span className="font-semibold text-slate-900 block mb-0.5 text-[11px] uppercase tracking-wider">
                                        Project Work & Content Details:
                                      </span>
                                      <p className="line-clamp-2 italic text-slate-600">&ldquo;{ev.teacherComments}&rdquo;</p>
                                    </div>
                                  )}

                                  {ev.finalRemarks && (
                                    <p className="text-xs text-slate-600">
                                      <strong className="text-slate-800">Learning Outcomes:</strong> {ev.finalRemarks}
                                    </p>
                                  )}

                                  {ev.scores && ev.scores.length > 0 && (
                                    <div className="flex flex-wrap gap-1.5 pt-1">
                                      {ev.scores.slice(0, 4).map((sc: any, idx: number) => (
                                        <span
                                          key={idx}
                                          className="text-[10px] bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md border border-slate-200"
                                        >
                                          {sc.categoryName}: <strong>{sc.score}/{sc.maxScore}</strong>
                                        </span>
                                      ))}
                                      {ev.scores.length > 4 && (
                                        <span className="text-[10px] text-slate-400">
                                          +{ev.scores.length - 4} more criteria
                                        </span>
                                      )}
                                    </div>
                                  )}
                                </div>
                              </div>

                              <div className="flex items-center gap-2 shrink-0 md:self-center">
                                <a
                                  href={`/api/reports/evaluation?studentId=${ev.student?.id}&format=pdf`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="px-2.5 py-1.5 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors flex items-center gap-1 cursor-pointer"
                                  title="Preview Report PDF"
                                >
                                  <FileText className="w-3.5 h-3.5 text-slate-500" />
                                  PDF
                                </a>
                                <button
                                  type="button"
                                  disabled={actionLoading}
                                  onClick={() => handleBulkApproveEvaluations([ev.id], 'APPROVE')}
                                  className="px-3 py-1.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg shadow-xs transition-colors flex items-center gap-1 cursor-pointer"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                  Approve & Sanction
                                </button>
                                <button
                                  type="button"
                                  disabled={actionLoading}
                                  onClick={() => openRejectModal([ev.id])}
                                  className="px-2.5 py-1.5 text-xs font-semibold text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg transition-colors flex items-center gap-1 cursor-pointer"
                                >
                                  <X className="w-3.5 h-3.5" />
                                  Reject
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </>
                  )}
                  <div className="flex justify-end pt-1">
                    <Link href="/evaluations" className="text-xs font-semibold text-blue-600 hover:underline">
                      Open Evaluations & Scorecards Management →
                    </Link>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TEACHER DASHBOARD */}
        {isTeacher && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
              <StatsCard
                title="Assigned Cohort"
                value={loading ? '...' : stats?.assignedStudents ?? 0}
                icon={Users}
                color="blue"
              />
              <StatsCard
                title="Active Students"
                value={loading ? '...' : stats?.activeStudents ?? 0}
                icon={GraduationCap}
                color="blue"
              />
              <StatsCard
                title="Pending Submissions"
                value={loading ? '...' : stats?.pendingReviews ?? 0}
                icon={FileCheck2}
                color="rose"
              />
              <StatsCard
                title="Pending Evaluations"
                value={loading ? '...' : stats?.pendingEvaluationsCount ?? 0}
                icon={Award}
                color="amber"
              />
              <StatsCard
                title="Cohort Avg Attendance"
                value={loading ? '...' : `${stats?.avgAttendance ?? 0}%`}
                icon={CalendarCheck}
                color="emerald"
              />
            </div>

            {/* Pending Submissions Needing Review */}
            <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm p-5">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider">
                  Pending Submissions Needing Your Review
                </h3>
                <Link href="/submissions" className="text-xs font-semibold text-blue-600 hover:underline">
                  All Submissions →
                </Link>
              </div>

              {stats?.recentSubmissions?.length === 0 ? (
                <div className="text-center py-8 text-slate-400 text-xs">
                  <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-2" />
                  All student submissions have been evaluated! No pending reviews.
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {stats?.recentSubmissions?.map((sub: any) => (
                    <div key={sub.id} className="py-3 flex items-center justify-between gap-4">
                      <div>
                        <h4 className="text-sm font-semibold text-slate-800">{sub.assignment.title}</h4>
                        <p className="text-xs text-slate-500">
                          By <span className="font-medium text-slate-700">{sub.student.name}</span> ({sub.student.universityId})
                        </p>
                      </div>
                      <Link
                        href={`/submissions/${sub.id}`}
                        className="px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 shadow-xs"
                      >
                        Review PDF Work
                      </Link>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Student Evaluation Reports Needing Mentor Review */}
            <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
                <div>
                  <div className="flex items-center gap-2">
                    <Award className="w-4 h-4 text-amber-600" />
                    <h3 className="text-sm font-bold text-slate-900 tracking-tight">
                      Student Evaluation Reports Awaiting Mentor Review
                    </h3>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Review candidate project implementation details, self-ratings, and approve or reject submissions
                  </p>
                </div>
                <Link href="/evaluations" className="text-xs font-semibold text-blue-600 hover:underline">
                  All Evaluations →
                </Link>
              </div>

              {(!stats?.pendingEvaluationsList || stats?.pendingEvaluationsList?.length === 0) ? (
                <div className="text-center py-8 text-slate-400 text-xs">
                  <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-2" />
                  All student evaluation reports in your cohort have been certified! No pending evaluations.
                </div>
              ) : (
                <div className="space-y-3">
                  {/* Bulk action toolbar */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-amber-50/60 p-3 rounded-xl border border-amber-100 text-xs">
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        id="teacherSelectAllEvals"
                        checked={
                          stats.pendingEvaluationsList.length > 0 &&
                          selectedEvaluationIds.length === stats.pendingEvaluationsList.length
                        }
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedEvaluationIds(stats.pendingEvaluationsList.map((ev: any) => ev.id));
                          } else {
                            setSelectedEvaluationIds([]);
                          }
                        }}
                        className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                      />
                      <label htmlFor="teacherSelectAllEvals" className="font-semibold text-amber-900 cursor-pointer">
                        {selectedEvaluationIds.length > 0
                          ? `${selectedEvaluationIds.length} of ${stats.pendingEvaluationsList.length} report(s) selected`
                          : `Select All (${stats.pendingEvaluationsList.length} pending review)`}
                      </label>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap">
                      {selectedEvaluationIds.length > 0 && (
                        <>
                          <button
                            type="button"
                            disabled={actionLoading}
                            onClick={() => handleBulkApproveEvaluations(selectedEvaluationIds, 'APPROVE')}
                            className="px-3.5 py-1.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                            Bulk Approve ({selectedEvaluationIds.length})
                          </button>
                          <button
                            type="button"
                            disabled={actionLoading}
                            onClick={() => openRejectModal(selectedEvaluationIds)}
                            className="px-3.5 py-1.5 text-xs font-semibold text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg transition-colors flex items-center gap-1 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                            Reject Selected ({selectedEvaluationIds.length})
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        disabled={actionLoading}
                        onClick={() => {
                          const ids = stats.pendingEvaluationsList.map((ev: any) => ev.id);
                          handleBulkApproveEvaluations(ids, 'APPROVE');
                        }}
                        className="px-3.5 py-1.5 text-xs font-bold text-amber-900 bg-amber-100 hover:bg-amber-200 border border-amber-300 rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                        Approve All ({stats.pendingEvaluationsList.length})
                      </button>
                    </div>
                  </div>

                  {/* Items list */}
                  <div className="divide-y divide-slate-100 border border-slate-100 rounded-xl overflow-hidden">
                    {stats.pendingEvaluationsList.map((ev: any) => {
                      const isSelected = selectedEvaluationIds.includes(ev.id);
                      return (
                        <div
                          key={ev.id}
                          className={`p-4 flex flex-col md:flex-row md:items-start justify-between gap-4 transition-colors ${
                            isSelected ? 'bg-amber-50/40' : 'hover:bg-slate-50/70'
                          }`}
                        >
                          <div className="flex items-start gap-3 flex-1">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setSelectedEvaluationIds((prev) => [...prev, ev.id]);
                                } else {
                                  setSelectedEvaluationIds((prev) => prev.filter((id) => id !== ev.id));
                                }
                              }}
                              className="mt-1 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                            />
                            <div className="space-y-1.5 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-xs font-bold text-slate-900">{ev.student?.name}</span>
                                <span className="text-[11px] font-mono text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded border border-blue-200 font-semibold">
                                  {ev.student?.universityId}
                                </span>
                                <span className="text-[11px] text-slate-500">• {ev.template?.name || 'Evaluation Report'}</span>
                                <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                                  Self-Score: {ev.percentage || 0}% ({ev.totalScore || 0}/{ev.maxPossibleScore || 100})
                                </span>
                              </div>

                              {ev.teacherComments && (
                                <div className="text-xs text-slate-700 bg-slate-50 p-2.5 rounded-lg border border-slate-200">
                                  <span className="font-semibold text-slate-900 block mb-0.5 text-[11px] uppercase tracking-wider">
                                    Project Summary & Implementation:
                                  </span>
                                  <p className="line-clamp-2 italic text-slate-600">&ldquo;{ev.teacherComments}&rdquo;</p>
                                </div>
                              )}

                              {ev.finalRemarks && (
                                <p className="text-xs text-slate-600">
                                  <strong className="text-slate-800">Learning Outcomes:</strong> {ev.finalRemarks}
                                </p>
                              )}

                              {ev.scores && ev.scores.length > 0 && (
                                <div className="flex flex-wrap gap-1.5 pt-1">
                                  {ev.scores.slice(0, 4).map((sc: any, idx: number) => (
                                    <span
                                      key={idx}
                                      className="text-[10px] bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md border border-slate-200"
                                    >
                                      {sc.categoryName}: <strong>{sc.score}/{sc.maxScore}</strong>
                                    </span>
                                  ))}
                                  {ev.scores.length > 4 && (
                                    <span className="text-[10px] text-slate-400">
                                      +{ev.scores.length - 4} more criteria
                                    </span>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0 md:self-center">
                            <a
                              href={`/api/reports/evaluation?studentId=${ev.student?.id}&format=pdf`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-2.5 py-1.5 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors flex items-center gap-1 cursor-pointer"
                              title="Preview Draft PDF"
                            >
                              <FileText className="w-3.5 h-3.5 text-slate-500" />
                              PDF
                            </a>
                            <button
                              type="button"
                              disabled={actionLoading}
                              onClick={() => handleBulkApproveEvaluations([ev.id], 'APPROVE')}
                              className="px-3 py-1.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg shadow-xs transition-colors flex items-center gap-1 cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5" />
                              Approve
                            </button>
                            <button
                              type="button"
                              disabled={actionLoading}
                              onClick={() => openRejectModal([ev.id])}
                              className="px-2.5 py-1.5 text-xs font-semibold text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg transition-colors flex items-center gap-1 cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                              Reject
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* STUDENT DASHBOARD */}
        {isStudent && (
          <div className="space-y-6">
            {/* Progress & Overview Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              <div className="bg-white rounded-xl p-5 border border-blue-200 shadow-sm md:col-span-1 flex flex-col justify-between">
                <div>
                  <p className="text-xs font-bold text-blue-700 uppercase tracking-wider">Overall Progress</p>
                  <div className="flex items-baseline gap-2 mt-2">
                    <span className="text-4xl font-extrabold text-slate-900">
                      {loading ? '...' : `${stats?.overallProgress ?? 0}%`}
                    </span>
                    <StatusBadge status={stats?.profile?.status || 'ACTIVE'} size="sm" />
                  </div>
                </div>
                <div className="mt-4">
                  <div className="h-2.5 w-full bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-blue-600 to-blue-500 rounded-full transition-all duration-500"
                      style={{ width: `${stats?.overallProgress ?? 0}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-slate-500 mt-2">
                    Calculated from Attendance (30%), Assignments (40%) and Evaluation (30%).
                  </p>
                </div>
              </div>

              <StatsCard
                title="Attendance Compliance"
                value={loading ? '...' : `${stats?.attendancePercentage ?? 0}%`}
                subtitle="Minimum requirement: 80%"
                icon={CalendarCheck}
                color={stats?.attendancePercentage >= 80 ? 'emerald' : 'amber'}
              />

              <StatsCard
                title="Assignments Progress"
                value={
                  loading
                    ? '...'
                    : `${stats?.completedAssignments ?? 0} / ${stats?.totalAssignments ?? 0}`
                }
                subtitle={`${stats?.assignmentCompletionPercentage ?? 0}% Completed`}
                icon={FileCheck2}
                color="blue"
              />

              <StatsCard
                title="Mentor Evaluation"
                value={
                  loading
                    ? '...'
                    : stats?.latestEvaluation
                    ? `Grade ${stats.latestEvaluation.grade} (${stats.latestEvaluation.percentage}%)`
                    : 'Pending'
                }
                subtitle={stats?.latestEvaluation ? 'Scorecard published' : 'Awaiting mentor evaluation'}
                icon={Award}
                color={stats?.latestEvaluation ? 'blue' : 'amber'}
              />
            </div>

            {/* Quick Actions & Recent Submissions */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm p-5 lg:col-span-2">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider">
                    Recent Submissions & Feedback
                  </h3>
                  <Link href="/assignments" className="text-xs font-semibold text-blue-600 hover:underline">
                    View All Tasks →
                  </Link>
                </div>

                {stats?.recentSubmissions?.length === 0 ? (
                  <p className="text-xs text-slate-400 py-6 text-center">
                    You haven&apos;t uploaded any assignment submissions yet.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {stats?.recentSubmissions?.map((sub: any) => (
                      <div key={sub.id} className="py-3 flex items-center justify-between">
                        <div>
                          <p className="text-sm font-semibold text-slate-800">{sub.assignment.title}</p>
                          <p className="text-xs text-slate-500">
                            Version {sub.currentVersion} • Marks: {sub.marks !== null ? `${sub.marks} pts` : 'Pending'}
                          </p>
                          {sub.feedback && (
                            <p className="text-xs text-slate-600 mt-1 italic bg-slate-50 p-1.5 rounded-lg border border-slate-100">
                              &ldquo;{sub.feedback}&rdquo;
                            </p>
                          )}
                        </div>
                        <StatusBadge status={sub.status} />
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Official Internship Reports Card */}
              <div className="bg-gradient-to-br from-blue-50 to-white border border-blue-200 rounded-xl p-5 flex flex-col justify-between">
                <div>
                  <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center mb-3 shadow-md shadow-blue-500/20">
                    <Award className="w-6 h-6" />
                  </div>
                  <h4 className="text-sm font-bold text-slate-900">Official Internship Reports</h4>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                    Download your verified Attendance Report or Evaluation Scorecard.
                  </p>
                </div>

                <div className="mt-5 space-y-2">
                  <Link
                    href="/evaluations"
                    className="w-full py-2 px-3 text-xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Award className="w-3.5 h-3.5 text-emerald-600" />
                    {stats?.latestEvaluation ? 'Review / Edit Evaluation Details' : 'Enter Evaluation Report Details'}
                  </Link>
                  <a
                    href="/api/reports/evaluation?format=pdf"
                    download
                    className="w-full py-2 px-3 text-xs font-semibold text-blue-700 bg-white border border-blue-200 hover:bg-blue-50 rounded-lg flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Award className="w-3.5 h-3.5 text-blue-600" />
                    Download Evaluation Report
                  </a>
                  <Link
                    href="/reports"
                    className="w-full py-2 px-3 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-xs flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    Open Report Center
                  </Link>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Quick Review Modal for Admin */}
      <Modal
        isOpen={!!quickReviewSub}
        onClose={() => setQuickReviewSub(null)}
        title="Approve & Grade Submission"
        description={`Reviewing work submitted by ${quickReviewSub?.student?.name} for "${quickReviewSub?.assignment?.title}"`}
        maxWidth="lg"
      >
        {quickReviewSub && (
          <form onSubmit={handleQuickReviewSubmit} className="space-y-4">
            <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl space-y-1 text-xs text-blue-900">
              <p>
                <span className="font-bold">Student:</span> {quickReviewSub.student?.name} ({quickReviewSub.student?.universityId})
              </p>
              <p>
                <span className="font-bold">Assignment:</span> {quickReviewSub.assignment?.title} (Max Marks: {quickReviewSub.assignment?.maxMarks || 100} pts)
              </p>
              {quickReviewSub.versions?.[0]?.fileUrl && (
                <div className="pt-1.5 flex items-center gap-2">
                  <a
                    href={quickReviewSub.versions[0].fileUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-bold text-blue-700 underline"
                  >
                    <Paperclip className="w-3.5 h-3.5" />
                    View Uploaded PDF Document ({quickReviewSub.versions[0].fileName})
                  </a>
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                Review Action Decision
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setQuickAction('APPROVED')}
                  className={`py-2 px-3 text-xs font-bold rounded-lg border flex items-center justify-center gap-1 transition-all cursor-pointer ${
                    quickAction === 'APPROVED'
                      ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <Check className="w-3.5 h-3.5" />
                  Approve
                </button>
                <button
                  type="button"
                  onClick={() => setQuickAction('REJECTED')}
                  className={`py-2 px-3 text-xs font-bold rounded-lg border flex items-center justify-center gap-1 transition-all cursor-pointer ${
                    quickAction === 'REJECTED'
                      ? 'bg-rose-600 text-white border-rose-600 shadow-sm'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  Reject
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                Score / Marks Awarded{' '}
                {quickAction === 'APPROVED'
                  ? `(out of ${quickReviewSub.assignment?.maxMarks || 100})`
                  : '(Optional)'}
              </label>
              <input
                type="number"
                min={0}
                max={quickReviewSub.assignment?.maxMarks || 100}
                value={quickMarks}
                onChange={(e) => setQuickMarks(e.target.value === '' ? ('' as any) : Number(e.target.value))}
                placeholder={quickAction === 'APPROVED' ? 'e.g. 85' : 'Optional marks'}
                className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 font-bold"
                required={quickAction === 'APPROVED'}
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                Evaluator Feedback / Remarks
              </label>
              <textarea
                rows={2}
                value={quickFeedback}
                onChange={(e) => setQuickFeedback(e.target.value)}
                placeholder={
                  quickAction === 'APPROVED'
                    ? 'Feedback on solution (optional)...'
                    : 'Reason for rejection (optional)...'
                }
                className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setQuickReviewSub(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={actionLoading}
                className="px-5 py-2 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-sm transition-colors cursor-pointer"
              >
                {actionLoading ? 'Saving...' : 'Confirm & Save Review'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Evaluation Rejection Modal for Admin & Mentor */}
      <Modal
        isOpen={rejectModalOpen}
        onClose={() => setRejectModalOpen(false)}
        title="Reject Evaluation Report"
        description={`Rejecting ${rejectingEvalIds.length} evaluation report(s) and returning to candidate for revision`}
        maxWidth="md"
      >
        <div className="space-y-4">
          <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-900 space-y-1">
            <p className="font-bold">Please specify reasons for rejection:</p>
            <p className="text-[11px] text-rose-700">
              The student will receive this feedback and will be instructed to edit and resubmit their report content details.
            </p>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
              Feedback & Required Revisions <span className="text-rose-500">*</span>
            </label>
            <textarea
              rows={3}
              required
              placeholder="e.g. Please provide a more detailed project work summary, explain the architecture, and correct rubric evidence."
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:bg-white"
            />
          </div>

          <div className="pt-2 border-t border-slate-100 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setRejectModalOpen(false)}
              className="px-4 py-2 text-xs font-medium text-slate-600 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={actionLoading}
              onClick={confirmRejection}
              className="px-4 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-lg shadow-sm transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              {actionLoading ? 'Rejecting...' : 'Confirm Rejection'}
            </button>
          </div>
        </div>
      </Modal>
    </DashboardLayout>
  );
}

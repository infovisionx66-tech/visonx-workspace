'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { useAuth } from '@/context/AuthContext';
import { DataTable, Column } from '@/components/ui/DataTable';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Modal } from '@/components/ui/Modal';
import {
  Award,
  Plus,
  Eye,
  Edit2,
  FileDown,
  CheckCircle2,
  Check,
  X,
  AlertCircle,
  FileText,
  Clock,
  Send,
  Sparkles,
} from 'lucide-react';
import { format } from 'date-fns';

export default function EvaluationsPage() {
  const { user } = useAuth();
  const [evaluations, setEvaluations] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Filter & Search State
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'SUBMITTED' | 'PUBLISHED'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedEvalIds, setSelectedEvalIds] = useState<string[]>([]);
  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [rejectingEvalIds, setRejectingEvalIds] = useState<string[]>([]);
  const [rejectionReason, setRejectionReason] = useState('');
  const [actionLoading, setActionLoading] = useState(false);
  const [actionMessage, setActionMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [studentModalOpen, setStudentModalOpen] = useState(false);
  const [students, setStudents] = useState<any[]>([]);
  const [templates, setTemplates] = useState<any[]>([]);

  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [selectedTemplateId, setSelectedTemplateId] = useState('');
  const [scores, setScores] = useState<Array<{ categoryName: string; score: number; maxScore: number; comments: string }>>([]);
  const [teacherComments, setTeacherComments] = useState('');
  const [finalRemarks, setFinalRemarks] = useState('');
  const [evalStatus, setEvalStatus] = useState<'DRAFT' | 'PUBLISHED'>('PUBLISHED');
  const [submitting, setSubmitting] = useState(false);

  const isStudent = user?.role === 'STUDENT';
  const isAdmin = user?.role === 'SUPER_ADMIN' || user?.role === 'ADMIN';
  const isTeacher = user?.role === 'TEACHER';
  const isCollege = user?.role === 'COLLEGE';
  const isCollegeTeacher = user?.role === 'COLLEGE_TEACHER';
  const isViewOnly = isCollege || isCollegeTeacher;
  const canCreate = (isAdmin || isTeacher) && !isViewOnly;
  const canReview = (isAdmin || isTeacher) && !isViewOnly;
  const canApprove = canReview;

  const fetchEvaluations = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/evaluations');
      const data = await res.json();
      if (data.success) setEvaluations(data.data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEvaluations();

    if (canCreate) {
      const loadAux = async () => {
        const [stRes, tRes] = await Promise.all([
          fetch('/api/students?pageSize=100'),
          fetch('/api/evaluation-templates'),
        ]);
        const [stData, tData] = await Promise.all([stRes.json(), tRes.json()]);
        if (stData.success) {
          setStudents(stData.data);
          if (stData.data.length > 0) setSelectedStudentId(stData.data[0].id);
        }
        if (tData.success) {
          setTemplates(tData.data);
          if (tData.data.length > 0) {
            setSelectedTemplateId(tData.data[0].id);
            setScores(
              tData.data[0].categories.map((c: any) => ({
                categoryName: c.name,
                score: Math.round(c.maxScore * 0.85),
                maxScore: c.maxScore,
                comments: 'Good demonstration',
              }))
            );
          }
        }
      };
      loadAux();
    } else if (isStudent) {
      // Students load evaluation templates to enter report content details
      const loadStudentTemplates = async () => {
        try {
          const res = await fetch('/api/evaluation-templates');
          const data = await res.json();
          if (data.success && data.data.length > 0) {
            setTemplates(data.data);
            if (!selectedTemplateId) {
              setSelectedTemplateId(data.data[0].id);
              setScores(
                data.data[0].categories.map((c: any) => ({
                  categoryName: c.name,
                  score: Math.round(c.maxScore * 0.85),
                  maxScore: c.maxScore,
                  comments: '',
                }))
              );
            }
          }
        } catch (e) {
          console.error('Failed to load student evaluation templates:', e);
        }
      };
      loadStudentTemplates();
    }
  }, [canCreate, isStudent]);

  // When templates or evaluations change, populate student modal if student already has a record
  const studentEval = isStudent && evaluations.length > 0 ? evaluations[0] : null;

  useEffect(() => {
    if (studentEval) {
      if (studentEval.templateId) setSelectedTemplateId(studentEval.templateId);
      if (studentEval.teacherComments) setTeacherComments(studentEval.teacherComments);
      if (studentEval.finalRemarks) setFinalRemarks(studentEval.finalRemarks);
      if (studentEval.scores && studentEval.scores.length > 0) {
        setScores(
          studentEval.scores.map((sc: any) => ({
            categoryName: sc.categoryName,
            score: sc.score,
            maxScore: sc.maxScore,
            comments: sc.comments || '',
          }))
        );
      }
    }
  }, [studentEval]);

  // When template changes, update score fields
  const handleTemplateChange = (tmplId: string) => {
    setSelectedTemplateId(tmplId);
    const tmpl = templates.find((t) => t.id === tmplId);
    if (tmpl) {
      setScores(
        tmpl.categories.map((c: any) => ({
          categoryName: c.name,
          score: Math.round(c.maxScore * 0.85),
          maxScore: c.maxScore,
          comments: '',
        }))
      );
    }
  };

  const handleScoreChange = (index: number, field: string, val: any) => {
    setScores((prev) => {
      const updated = [...prev];
      updated[index] = { ...updated[index], [field]: val };
      return updated;
    });
  };

  const currentTotal = scores.reduce((sum, s) => sum + (Number(s.score) || 0), 0);
  const currentMax = scores.reduce((sum, s) => sum + (Number(s.maxScore) || 0), 0);
  const currentPercent = currentMax > 0 ? Math.round((currentTotal / currentMax) * 100) : 0;

  // Handler for Admin/Teacher creating evaluation
  const handleSubmitEvaluation = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);

    try {
      const res = await fetch('/api/evaluations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentId: selectedStudentId,
          templateId: selectedTemplateId,
          scores,
          teacherComments,
          finalRemarks,
          status: evalStatus,
        }),
      });
      const data = await res.json();
      if (!data.success) {
        setActionMessage({ type: 'error', text: data.message || 'Failed to submit evaluation' });
      } else {
        setActionMessage({ type: 'success', text: 'Evaluation saved successfully!' });
        setModalOpen(false);
        fetchEvaluations();
      }
    } catch {
      setActionMessage({ type: 'error', text: 'An error occurred while saving evaluation' });
    } finally {
      setSubmitting(false);
      setTimeout(() => setActionMessage(null), 4000);
    }
  };

  // Handler for Student entering report content details
  const handleStudentSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);

    try {
      const res = await fetch('/api/evaluations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentId: user?.studentProfileId,
          templateId: selectedTemplateId,
          scores,
          teacherComments,
          finalRemarks,
          status: 'SUBMITTED',
        }),
      });
      const data = await res.json();
      if (!data.success) {
        setActionMessage({ type: 'error', text: data.message || 'Failed to submit evaluation details' });
      } else {
        setActionMessage({
          type: 'success',
          text: 'Your evaluation report details have been submitted! Awaiting administrator approval.',
        });
        setStudentModalOpen(false);
        fetchEvaluations();
      }
    } catch {
      setActionMessage({ type: 'error', text: 'An error occurred while submitting evaluation details' });
    } finally {
      setSubmitting(false);
      setTimeout(() => setActionMessage(null), 5000);
    }
  };

  // Handler for Admin & Mentor Approving or Rejecting Evaluations
  const handleBulkApprove = async (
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
              ? `Successfully approved and certified ${ids.length} evaluation report(s)! Candidate progress recalculated.`
              : `Rejected and returned ${ids.length} evaluation report(s) for revision.`,
        });
        setSelectedEvalIds([]);
        fetchEvaluations();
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
    await handleBulkApprove(rejectingEvalIds, 'REJECT', rejectionReason);
    setRejectModalOpen(false);
  };

  // Filter evaluations
  const filteredEvaluations = evaluations.filter((ev) => {
    const matchesStatus = statusFilter === 'ALL' || ev.status === statusFilter;
    const matchesSearch =
      !searchQuery ||
      ev.student?.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      ev.student?.universityId?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      ev.template?.name?.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesStatus && matchesSearch;
  });

  const pendingCount = evaluations.filter((ev) => ev.status === 'SUBMITTED').length;
  const publishedCount = evaluations.filter((ev) => ev.status === 'PUBLISHED').length;

  const columns: Column<any>[] = [
    ...(!isStudent && canReview
      ? [
          {
            header: (
              <input
                type="checkbox"
                aria-label="Select all evaluations"
                checked={
                  filteredEvaluations.length > 0 &&
                  selectedEvalIds.length === filteredEvaluations.length
                }
                onChange={(e) => {
                  if (e.target.checked) {
                    setSelectedEvalIds(filteredEvaluations.map((ev) => ev.id));
                  } else {
                    setSelectedEvalIds([]);
                  }
                }}
                className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
              />
            ),
            cell: (row: any) => (
              <input
                type="checkbox"
                aria-label={`Select evaluation for ${row.student?.name}`}
                checked={selectedEvalIds.includes(row.id)}
                onChange={(e) => {
                  if (e.target.checked) {
                    setSelectedEvalIds((prev) => [...prev, row.id]);
                  } else {
                    setSelectedEvalIds((prev) => prev.filter((id) => id !== row.id));
                  }
                }}
                className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
              />
            ),
            className: 'w-10 text-center',
          },
        ]
      : []),
    {
      header: 'Student Name',
      cell: (row) => (
        <div>
          <span className="font-bold text-slate-900 block">{row.student?.name}</span>
          <span className="font-mono text-xs text-blue-700">{row.student?.universityId}</span>
        </div>
      ),
    },
    {
      header: 'Evaluation Template',
      cell: (row) => <span className="font-medium text-slate-700">{row.template?.name}</span>,
    },
    {
      header: 'Score Details',
      cell: (row) => (
        <div>
          <span className="font-extrabold text-slate-900 text-sm block">
            {row.totalScore} / {row.maxPossibleScore} ({row.percentage}%)
          </span>
          {row.teacherComments && (
            <span className="text-[11px] text-slate-400 italic line-clamp-1">
              {row.teacherComments}
            </span>
          )}
        </div>
      ),
    },
    {
      header: 'Grade',
      cell: (row) => (
        <span className="px-2.5 py-0.5 text-xs font-bold rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
          Grade {row.grade || 'A'}
        </span>
      ),
    },
    {
      header: 'Evaluator',
      cell: (row) => <span className="text-xs text-slate-600 font-medium">{row.teacher?.name}</span>,
    },
    {
      header: 'Status',
      cell: (row) => <StatusBadge status={row.status} size="sm" />,
    },
    {
      header: 'Actions',
      cell: (row) => (
        <div className="flex items-center gap-1.5 flex-wrap">
          {canReview && row.status === 'SUBMITTED' && (
            <>
              <button
                type="button"
                disabled={actionLoading}
                onClick={() => handleBulkApprove([row.id], 'APPROVE')}
                className="px-2.5 py-1 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg shadow-xs transition-colors flex items-center gap-1 cursor-pointer"
                title="Sanction & Publish Scorecard"
              >
                <Check className="w-3.5 h-3.5" />
                Approve
              </button>
              <button
                type="button"
                disabled={actionLoading}
                onClick={() => openRejectModal([row.id])}
                className="px-2.5 py-1 text-xs font-semibold text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg transition-colors flex items-center gap-1 cursor-pointer"
                title="Reject & Request Revision"
              >
                <X className="w-3.5 h-3.5" />
                Reject
              </button>
            </>
          )}

          {canReview && row.status === 'PUBLISHED' && (
            <button
              type="button"
              disabled={actionLoading}
              onClick={() => openRejectModal([row.id])}
              className="px-2 py-1 text-xs font-semibold text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg transition-colors flex items-center gap-1 cursor-pointer"
              title="Reject / Reopen for Revision"
            >
              <X className="w-3.5 h-3.5" />
              Reject
            </button>
          )}

          {!isStudent && (
            <Link
              href={`/students/${row.studentId}`}
              className="px-2.5 py-1 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
            >
              Profile
            </Link>
          )}

          <a
            href={
              isStudent
                ? '/api/reports/evaluation?format=pdf'
                : `/api/reports/evaluation?studentId=${row.studentId}&format=pdf`
            }
            target="_blank"
            download
            className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-xs transition-colors cursor-pointer"
            title="Download PDF Scorecard"
          >
            <FileDown className="w-3.5 h-3.5" />
            PDF
          </a>
        </div>
      ),
    },
  ];

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-slate-900 tracking-tight">
              {isStudent ? 'My Performance Evaluation' : 'Internship Evaluation & Scorecards'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {isStudent
                ? 'Enter your project content details, category self-ratings, and download your verified evaluation scorecard'
                : 'Review student report content submissions, bulk-approve performance assessments, and publish certified scorecards'}
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {isStudent && (
              <button
                type="button"
                onClick={() => setStudentModalOpen(true)}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-sm transition-colors cursor-pointer"
              >
                <Edit2 className="w-4 h-4" />
                {studentEval ? 'Edit Report Content Details' : 'Enter Report Content Details'}
              </button>
            )}

            {canCreate && (
              <button
                type="button"
                onClick={() => setModalOpen(true)}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-sm transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Complete New Evaluation
              </button>
            )}
          </div>
        </div>

        {/* Action message banner */}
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

        {/* Student Rejected / Returned for Revision Banner */}
        {isStudent && studentEval && (studentEval.status === 'REOPENED' || studentEval.status === 'DRAFT') && (
          <div className="bg-rose-50/80 border border-rose-200 rounded-2xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
                  <X className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-bold text-rose-900">
                      Evaluation Report Returned / Rejected by Mentor
                    </h3>
                    <StatusBadge status="REOPENED" size="sm" />
                  </div>
                  <p className="text-xs text-rose-700 mt-0.5">
                    Your mentor or administrator has reviewed your report and requested revisions. Please update the details and resubmit.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setStudentModalOpen(true)}
                className="px-4 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
              >
                <Edit2 className="w-3.5 h-3.5" />
                Edit & Resubmit Report Details
              </button>
            </div>

            {studentEval.finalRemarks && (
              <div className="p-3.5 bg-white rounded-xl border border-rose-200 text-xs">
                <span className="font-bold text-rose-950 block text-[11px] uppercase tracking-wider mb-1">
                  Mentor Feedback & Rejection Reason:
                </span>
                <p className="text-rose-800 font-medium italic">&ldquo;{studentEval.finalRemarks}&rdquo;</p>
              </div>
            )}
          </div>
        )}

        {/* Student Pending Submission Banner (when submitted but not yet published) */}
        {isStudent && studentEval && studentEval.status === 'SUBMITTED' && (
          <div className="bg-amber-50/70 border border-amber-200/80 rounded-2xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                  <Clock className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-bold text-amber-900">
                      Evaluation Report Details Submitted (Pending Admin Sanction)
                    </h3>
                    <StatusBadge status="SUBMITTED" size="sm" />
                  </div>
                  <p className="text-xs text-amber-700 mt-0.5">
                    Your project content and self-evaluation have been sent to your administrator for bulk sanctioning and final certification.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setStudentModalOpen(true)}
                  className="px-3 py-1.5 text-xs font-semibold text-amber-900 bg-white border border-amber-300 hover:bg-amber-100 rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                  Edit Submitted Details
                </button>
                <a
                  href="/api/reports/evaluation?format=pdf&download=true"
                  download
                  className="px-3 py-1.5 text-xs font-semibold text-white bg-amber-700 hover:bg-amber-800 rounded-lg shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <FileDown className="w-3.5 h-3.5" />
                  Draft PDF Report
                </a>
              </div>
            </div>

            {/* Display submitted preview */}
            <div className="p-3.5 bg-white/80 rounded-xl border border-amber-200 space-y-2 text-xs">
              {studentEval.teacherComments && (
                <div>
                  <span className="font-bold text-amber-950 block text-[11px] uppercase tracking-wider">
                    Project Work & Content Summary:
                  </span>
                  <p className="text-slate-700 italic mt-0.5">&ldquo;{studentEval.teacherComments}&rdquo;</p>
                </div>
              )}
              {studentEval.finalRemarks && (
                <div className="pt-1 border-t border-amber-100">
                  <span className="font-bold text-amber-950 block text-[11px] uppercase tracking-wider">
                    Key Learning Outcomes:
                  </span>
                  <p className="text-slate-700 mt-0.5">{studentEval.finalRemarks}</p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Student Certified Scorecard Hero (when published) */}
        {studentEval && studentEval.status === 'PUBLISHED' && (
          <div className="bg-white rounded-2xl border border-blue-200/80 shadow-sm p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center border border-blue-100 shrink-0">
                  <Award className="w-6 h-6" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-bold text-slate-900">{studentEval.template?.name}</h3>
                    <StatusBadge status={studentEval.status} size="sm" />
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Evaluated & Certified by <strong className="text-slate-700">{studentEval.teacher?.name}</strong> •{' '}
                    {studentEval.student?.internshipSubject?.name}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setStudentModalOpen(true)}
                  className="px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                  Update Details
                </button>
                <a
                  href="/api/reports/evaluation?format=pdf&download=true"
                  download
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-sm transition-all cursor-pointer"
                >
                  <FileDown className="w-4 h-4" />
                  Download Evaluation Report (PDF)
                </a>
              </div>
            </div>

            {/* Score Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div className="p-4 bg-slate-50 rounded-xl border border-slate-100">
                <p className="text-xs text-slate-400 font-medium">Final Percentage</p>
                <p className="text-2xl font-extrabold text-blue-600 mt-1">{studentEval.percentage}%</p>
              </div>
              <div className="p-4 bg-slate-50 rounded-xl border border-slate-100">
                <p className="text-xs text-slate-400 font-medium">Earned Score</p>
                <p className="text-2xl font-extrabold text-slate-900 mt-1">
                  {studentEval.totalScore}{' '}
                  <span className="text-xs text-slate-400 font-normal">/ {studentEval.maxPossibleScore}</span>
                </p>
              </div>
              <div className="p-4 bg-slate-50 rounded-xl border border-slate-100">
                <p className="text-xs text-slate-400 font-medium">Official Grade</p>
                <p className="text-2xl font-extrabold text-emerald-600 mt-1">Grade {studentEval.grade || 'A'}</p>
              </div>
              <div className="p-4 bg-slate-50 rounded-xl border border-slate-100">
                <p className="text-xs text-slate-400 font-medium">Status</p>
                <div className="mt-1">
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Certified
                  </span>
                </div>
              </div>
            </div>

            {/* Rubric Category Breakdown */}
            {studentEval.scores && studentEval.scores.length > 0 && (
              <div className="space-y-2 pt-2">
                <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Category Assessment Breakdown
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {studentEval.scores.map((sc: any) => (
                    <div
                      key={sc.id}
                      className="p-3 bg-slate-50/70 border border-slate-200/80 rounded-xl text-xs flex items-center justify-between"
                    >
                      <div>
                        <p className="font-semibold text-slate-800">{sc.categoryName}</p>
                        {sc.comments && <p className="text-[11px] text-slate-500 italic mt-0.5">{sc.comments}</p>}
                      </div>
                      <span className="font-bold text-slate-900 bg-white px-2.5 py-1 rounded-lg border border-slate-200">
                        {sc.score} / {sc.maxScore}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Mentor Remarks */}
            {(studentEval.teacherComments || studentEval.finalRemarks) && (
              <div className="p-4 bg-blue-50/50 rounded-xl border border-blue-100 space-y-2 text-xs">
                {studentEval.teacherComments && (
                  <div>
                    <span className="font-bold text-blue-900 block mb-0.5">Project Work & Content:</span>
                    <p className="text-slate-700 italic">&ldquo;{studentEval.teacherComments}&rdquo;</p>
                  </div>
                )}
                {studentEval.finalRemarks && (
                  <div>
                    <span className="font-bold text-blue-900 block mb-0.5">Academic Lead Remarks:</span>
                    <p className="text-slate-700">{studentEval.finalRemarks}</p>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Student Empty State: Prompt to enter report details */}
        {isStudent && !studentEval && !loading && (
          <div className="bg-gradient-to-br from-blue-50 via-white to-indigo-50/30 rounded-2xl border border-blue-200 shadow-sm p-8 text-center space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-blue-600 text-white flex items-center justify-center mx-auto shadow-md shadow-blue-500/20">
              <Sparkles className="w-7 h-7" />
            </div>
            <div className="max-w-md mx-auto space-y-1.5">
              <h3 className="text-lg font-bold text-slate-900 tracking-tight">
                Submit Your Performance Evaluation Report
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Provide your internship project overview, tasks undertaken, category self-ratings, and key learning outcomes to generate your formal evaluation report for administrator bulk sanctioning.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setStudentModalOpen(true)}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-md shadow-blue-500/20 transition-all cursor-pointer"
            >
              <Edit2 className="w-4 h-4" />
              Enter Report Content Details Now
            </button>
          </div>
        )}

        {/* Admin / Teacher Table with Tabs and Bulk Approval Toolbar */}
        {!isStudent && (
          <div className="space-y-4">
            {/* Status Filter Tabs */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-3 rounded-2xl border border-slate-200/80 shadow-xs">
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => setStatusFilter('ALL')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    statusFilter === 'ALL'
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                  }`}
                >
                  All ({evaluations.length})
                </button>
                <button
                  type="button"
                  onClick={() => setStatusFilter('SUBMITTED')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                    statusFilter === 'SUBMITTED'
                      ? 'bg-amber-600 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                  }`}
                >
                  <Clock className="w-3.5 h-3.5" />
                  Pending Approval ({pendingCount})
                </button>
                <button
                  type="button"
                  onClick={() => setStatusFilter('PUBLISHED')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                    statusFilter === 'PUBLISHED'
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Published ({publishedCount})
                </button>
              </div>

              {/* Bulk Action Toolbar */}
              {canReview && selectedEvalIds.length > 0 && (
                <div className="flex items-center gap-2 bg-blue-50 p-1.5 px-3 rounded-xl border border-blue-200">
                  <span className="text-xs font-bold text-blue-900">
                    {selectedEvalIds.length} selected
                  </span>
                  <button
                    type="button"
                    disabled={actionLoading}
                    onClick={() => handleBulkApprove(selectedEvalIds, 'APPROVE')}
                    className="px-3 py-1 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg shadow-xs transition-colors flex items-center gap-1 cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    Bulk Approve Selected
                  </button>
                  <button
                    type="button"
                    disabled={actionLoading}
                    onClick={() => openRejectModal(selectedEvalIds)}
                    className="px-2.5 py-1 text-xs font-semibold text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg transition-colors flex items-center gap-1 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                    Reject Selected
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedEvalIds([])}
                    className="text-xs text-slate-500 hover:text-slate-800 ml-1 cursor-pointer"
                  >
                    Clear
                  </button>
                </div>
              )}
            </div>

            <DataTable
              columns={columns}
              data={filteredEvaluations}
              loading={loading}
              searchPlaceholder="Search student, university ID, or template..."
              searchValue={searchQuery}
              onSearchChange={setSearchQuery}
              emptyMessage={
                statusFilter === 'SUBMITTED'
                  ? 'No pending evaluation reports awaiting sanctioning.'
                  : 'No evaluation reports found matching your criteria.'
              }
            />
          </div>
        )}

        {/* Student Report Content Entry Modal */}
        <Modal
          isOpen={studentModalOpen}
          onClose={() => setStudentModalOpen(false)}
          title="Internship Performance Report Details"
          description="Enter your project details, category self-ratings, and key learning outcomes"
          maxWidth="2xl"
        >
          <form onSubmit={handleStudentSubmitReport} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                Evaluation Template <span className="text-rose-500">*</span>
              </label>
              <select
                value={selectedTemplateId}
                onChange={(e) => handleTemplateChange(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg font-medium text-slate-800"
                required
              >
                {templates.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.totalMarks || 100} Marks)
                  </option>
                ))}
              </select>
              <p className="text-[11px] text-slate-400 mt-1">
                Select the assessment rubric corresponding to your internship track.
              </p>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                Project Work & Implementation Summary <span className="text-rose-500">*</span>
              </label>
              <textarea
                rows={3}
                required
                placeholder="Describe your internship project, modules developed, frameworks/tools used, and architecture overview..."
                value={teacherComments}
                onChange={(e) => setTeacherComments(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:bg-white"
              />
              <p className="text-[11px] text-slate-400 mt-1">
                This content will appear as the core project description in your official evaluation report.
              </p>
            </div>

            {/* Rubric Table for Student Self-Assessment */}
            <div className="border border-slate-200 rounded-xl overflow-hidden">
              <div className="bg-blue-50/70 p-2.5 border-b border-blue-100 flex items-center justify-between text-xs">
                <span className="font-bold text-blue-900 uppercase">
                  Assessment Criteria & Self-Rating
                </span>
                <span className="font-bold text-blue-900">
                  Total: {currentTotal} / {currentMax} ({currentPercent}%)
                </span>
              </div>

              <div className="divide-y divide-slate-100 max-h-60 overflow-y-auto">
                {scores.map((sc, idx) => (
                  <div key={idx} className="p-3 bg-white flex flex-col sm:flex-row items-stretch sm:items-center gap-3 text-xs">
                    <div className="flex-1 space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-800">{sc.categoryName}</span>
                        <span className="text-[11px] text-slate-400 sm:hidden">Max: {sc.maxScore}</span>
                      </div>
                      <input
                        type="text"
                        placeholder="Tasks / evidence completed for this criteria..."
                        value={sc.comments}
                        onChange={(e) => handleScoreChange(idx, 'comments', e.target.value)}
                        className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded text-[11px] focus:bg-white"
                      />
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                      <label className="text-[11px] text-slate-500 font-medium">Self Score:</label>
                      <input
                        type="number"
                        min={0}
                        max={sc.maxScore}
                        required
                        value={sc.score}
                        onChange={(e) => handleScoreChange(idx, 'score', Number(e.target.value))}
                        className="w-16 px-2 py-1 bg-slate-50 border border-slate-200 rounded font-bold text-center text-xs focus:bg-white"
                      />
                      <span className="text-slate-400 font-medium text-xs">/ {sc.maxScore}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                Key Learning Outcomes & Final Remarks <span className="text-rose-500">*</span>
              </label>
              <textarea
                rows={2}
                required
                placeholder="Summarize key skills acquired, engineering methodologies learned, and internship conclusions..."
                value={finalRemarks}
                onChange={(e) => setFinalRemarks(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:bg-white"
              />
            </div>

            <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
              <span className="text-[11px] text-slate-400 italic">
                Report will be submitted with status: <strong>Pending Approval</strong>
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setStudentModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-600 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-sm cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  {submitting ? 'Submitting Details...' : 'Submit Report Details'}
                </button>
              </div>
            </div>
          </form>
        </Modal>

        {/* Evaluation Rubric Modal for Staff (Admin/Teacher) */}
        <Modal
          isOpen={modalOpen}
          onClose={() => setModalOpen(false)}
          title="Student Internship Evaluation"
          description="Evaluate candidate performance across structured rubric dimensions"
          maxWidth="2xl"
        >
          <form onSubmit={handleSubmitEvaluation} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Select Student <span className="text-rose-500">*</span>
                </label>
                <select
                  value={selectedStudentId}
                  onChange={(e) => setSelectedStudentId(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg"
                >
                  {students.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.name} ({st.universityId})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Evaluation Template
                </label>
                <select
                  value={selectedTemplateId}
                  onChange={(e) => handleTemplateChange(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg"
                >
                  {templates.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.totalMarks || 100} Marks)
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Rubric Table */}
            <div className="border border-slate-200 rounded-xl overflow-hidden">
              <div className="bg-blue-50/70 p-2.5 border-b border-blue-100 flex items-center justify-between text-xs">
                <span className="font-bold text-blue-900 uppercase">Assessment Criteria</span>
                <span className="font-bold text-blue-900">
                  Total: {currentTotal} / {currentMax} ({currentPercent}%)
                </span>
              </div>

              <div className="divide-y divide-slate-100 max-h-64 overflow-y-auto">
                {scores.map((sc, idx) => (
                  <div key={idx} className="p-3 bg-white flex items-center gap-3 text-xs">
                    <div className="flex-1">
                      <span className="font-bold text-slate-800 block">{sc.categoryName}</span>
                      <input
                        type="text"
                        placeholder="Mentor notes on this criteria..."
                        value={sc.comments}
                        onChange={(e) => handleScoreChange(idx, 'comments', e.target.value)}
                        className="mt-1 w-full px-2 py-1 bg-slate-50 border border-slate-200 rounded text-[11px]"
                      />
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <input
                        type="number"
                        min={0}
                        max={sc.maxScore}
                        required
                        value={sc.score}
                        onChange={(e) => handleScoreChange(idx, 'score', Number(e.target.value))}
                        className="w-16 px-2 py-1 bg-slate-50 border border-slate-200 rounded font-bold text-center"
                      />
                      <span className="text-slate-400 font-medium">/ {sc.maxScore}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                Detailed Feedback & Recommendations
              </label>
              <textarea
                rows={2}
                placeholder="Overall mentor comments on strengths and improvement areas..."
                value={teacherComments}
                onChange={(e) => setTeacherComments(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Final Remarks
                </label>
                <input
                  type="text"
                  placeholder="e.g. Successfully completed all criteria with distinction"
                  value={finalRemarks}
                  onChange={(e) => setFinalRemarks(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Publishing Status
                </label>
                <select
                  value={evalStatus}
                  onChange={(e) => setEvalStatus(e.target.value as any)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg font-semibold"
                >
                  <option value="PUBLISHED">PUBLISHED (Visible to student & reports)</option>
                  <option value="DRAFT">DRAFT (Staff review only)</option>
                </select>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 text-xs font-medium text-slate-600 bg-white border border-slate-200 rounded-lg cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-sm cursor-pointer"
              >
                {submitting ? 'Saving...' : 'Save Evaluation'}
              </button>
            </div>
          </form>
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
                The candidate will receive this feedback and will be instructed to edit and resubmit their report content details.
              </p>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                Feedback & Required Revisions <span className="text-rose-500">*</span>
              </label>
              <textarea
                rows={3}
                required
                placeholder="e.g. Please elaborate on module architecture, provide active links to project demo, and re-assess rubric scores."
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
      </div>
    </DashboardLayout>
  );
}

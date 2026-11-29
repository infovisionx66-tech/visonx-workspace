'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { useAuth } from '@/context/AuthContext';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { PDFViewerModal } from '@/components/ui/PDFViewerModal';
import { format } from 'date-fns';
import {
  FileCheck2,
  Calendar,
  Clock,
  User,
  Eye,
  ArrowLeft,
  CheckCircle,
  FileText,
  AlertCircle,
  Paperclip,
  Download,
  ExternalLink,
  Trash2,
  Users,
} from 'lucide-react';

export default function AssignmentDetailPage() {
  const params = useParams();
  const router = useRouter();
  const assignmentId = params.id as string;
  const { user } = useAuth();
  const isAdmin = user?.role === 'SUPER_ADMIN' || user?.role === 'ADMIN';

  const [assignment, setAssignment] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [previewPdf, setPreviewPdf] = useState<{ url: string; name: string } | null>(null);

  useEffect(() => {
    async function loadAssignment() {
      try {
        const res = await fetch(`/api/assignments/${assignmentId}`);
        const data = await res.json();
        if (data.success) {
          setAssignment(data.data);
        }
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    }
    if (assignmentId) loadAssignment();
  }, [assignmentId]);

  if (loading) {
    return (
      <DashboardLayout>
        <div className="flex justify-center items-center py-20">
          <div className="w-8 h-8 border-4 border-blue-200 border-t-blue-600 rounded-full animate-spin" />
        </div>
      </DashboardLayout>
    );
  }

  if (!assignment) {
    return (
      <DashboardLayout>
        <div className="p-8 text-center bg-white rounded-2xl border border-slate-200">
          <p className="text-slate-600">Assignment not found</p>
          <Link href="/assignments" className="mt-4 inline-block text-xs font-semibold text-blue-600 hover:underline">
            ← Back to Assignments
          </Link>
        </div>
      </DashboardLayout>
    );
  }

  const isStudent = user?.role === 'STUDENT';

  const handleDelete = async () => {
    if (!confirm(`Are you sure you want to delete assignment "${assignment.title}"?`)) return;
    try {
      const res = await fetch(`/api/assignments/${assignmentId}`, { method: 'DELETE' });
      const data = await res.json();
      if (data.success) {
        router.push('/assignments');
      } else {
        alert(data.message || 'Failed to delete assignment');
      }
    } catch {
      alert('An error occurred while deleting the assignment');
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/assignments"
              className="p-2 rounded-xl text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors"
            >
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <div>
              <h2 className="text-xl font-bold text-slate-900">{assignment.title}</h2>
              <p className="text-xs text-slate-500">
                {assignment.internshipSubject?.name} • Assigned by {assignment.teacher?.name || 'Administrator'}
              </p>
            </div>
          </div>

          {isAdmin && (
            <button
              type="button"
              onClick={handleDelete}
              className="px-3.5 py-1.5 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-xl transition-colors cursor-pointer flex items-center gap-1.5 self-start sm:self-auto"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Delete Assignment
            </button>
          )}
        </div>

        {/* Overview Box */}
        <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-sm space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pb-4 border-b border-slate-100 text-xs">
            <div>
              <span className="text-slate-400 block font-medium">Assignment Type</span>
              <span className="font-bold text-slate-800 mt-0.5 block">{assignment.type}</span>
            </div>
            <div>
              <span className="text-slate-400 block font-medium">Maximum Marks</span>
              <span className="font-bold text-blue-600 mt-0.5 block">{assignment.maxMarks} pts</span>
            </div>
            <div>
              <span className="text-slate-400 block font-medium">Start Date</span>
              <span className="font-medium text-slate-800 mt-0.5 block">
                {format(new Date(assignment.startDate), 'dd/MM/yyyy')}
              </span>
            </div>
            <div>
              <span className="text-slate-400 block font-medium">Deadline</span>
              <span className="font-semibold text-rose-600 mt-0.5 block">
                {format(new Date(assignment.deadline), 'dd/MM/yyyy')}
              </span>
            </div>
          </div>

          <div>
            <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
              Description
            </h4>
            <p className="text-xs text-slate-600 leading-relaxed">{assignment.description}</p>
          </div>

          <div className="p-4 bg-blue-50/50 rounded-xl border border-blue-200">
            <h4 className="text-xs font-bold text-blue-900 uppercase tracking-wider mb-1">
              Problem Statement / Task Details
            </h4>
            <p className="text-xs text-slate-800 whitespace-pre-line leading-relaxed font-mono bg-white p-3 rounded-lg border border-blue-200">
              {assignment.question}
            </p>
          </div>

          {assignment.instructions && (
            <div>
              <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Instructions for Submission
              </h4>
              <p className="text-xs text-slate-600 italic">{assignment.instructions}</p>
            </div>
          )}

          {assignment.attachmentUrl && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between p-3.5 bg-blue-50/60 border border-blue-200 rounded-xl gap-3">
              <div className="flex items-center gap-3">
                <span className="p-2 bg-blue-600 text-white rounded-lg shrink-0">
                  <Paperclip className="w-4 h-4" />
                </span>
                <div>
                  <p className="text-xs font-bold text-slate-900">
                    {assignment.attachmentName || 'Assignment Reference Document'}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Reference PDF / Task material uploaded to Google Drive
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setPreviewPdf({
                      url: assignment.attachmentUrl,
                      name: assignment.attachmentName || 'Assignment Attachment',
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-blue-700 bg-white border border-blue-200 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" />
                  Preview Document
                </button>
                <a
                  href={`${assignment.attachmentUrl}?download=true`}
                  download
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download
                </a>
              </div>
            </div>
          )}
        </div>

        {/* Submissions Section */}
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden p-6 space-y-4">
          <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider">
            {isStudent ? 'My Submissions' : `Student Submissions (${assignment.submissions.length})`}
          </h3>

          {assignment.submissions.length === 0 ? (
            <p className="text-xs text-slate-400 py-6 text-center">No submissions received yet.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {assignment.submissions.map((sub: any) => (
                <div key={sub.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-slate-900">{sub.student.name}</span>
                      <span className="font-mono text-xs text-slate-400">({sub.student.universityId})</span>
                      <StatusBadge status={sub.status} size="sm" />
                    </div>
                    <p className="text-xs text-slate-500 mt-1">
                      Current Version: <strong>v{sub.currentVersion}</strong> • Marks:{' '}
                      <strong className="text-blue-600">
                        {sub.marks !== null ? `${sub.marks} / ${assignment.maxMarks}` : 'Awaiting Review'}
                      </strong>
                    </p>
                    {sub.feedback && (
                      <p className="text-xs text-slate-600 mt-1 italic">
                        &ldquo;{sub.feedback}&rdquo;
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    {sub.versions[0] && (
                      <button
                        onClick={() =>
                          setPreviewPdf({
                            url: sub.versions[0].fileUrl,
                            name: sub.versions[0].fileName,
                          })
                        }
                        className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-lg hover:bg-slate-100 flex items-center gap-1 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        Preview PDF
                      </button>
                    )}

                    {!isStudent && (
                      <Link
                        href={`/submissions/${sub.id}`}
                        className="px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-xs transition-colors"
                      >
                        Review & Grade
                      </Link>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Assigned Student Cohort Roster (Admin & Faculty View) */}
        {!isStudent && assignment.studentAssignments && (
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2">
                  <Users className="w-4 h-4 text-blue-600" />
                  Assigned Student Cohort ({assignment.studentAssignments.length})
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  All students who have been given this assignment
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="px-2.5 py-1 text-xs font-semibold bg-emerald-50 text-emerald-700 rounded-lg border border-emerald-200">
                  {assignment.submissions.length} Submitted
                </span>
                <span className="px-2.5 py-1 text-xs font-semibold bg-amber-50 text-amber-700 rounded-lg border border-amber-200">
                  {Math.max(0, assignment.studentAssignments.length - assignment.submissions.length)} Pending
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5 pt-2">
              {assignment.studentAssignments.map((sa: any) => (
                <div
                  key={sa.studentId}
                  className="flex items-center justify-between p-3 rounded-xl border border-slate-200 bg-slate-50/60 text-xs hover:bg-slate-50 transition-colors"
                >
                  <div className="truncate pr-2">
                    <p className="font-semibold text-slate-900 truncate">{sa.student.name}</p>
                    <p className="text-[11px] text-slate-400 font-mono">{sa.student.universityId}</p>
                  </div>
                  <StatusBadge status={sa.status} size="sm" />
                </div>
              ))}
            </div>
          </div>
        )}

        {previewPdf && (
          <PDFViewerModal
            isOpen={!!previewPdf}
            onClose={() => setPreviewPdf(null)}
            fileUrl={previewPdf.url}
            fileName={previewPdf.name}
          />
        )}
      </div>
    </DashboardLayout>
  );
}

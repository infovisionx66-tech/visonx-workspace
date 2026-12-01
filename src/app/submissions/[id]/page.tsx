'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { format } from 'date-fns';
import {
  ArrowLeft,
  Eye,
  FileDown,
  CheckCircle,
  AlertCircle,
  Maximize2,
  ZoomIn,
  ZoomOut,
  Send,
  History,
} from 'lucide-react';

export default function SubmissionReviewPage() {
  const params = useParams();
  const submissionId = params.id as string;
  const router = useRouter();

  const [submission, setSubmission] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);

  // Review Form state
  const [action, setAction] = useState<'APPROVED' | 'REJECTED'>('APPROVED');
  const [marks, setMarks] = useState<number | string>(85);
  const [feedback, setFeedback] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [reviewSuccess, setReviewSuccess] = useState('');
  const [reviewError, setReviewError] = useState('');

  // Selected version to view in viewer
  const [selectedVersion, setSelectedVersion] = useState<any | null>(null);
  const [zoom, setZoom] = useState(100);

  const fetchSubmission = async () => {
    try {
      const res = await fetch(`/api/submissions/${submissionId}`);
      const data = await res.json();
      if (data.success) {
        setSubmission(data.data);
        if (data.data.versions && data.data.versions.length > 0) {
          setSelectedVersion(data.data.versions[0]);
        }
        if (data.data.marks !== null) setMarks(data.data.marks);
        if (data.data.feedback) setFeedback(data.data.feedback);
        if (data.data.status) {
          setAction(data.data.status === 'REJECTED' ? 'REJECTED' : 'APPROVED');
        }
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (submissionId) fetchSubmission();
  }, [submissionId]);

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setReviewError('');
    setReviewSuccess('');

    try {
      const parsedMarks =
        marks !== '' && marks !== null && !isNaN(Number(marks))
          ? Number(marks)
          : action === 'APPROVED'
          ? (submission?.assignment?.maxMarks ?? 85)
          : null;

      const res = await fetch(`/api/submissions/${submissionId}/review`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          marks: parsedMarks,
          feedback:
            feedback.trim() ||
            (action === 'APPROVED'
              ? 'Submission approved by evaluator. Good work!'
              : 'Submission rejected. Please review task requirements and consult your instructor.'),
        }),
      });
      const data = await res.json();

      if (!data.success) {
        setReviewError(data.message || 'Failed to submit review');
      } else {
        setReviewSuccess(data.message || 'Review submitted successfully!');
        setTimeout(() => {
          fetchSubmission();
        }, 1000);
      }
    } catch {
      setReviewError('An error occurred during submission review');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <DashboardLayout>
        <div className="flex justify-center items-center py-24">
          <div className="w-8 h-8 border-4 border-blue-200 border-t-blue-600 rounded-full animate-spin" />
        </div>
      </DashboardLayout>
    );
  }

  if (!submission) {
    return (
      <DashboardLayout>
        <div className="p-8 text-center bg-white rounded-2xl border border-slate-200">
          <p className="text-slate-600">Submission record not found</p>
          <Link href="/submissions" className="mt-4 inline-block text-xs font-semibold text-blue-600">
            ← Back to Submissions
          </Link>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Navigation & Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link
              href="/submissions"
              className="p-2 rounded-xl text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors"
            >
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <div>
              <h2 className="text-xl font-bold text-slate-900 tracking-tight">
                Review Submission: {submission.student.name}
              </h2>
              <p className="text-xs text-slate-500">
                {submission.assignment.title} • Version {submission.currentVersion} •{' '}
                {submission.student.universityId}
              </p>
            </div>
          </div>

          <StatusBadge status={submission.status} />
        </div>

        {/* 2-Column Review Interface */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Column (8 cols): PDF Viewer & Version Bar */}
          <div className="lg:col-span-7 xl:col-span-8 space-y-4">
            {/* Version Switcher Bar */}
            <div className="bg-white p-3 rounded-xl border border-slate-200/80 shadow-xs flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2">
                <History className="w-4 h-4 text-blue-600" />
                <span className="font-bold text-slate-700 uppercase">Version History:</span>
                <div className="flex items-center gap-1">
                  {submission.versions.map((ver: any) => (
                    <button
                      key={ver.id}
                      type="button"
                      onClick={() => setSelectedVersion(ver)}
                      className={`px-2.5 py-1 rounded-lg font-semibold transition-all ${
                        selectedVersion?.id === ver.id
                          ? 'bg-blue-600 text-white shadow-xs'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      v{ver.versionNumber}
                    </button>
                  ))}
                </div>
              </div>

              {selectedVersion && (
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setZoom((z) => Math.max(50, z - 20))}
                    className="p-1 rounded bg-slate-100 hover:bg-slate-200"
                    title="Zoom Out"
                  >
                    <ZoomOut className="w-3.5 h-3.5" />
                  </button>
                  <span className="font-mono text-slate-500">{zoom}%</span>
                  <button
                    onClick={() => setZoom((z) => Math.min(200, z + 20))}
                    className="p-1 rounded bg-slate-100 hover:bg-slate-200"
                    title="Zoom In"
                  >
                    <ZoomIn className="w-3.5 h-3.5" />
                  </button>
                  <a
                    href={selectedVersion.fileUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-1 text-slate-600 hover:text-blue-600"
                    title="Fullscreen"
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                  </a>
                  <a
                    href={
                      selectedVersion.fileUrl.includes('?')
                        ? `${selectedVersion.fileUrl}&download=true`
                        : `${selectedVersion.fileUrl}?download=true`
                    }
                    download={selectedVersion.fileName}
                    className="p-1 text-slate-600 hover:text-blue-600"
                    title="Download"
                  >
                    <FileDown className="w-3.5 h-3.5" />
                  </a>
                </div>
              )}
            </div>

            {/* Embedded PDF Viewer */}
            <div className="bg-slate-100 rounded-2xl border border-slate-200/80 shadow-xs h-[420px] sm:h-[550px] lg:h-[650px] overflow-hidden flex flex-col">
              {selectedVersion ? (
                <iframe
                  src={`${selectedVersion.fileUrl}#toolbar=1&navpanes=0`}
                  className="w-full h-full border-0"
                  title={selectedVersion.fileName}
                  style={{
                    transform: `scale(${zoom / 100})`,
                    transformOrigin: 'top center',
                    transition: 'transform 0.1s ease',
                  }}
                />
              ) : (
                <div className="flex items-center justify-center h-full text-slate-400 text-xs">
                  No file version selected
                </div>
              )}
            </div>
          </div>

          {/* Right Column (5 cols): Review Controls */}
          <div className="lg:col-span-5 xl:col-span-4 space-y-4">
            {/* Assignment Problem Reference */}
            <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs space-y-2 text-xs">
              <h4 className="font-bold text-slate-800 uppercase tracking-wider">Task Guidelines</h4>
              <p className="text-slate-600 line-clamp-3">{submission.assignment.description}</p>
              <div className="p-2.5 bg-slate-50 rounded-lg border border-slate-200 font-mono text-[11px] text-slate-700 max-h-28 overflow-y-auto">
                {submission.assignment.question}
              </div>
            </div>

            {/* Evaluation Form Card */}
            <div className="bg-white p-5 rounded-2xl border border-blue-200 shadow-sm space-y-4">
              <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
                Mentor Assessment & Grading
              </h3>

              {reviewError && (
                <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  {reviewError}
                </div>
              )}

              {reviewSuccess && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs rounded-xl flex items-center gap-2">
                  <CheckCircle className="w-4 h-4 shrink-0" />
                  {reviewSuccess}
                </div>
              )}

              <form onSubmit={handleSubmitReview} className="space-y-4">
                {/* Decision Actions */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-2">
                    Review Decision <span className="text-rose-500">*</span>
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setAction('APPROVED')}
                      className={`py-2 px-2 text-xs font-bold rounded-xl border text-center transition-all ${
                        action === 'APPROVED'
                          ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                          : 'bg-emerald-50/50 text-emerald-700 border-emerald-200 hover:bg-emerald-50'
                      }`}
                    >
                      Approve
                    </button>

                    <button
                      type="button"
                      onClick={() => setAction('REJECTED')}
                      className={`py-2 px-2 text-xs font-bold rounded-xl border text-center transition-all ${
                        action === 'REJECTED'
                          ? 'bg-rose-600 text-white border-rose-600 shadow-sm'
                          : 'bg-rose-50/50 text-rose-700 border-rose-200 hover:bg-rose-50'
                      }`}
                    >
                      Reject
                    </button>
                  </div>
                </div>

                {/* Marks Input */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Marks Awarded {action === 'APPROVED' ? `(Max: ${submission.assignment.maxMarks})` : '(Optional)'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={submission.assignment.maxMarks}
                    required={action === 'APPROVED'}
                    value={marks}
                    onChange={(e) => setMarks(e.target.value === '' ? '' : Number(e.target.value))}
                    placeholder={action === 'APPROVED' ? 'e.g. 85' : 'Optional score / marks'}
                    className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>

                {/* Feedback Input */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Constructive Mentor Feedback
                  </label>
                  <textarea
                    rows={4}
                    placeholder={
                      action === 'APPROVED'
                        ? 'e.g. Good implementation. Clean code and well documented.'
                        : 'e.g. Submission does not meet core requirements.'
                    }
                    value={feedback}
                    onChange={(e) => setFeedback(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2.5 px-4 rounded-xl text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 shadow-sm transition-all flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  {submitting ? 'Submitting Review...' : 'Commit Review & Grade'}
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}

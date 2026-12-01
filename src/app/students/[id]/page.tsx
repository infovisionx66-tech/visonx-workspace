'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { PDFViewerModal } from '@/components/ui/PDFViewerModal';
import { format } from 'date-fns';
import {
  User,
  GraduationCap,
  Building2,
  BookOpen,
  Calendar,
  Clock,
  FileCheck2,
  CalendarCheck,
  Award,
  FileDown,
  FileText,
  Eye,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';

export default function StudentProfilePage() {
  const params = useParams();
  const studentId = params.id as string;

  const [student, setStudent] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState<'progress' | 'attendance' | 'assignments' | 'submissions' | 'evaluation' | 'reports'>('progress');

  // PDF Preview State
  const [previewPdf, setPreviewPdf] = useState<{ url: string; name: string } | null>(null);

  useEffect(() => {
    async function loadStudent() {
      try {
        const res = await fetch(`/api/students/${studentId}`);
        const data = await res.json();
        if (data.success) {
          setStudent(data.data);
        } else {
          setError(data.message || 'Unable to load student profile');
        }
      } catch (err) {
        setError('Connection error');
      } finally {
        setLoading(false);
      }
    }
    if (studentId) {
      loadStudent();
    }
  }, [studentId]);

  if (loading) {
    return (
      <DashboardLayout>
        <div className="flex justify-center items-center py-24">
          <div className="w-8 h-8 border-4 border-blue-200 border-t-blue-600 rounded-full animate-spin" />
        </div>
      </DashboardLayout>
    );
  }

  if (error || !student) {
    return (
      <DashboardLayout>
        <div className="p-8 text-center bg-white rounded-2xl border border-slate-200 max-w-lg mx-auto">
          <AlertTriangle className="w-10 h-10 text-amber-500 mx-auto mb-3" />
          <h3 className="text-lg font-bold text-slate-800">Access Restricted</h3>
          <p className="text-xs text-slate-500 mt-1">{error || 'Student record not found.'}</p>
          <Link
            href="/students"
            className="inline-block mt-4 px-4 py-2 text-xs font-semibold bg-blue-600 text-white rounded-lg"
          >
            Back to Directory
          </Link>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Top Header Card */}
        <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-blue-600 to-blue-500 text-white flex items-center justify-center font-extrabold text-2xl shadow-md shrink-0">
              {student.name.slice(0, 2).toUpperCase()}
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <h2 className="text-2xl font-bold text-slate-900">{student.name}</h2>
                <StatusBadge status={student.status} size="sm" />
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-1 text-xs text-slate-500">
                <span className="font-mono font-semibold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                  {student.universityId}
                </span>
                <span>{student.user.email}</span>
                <span>•</span>
                <span>{student.college.name}</span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href={`/api/reports/attendance?studentId=${student.id}&format=pdf`}
              target="_blank"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-lg hover:bg-slate-100 transition-colors"
            >
              <FileDown className="w-3.5 h-3.5" />
              Attendance PDF
            </a>
            <a
              href={`/api/reports/evaluation?studentId=${student.id}&format=pdf`}
              target="_blank"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-lg hover:bg-slate-100 transition-colors"
            >
              <FileDown className="w-3.5 h-3.5" />
              Evaluation PDF
            </a>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex border-b border-slate-200 space-x-1 sm:space-x-4 overflow-x-auto text-xs font-semibold">
          {[
            { id: 'progress', label: 'Academic Progress & Info' },
            { id: 'attendance', label: `Attendance (${student.attendances.length})` },
            { id: 'assignments', label: `Assigned Tasks (${student.assignments.length})` },
            { id: 'submissions', label: `PDF Submissions (${student.submissions.length})` },
            { id: 'evaluation', label: 'Evaluation Scorecard' },
            { id: 'reports', label: 'Downloadable Reports' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`py-3 px-3 border-b-2 font-medium transition-colors whitespace-nowrap ${
                activeTab === tab.id
                  ? 'border-blue-200 text-blue-700 font-bold'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Tab 1: Progress & Personal Information */}
        {activeTab === 'progress' && (
          <div className="space-y-6">
            {/* KPI Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-xs">
                <p className="text-[11px] font-bold text-slate-400 uppercase">Overall Progress</p>
                <p className="text-2xl font-extrabold text-blue-600 mt-1">{student.overallProgress}%</p>
                <div className="h-1.5 w-full bg-slate-100 rounded-full mt-2 overflow-hidden">
                  <div
                    className="h-full bg-blue-600 rounded-full"
                    style={{ width: `${student.overallProgress}%` }}
                  />
                </div>
              </div>

              <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-xs">
                <p className="text-[11px] font-bold text-slate-400 uppercase">Attendance Rate</p>
                <p className="text-2xl font-extrabold text-emerald-600 mt-1">{student.attendancePercentage}%</p>
                <p className="text-[10px] text-slate-400 mt-1">Min. Target: 80%</p>
              </div>

              <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-xs">
                <p className="text-[11px] font-bold text-slate-400 uppercase">Tasks Completed</p>
                <p className="text-2xl font-extrabold text-blue-600 mt-1">{student.assignmentCompletionPercentage}%</p>
                <p className="text-[10px] text-slate-400 mt-1">
                  {student.assignments.filter((a: any) => a.status === 'APPROVED').length} of {student.assignments.length} tasks
                </p>
              </div>

              <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-xs">
                <p className="text-[11px] font-bold text-slate-400 uppercase">Evaluation Score</p>
                <p className="text-2xl font-extrabold text-blue-600 mt-1">
                  {student.evaluationScore !== null ? `${student.evaluationScore}%` : 'Pending'}
                </p>
                <p className="text-[10px] text-slate-400 mt-1">
                  {student.evaluations[0]?.grade ? `Grade ${student.evaluations[0].grade}` : 'Awaiting publication'}
                </p>
              </div>
            </div>

            {/* Information Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-white rounded-xl p-5 border border-slate-200/80 shadow-xs">
                <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-4">
                  Internship Particulars
                </h4>
                <dl className="grid grid-cols-2 gap-y-3 text-xs">
                  <div>
                    <dt className="text-slate-400">Internship Domain</dt>
                    <dd className="font-semibold text-slate-800 mt-0.5">{student.internshipSubject.name}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-400">Duration Target</dt>
                    <dd className="font-semibold text-slate-800 mt-0.5">{student.durationValue} {student.durationType}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-400">Commencement Date</dt>
                    <dd className="font-semibold text-slate-800 mt-0.5">{format(new Date(student.startingDate), 'dd/MM/yyyy')}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-400">Status</dt>
                    <dd className="mt-0.5"><StatusBadge status={student.status} size="sm" /></dd>
                  </div>
                </dl>
              </div>

              <div className="bg-white rounded-xl p-5 border border-slate-200/80 shadow-xs">
                <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-4">
                  Institutional Information
                </h4>
                <dl className="grid grid-cols-2 gap-y-3 text-xs">
                  <div className="col-span-2">
                    <dt className="text-slate-400">Affiliated College / University</dt>
                    <dd className="font-semibold text-slate-800 mt-0.5">{student.college.name}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-400">Department / Major</dt>
                    <dd className="font-semibold text-slate-800 mt-0.5">{student.collegeSubject.name}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-400">Mentor / Guide</dt>
                    <dd className="font-semibold text-slate-800 mt-0.5">
                      {student.teachers[0]?.teacher.name || 'Assigned via Department'}
                    </dd>
                  </div>
                </dl>
              </div>
            </div>
          </div>
        )}

        {/* Tab 2: Attendance History */}
        {activeTab === 'attendance' && (
          <div className="bg-white rounded-xl border border-slate-200/80 shadow-xs overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between">
              <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                Logged Attendance Records
              </h4>
              <span className="text-xs text-slate-500 font-medium">
                Overall Rate: <strong className="text-blue-600">{student.attendancePercentage}%</strong>
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-100 text-slate-500 uppercase font-semibold">
                  <tr>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Check In</th>
                    <th className="px-4 py-3">Check Out</th>
                    <th className="px-4 py-3">Hours</th>
                    <th className="px-4 py-3">Remarks</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {student.attendances.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="text-center py-8 text-slate-400">
                        No attendance recorded yet.
                      </td>
                    </tr>
                  ) : (
                    student.attendances.map((att: any) => (
                      <tr key={att.id} className="hover:bg-slate-50/50">
                        <td className="px-4 py-3 font-medium text-slate-800">
                          {format(new Date(att.date), 'dd/MM/yyyy')}
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={att.status} size="sm" />
                        </td>
                        <td className="px-4 py-3 text-slate-500">{att.checkInTime || '-'}</td>
                        <td className="px-4 py-3 text-slate-500">{att.checkOutTime || '-'}</td>
                        <td className="px-4 py-3 font-semibold text-slate-700">{att.hoursWorked ? `${att.hoursWorked} hrs` : '-'}</td>
                        <td className="px-4 py-3 text-slate-500">{att.remarks || '-'}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Tab 3: Assignments */}
        {activeTab === 'assignments' && (
          <div className="space-y-4">
            {student.assignments.length === 0 ? (
              <div className="bg-white p-8 rounded-xl text-center text-slate-400 text-xs border border-slate-200">
                No assignments currently assigned.
              </div>
            ) : (
              student.assignments.map((item: any) => (
                <div key={item.id} className="bg-white rounded-xl p-5 border border-slate-200/80 shadow-xs flex items-center justify-between">
                  <div>
                    <h4 className="text-sm font-bold text-slate-800">{item.assignment.title}</h4>
                    <p className="text-xs text-slate-500 mt-0.5">{item.assignment.description}</p>
                    <div className="flex items-center gap-3 mt-2 text-[11px] text-slate-400">
                      <span>Deadline: {format(new Date(item.assignment.deadline), 'dd/MM/yyyy')}</span>
                      <span>•</span>
                      <span>Max Marks: {item.assignment.maxMarks}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <StatusBadge status={item.status} />
                    <Link
                      href={`/assignments/${item.assignmentId}`}
                      className="px-3 py-1.5 text-xs font-semibold bg-blue-600 text-blue-600 rounded-lg hover:bg-blue-600"
                    >
                      View Details
                    </Link>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* Tab 4: Submissions with Version History & PDF Preview */}
        {activeTab === 'submissions' && (
          <div className="space-y-4">
            {student.submissions.length === 0 ? (
              <div className="bg-white p-8 rounded-xl text-center text-slate-400 text-xs border border-slate-200">
                No submissions uploaded yet.
              </div>
            ) : (
              student.submissions.map((sub: any) => (
                <div key={sub.id} className="bg-white rounded-xl p-5 border border-slate-200/80 shadow-xs space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="text-sm font-bold text-slate-800">{sub.assignment.title}</h4>
                      <p className="text-xs text-slate-500">
                        Current Version: <strong className="text-blue-600">v{sub.currentVersion}</strong> • Marks:{' '}
                        {sub.marks !== null ? `${sub.marks} / ${sub.assignment.maxMarks}` : 'Under Review'}
                      </p>
                    </div>
                    <StatusBadge status={sub.status} />
                  </div>

                  {sub.feedback && (
                    <div className="p-3 bg-blue-50/60 rounded-lg border border-blue-200 text-xs text-blue-600">
                      <span className="font-bold">Mentor Feedback:</span> {sub.feedback}
                    </div>
                  )}

                  {/* Versions Trail */}
                  <div className="border-t border-slate-100 pt-3">
                    <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2">
                      Submission Version History
                    </p>
                    <div className="space-y-1.5">
                      {sub.versions.map((ver: any) => (
                        <div
                          key={ver.id}
                          className="flex items-center justify-between p-2 rounded-lg bg-slate-50 text-xs"
                        >
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-blue-600">v{ver.versionNumber}</span>
                            <span className="text-slate-700">{ver.fileName}</span>
                            <span className="text-[10px] text-slate-400">
                              ({Math.round(ver.fileSize / 1024)} KB) •{' '}
                              {format(new Date(ver.uploadedAt), 'dd/MM/yyyy HH:mm')}
                            </span>
                          </div>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setPreviewPdf({ url: ver.fileUrl, name: ver.fileName })}
                              className="px-2.5 py-1 text-xs font-semibold bg-white border border-slate-200 rounded text-slate-700 hover:bg-slate-100 flex items-center gap-1"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              Preview PDF
                            </button>
                            <a
                              href={ver.fileUrl.includes('?') ? `${ver.fileUrl}&download=true` : `${ver.fileUrl}?download=true`}
                              download={ver.fileName}
                              className="p-1 text-slate-500 hover:text-blue-600"
                              title="Download"
                            >
                              <FileDown className="w-4 h-4" />
                            </a>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* Tab 5: Evaluation Scorecard */}
        {activeTab === 'evaluation' && (
          <div className="bg-white rounded-xl border border-slate-200/80 shadow-xs p-6">
            {student.evaluations.length === 0 ? (
              <div className="text-center py-8 text-slate-400 text-xs">
                No formal evaluation published yet for this student.
              </div>
            ) : (
              student.evaluations.map((ev: any) => (
                <div key={ev.id} className="space-y-6">
                  <div className="flex items-center justify-between pb-4 border-b border-slate-100">
                    <div>
                      <h4 className="text-base font-bold text-slate-800">{ev.template.name}</h4>
                      <p className="text-xs text-slate-500">
                        Evaluated by <strong className="text-slate-700">{ev.teacher.name}</strong> on{' '}
                        {format(new Date(ev.evaluatedAt || ev.createdAt), 'dd/MM/yyyy')}
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="text-2xl font-extrabold text-blue-700 block">
                        {ev.totalScore} / {ev.maxPossibleScore} ({ev.percentage}%)
                      </span>
                      <span className="text-xs font-bold px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                        Grade {ev.grade}
                      </span>
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 border-b border-slate-100 text-slate-500 uppercase font-semibold">
                        <tr>
                          <th className="px-4 py-2.5">Category</th>
                          <th className="px-4 py-2.5">Marks</th>
                          <th className="px-4 py-2.5">Max Marks</th>
                          <th className="px-4 py-2.5">Comments</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {ev.scores.map((sc: any) => (
                          <tr key={sc.id}>
                            <td className="px-4 py-2.5 font-medium text-slate-800">{sc.categoryName}</td>
                            <td className="px-4 py-2.5 font-bold text-blue-600">{sc.score}</td>
                            <td className="px-4 py-2.5 text-slate-500">{sc.maxScore}</td>
                            <td className="px-4 py-2.5 text-slate-600">{sc.comments || '-'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {ev.teacherComments && (
                    <div className="p-4 rounded-xl bg-blue-50/50 border border-blue-200 text-xs">
                      <p className="font-bold text-blue-600 mb-1">Mentor Feedback:</p>
                      <p className="text-slate-700 leading-relaxed">{ev.teacherComments}</p>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {/* Tab 6: Downloadable Reports */}
        {activeTab === 'reports' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-white rounded-xl p-5 border border-slate-200/80 shadow-xs flex flex-col justify-between">
              <div>
                <CalendarCheck className="w-8 h-8 text-emerald-600 mb-2" />
                <h4 className="text-sm font-bold text-slate-800">Attendance Report</h4>
                <p className="text-xs text-slate-500 mt-1">
                  Full log of daily attendance timestamps, check-in, check-out, and cumulative compliance rate.
                </p>
              </div>
              <a
                href={`/api/reports/attendance?studentId=${student.id}&format=pdf&download=true`}
                download
                className="mt-4 w-full py-2 px-3 text-xs font-semibold text-center text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg shadow-xs flex items-center justify-center gap-1.5"
              >
                <FileDown className="w-3.5 h-3.5" />
                Download Attendance PDF
              </a>
            </div>

            <div className="bg-white rounded-xl p-5 border border-slate-200/80 shadow-xs flex flex-col justify-between">
              <div>
                <Award className="w-8 h-8 text-blue-600 mb-2" />
                <h4 className="text-sm font-bold text-slate-800">Evaluation Performance Report</h4>
                <p className="text-xs text-slate-500 mt-1">
                  Formal scorecard with category-wise marks, final percentage, letter grade, and mentor remarks.
                </p>
              </div>
              <a
                href={`/api/reports/evaluation?studentId=${student.id}&format=pdf&download=true`}
                download
                className="mt-4 w-full py-2 px-3 text-xs font-semibold text-center text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-xs flex items-center justify-center gap-1.5"
              >
                <FileDown className="w-3.5 h-3.5" />
                Download Evaluation PDF
              </a>
            </div>
          </div>
        )}

        {/* PDF Preview Modal */}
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

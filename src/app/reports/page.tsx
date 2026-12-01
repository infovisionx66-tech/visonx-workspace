'use client';

import React, { useState, useEffect } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { useAuth } from '@/context/AuthContext';
import { PDFViewerModal } from '@/components/ui/PDFViewerModal';
import {
  FileText,
  CalendarCheck,
  Award,
  CheckCircle2,
  Download,
  Eye,
  Building2,
  BookOpen,
} from 'lucide-react';

export default function ReportsPage() {
  const { user } = useAuth();
  const [students, setStudents] = useState<any[]>([]);
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [loading, setLoading] = useState(false);

  // PDF Preview Modal
  const [previewPdf, setPreviewPdf] = useState<{ url: string; name: string } | null>(null);

  const isStudent = user?.role === 'STUDENT';

  useEffect(() => {
    if (isStudent) {
      if (user?.studentProfileId) {
        setSelectedStudentId(user.studentProfileId);
      }
    } else {
      const loadStudents = async () => {
        setLoading(true);
        try {
          const res = await fetch('/api/students?pageSize=100');
          const data = await res.json();
          if (data.success && data.data.length > 0) {
            setStudents(data.data);
            setSelectedStudentId(data.data[0].id);
          }
        } finally {
          setLoading(false);
        }
      }
      loadStudents();
    }
  }, [isStudent, user]);

  const selectedStudent = students.find((s) => s.id === selectedStudentId);
  const effectiveStudentId = (isStudent ? user?.studentProfileId : selectedStudentId) || selectedStudentId;
  const canDownload = isStudent || Boolean(selectedStudentId);

  const attendanceUrl = isStudent
    ? '/api/reports/attendance?format=pdf'
    : `/api/reports/attendance?studentId=${selectedStudentId}&format=pdf`;
  const evaluationUrl = isStudent
    ? '/api/reports/evaluation?format=pdf'
    : `/api/reports/evaluation?studentId=${selectedStudentId}&format=pdf`;

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight">Official ERP Report Center</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Generate and export official VisionX-branded PDF reports, verified attendance logs, and certified evaluation scorecards
          </p>
        </div>

        {/* Student Selector (for Admin & Teacher) */}
        {!isStudent && (
          <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
            <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3 w-full sm:w-auto">
              <label className="text-xs font-bold text-slate-700 uppercase tracking-wider whitespace-nowrap">
                Select Candidate:
              </label>
              <select
                value={selectedStudentId}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                className="w-full sm:w-auto px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              >
                {students.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.name} ({st.universityId}) • {st.college.name}
                  </option>
                ))}
              </select>
            </div>

            {selectedStudent && (
              <div className="text-xs text-slate-500">
                Subject: <strong className="text-slate-800">{selectedStudent.internshipSubject.name}</strong> •{' '}
                Track: <strong>{selectedStudent.durationValue} {selectedStudent.durationType}</strong>
              </div>
            )}
          </div>
        )}

        {/* Reports Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
          {/* 1. Attendance Report */}
          <div className="bg-white rounded-2xl p-4 sm:p-6 border border-slate-200/80 shadow-sm flex flex-col justify-between hover:border-blue-200 transition-all">
            <div>
              <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-4 border border-emerald-100">
                <CalendarCheck className="w-6 h-6" />
              </div>
              <h3 className="text-base font-bold text-slate-900">Official Attendance Report</h3>
              <p className="text-xs text-slate-500 mt-2 leading-relaxed">
                Contains verified daily check-in and check-out logs, total scheduled days, hours accrued,
                and cumulative percentage compliance.
              </p>
            </div>

            <div className="mt-6 pt-4 border-t border-slate-100 flex flex-col xs:flex-row items-stretch xs:items-center gap-2">
              <button
                type="button"
                disabled={!canDownload}
                onClick={() =>
                  setPreviewPdf({
                    url: attendanceUrl,
                    name: `Attendance_Report_${effectiveStudentId || 'Candidate'}.pdf`,
                  })
                }
                className="flex-1 py-2 px-3 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
                Preview PDF
              </button>
              <a
                href={`${attendanceUrl}&download=true`}
                download
                className={`flex-1 xs:flex-initial py-2 px-4 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-xs transition-colors flex items-center justify-center gap-1.5 ${!canDownload ? 'pointer-events-none opacity-50' : 'cursor-pointer'
                  }`}
              >
                <Download className="w-3.5 h-3.5" />
                Download
              </a>
            </div>
          </div>

          {/* 2. Evaluation Report */}
          <div className="bg-white rounded-2xl p-4 sm:p-6 border border-slate-200/80 shadow-sm flex flex-col justify-between hover:border-blue-200 transition-all">
            <div>
              <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mb-4 border border-blue-100">
                <Award className="w-6 h-6" />
              </div>
              <h3 className="text-base font-bold text-slate-900">Internship Evaluation Report</h3>
              <p className="text-xs text-slate-500 mt-2 leading-relaxed">
                Structured mentor assessment rubric breakdown including Technical Knowledge, Problem Solving,
                Practical Implementation, and letter grading.
              </p>
            </div>

            <div className="mt-6 pt-4 border-t border-slate-100 flex flex-col xs:flex-row items-stretch xs:items-center gap-2">
              <button
                type="button"
                disabled={!canDownload}
                onClick={() =>
                  setPreviewPdf({
                    url: evaluationUrl,
                    name: `Evaluation_Report_${effectiveStudentId || 'Candidate'}.pdf`,
                  })
                }
                className="flex-1 py-2 px-3 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
                Preview PDF
              </button>
              <a
                href={`${evaluationUrl}&download=true`}
                download
                className={`flex-1 xs:flex-initial py-2 px-4 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-xs transition-colors flex items-center justify-center gap-1.5 ${!canDownload ? 'pointer-events-none opacity-50' : 'cursor-pointer'
                  }`}
              >
                <Download className="w-3.5 h-3.5" />
                Download
              </a>
            </div>
          </div>
        </div>

        {/* Live PDF Preview Modal */}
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

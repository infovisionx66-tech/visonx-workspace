'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { DataTable, Column } from '@/components/ui/DataTable';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { PDFViewerModal } from '@/components/ui/PDFViewerModal';
import { Eye, FileCheck2, ArrowRight } from 'lucide-react';
import { format } from 'date-fns';

export default function SubmissionsPage() {
  const [submissions, setSubmissions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [previewPdf, setPreviewPdf] = useState<{ url: string; name: string } | null>(null);

  const fetchSubmissions = async () => {
    setLoading(true);
    try {
      const url = statusFilter ? `/api/submissions?status=${statusFilter}` : '/api/submissions';
      const res = await fetch(url);
      const data = await res.json();
      if (data.success) setSubmissions(data.data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSubmissions();
  }, [statusFilter]);

  const columns: Column<any>[] = [
    {
      header: 'Student Name',
      cell: (row) => (
        <div>
          <span className="font-bold text-slate-900 block">{row.student.name}</span>
          <span className="font-mono text-xs text-blue-700">{row.student.universityId}</span>
        </div>
      ),
    },
    {
      header: 'Assignment',
      cell: (row) => (
        <div>
          <span className="font-medium text-slate-800 block">{row.assignment.title}</span>
          <span className="text-xs text-slate-400">Max: {row.assignment.maxMarks} pts</span>
        </div>
      ),
    },
    {
      header: 'Version',
      cell: (row) => (
        <span className="px-2 py-0.5 text-xs font-bold bg-blue-50 text-blue-700 rounded border border-blue-100">
          v{row.currentVersion}
        </span>
      ),
    },
    {
      header: 'Marks',
      cell: (row) => (
        <span className="font-bold text-slate-900 text-xs">
          {row.marks !== null ? `${row.marks} / ${row.assignment.maxMarks}` : 'Unreviewed'}
        </span>
      ),
    },
    {
      header: 'Status',
      cell: (row) => <StatusBadge status={row.status} size="sm" />,
    },
    {
      header: 'Submitted At',
      cell: (row) => (
        <span className="text-xs text-slate-500">
          {format(new Date(row.updatedAt), 'dd/MM/yyyy HH:mm')}
        </span>
      ),
    },
    {
      header: 'Actions',
      cell: (row) => (
        <div className="flex items-center gap-2">
          {row.versions?.[0] && (
            <button
              onClick={() =>
                setPreviewPdf({
                  url: row.versions[0].fileUrl,
                  name: row.versions[0].fileName,
                })
              }
              className="p-1.5 text-slate-500 hover:text-blue-600 rounded hover:bg-slate-100"
              title="Preview PDF"
            >
              <Eye className="w-4 h-4" />
            </button>
          )}

          <Link
            href={`/submissions/${row.id}`}
            className="inline-flex items-center gap-1 px-3 py-1 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-xs"
          >
            Review & Grade
          </Link>
        </div>
      ),
    },
  ];

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-slate-900 tracking-tight">Student Submissions</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Review student uploaded PDF answers, provide detailed mentor feedback, and award marks
            </p>
          </div>

          <div className="flex items-center gap-2">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="text-xs font-medium bg-white border border-slate-300 rounded-lg px-3 py-1.5 focus:outline-none"
            >
              <option value="">All Statuses</option>
              <option value="SUBMITTED">SUBMITTED (Pending Review)</option>
              <option value="APPROVED">APPROVED</option>
              <option value="REVISION_REQUIRED">REVISION REQUIRED</option>
              <option value="REJECTED">REJECTED</option>
            </select>
          </div>
        </div>

        <DataTable columns={columns} data={submissions} loading={loading} />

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

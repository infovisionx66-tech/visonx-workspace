'use client';

import React, { useState, useEffect } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { DataTable, Column } from '@/components/ui/DataTable';
import { Modal } from '@/components/ui/Modal';
import { ShieldCheck, Eye, Search } from 'lucide-react';
import { format } from 'date-fns';

export default function AuditLogsPage() {
  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [actionSearch, setActionSearch] = useState('');
  const [entityFilter, setEntityFilter] = useState('');
  const [pagination, setPagination] = useState({ page: 1, pageSize: 20, total: 0, totalPages: 1 });

  // Inspection modal
  const [selectedLog, setSelectedLog] = useState<any | null>(null);

  const fetchLogs = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        pageSize: '20',
      });
      if (actionSearch) params.append('action', actionSearch);
      if (entityFilter) params.append('entity', entityFilter);

      const res = await fetch(`/api/audit-logs?${params.toString()}`);
      const data = await res.json();
      if (data.success) {
        setLogs(data.data);
        if (data.pagination) setPagination(data.pagination);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, [page, actionSearch, entityFilter]);

  const columns: Column<any>[] = [
    {
      header: 'Timestamp',
      accessorKey: 'createdAt',
      cell: (row) => (
        <span className="text-xs text-slate-500 font-mono">
          {format(new Date(row.createdAt), 'dd/MM/yyyy HH:mm:ss')}
        </span>
      ),
    },
    {
      header: 'User & Role',
      cell: (row) => (
        <div>
          <span className="font-semibold text-slate-800 block text-xs">
            {row.user?.email || row.userEmail || 'System'}
          </span>
          <span className="text-[10px] font-bold text-blue-600 uppercase">
            {row.role || 'SYSTEM'}
          </span>
        </div>
      ),
    },
    {
      header: 'Action Taken',
      accessorKey: 'action',
      cell: (row) => (
        <span className="font-mono text-xs font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-800">
          {row.action}
        </span>
      ),
    },
    {
      header: 'Entity',
      cell: (row) => (
        <span className="text-xs font-medium text-slate-700">
          {row.entity} {row.entityId ? `(#${row.entityId.slice(0, 8)})` : ''}
        </span>
      ),
    },
    {
      header: 'IP Address',
      accessorKey: 'ipAddress',
      cell: (row) => <span className="font-mono text-xs text-slate-400">{row.ipAddress || '-'}</span>,
    },
    {
      header: 'Details',
      cell: (row) => (
        <button
          onClick={() => setSelectedLog(row)}
          className="p-1.5 text-slate-500 hover:text-blue-600 rounded hover:bg-slate-100"
          title="Inspect Diff"
        >
          <Eye className="w-4 h-4" />
        </button>
      ),
    },
  ];

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-slate-900 tracking-tight">Security & Audit Logs</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Immutable audit trail recording administrative modifications, evaluations, attendance entries, and password resets
            </p>
          </div>
        </div>

        <DataTable
          columns={columns}
          data={logs}
          loading={loading}
          searchPlaceholder="Filter by action keyword (e.g. ATTENDANCE, PASSWORD)..."
          searchValue={actionSearch}
          onSearchChange={setActionSearch}
          filters={
            <select
              value={entityFilter}
              onChange={(e) => setEntityFilter(e.target.value)}
              className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 font-medium focus:outline-none"
            >
              <option value="">All Entities</option>
              <option value="Attendance">Attendance</option>
              <option value="Evaluation">Evaluation</option>
              <option value="Submission">Submission</option>
              <option value="StudentProfile">StudentProfile</option>
              <option value="TeacherProfile">TeacherProfile</option>
              <option value="College">College</option>
              <option value="Assignment">Assignment</option>
              <option value="User">User</option>
            </select>
          }
          pagination={{
            page: pagination.page,
            pageSize: pagination.pageSize,
            total: pagination.total,
            totalPages: pagination.totalPages,
            onPageChange: (newPage) => setPage(newPage),
          }}
        />

        {/* Diff Inspection Modal */}
        <Modal
          isOpen={!!selectedLog}
          onClose={() => setSelectedLog(null)}
          title={`Audit Log Inspection: ${selectedLog?.action}`}
          maxWidth="2xl"
        >
          {selectedLog && (
            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3 p-3 bg-slate-50 rounded-xl border border-slate-200">
                <div>
                  <span className="text-slate-400 block font-medium">Actor</span>
                  <span className="font-semibold text-slate-800">{selectedLog.userEmail || 'System'}</span>
                </div>
                <div>
                  <span className="text-slate-400 block font-medium">Timestamp</span>
                  <span className="font-mono text-slate-800">
                    {format(new Date(selectedLog.createdAt), 'dd/MM/yyyy HH:mm:ss')}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block font-medium">Entity Targeted</span>
                  <span className="font-semibold text-slate-800">{selectedLog.entity} ({selectedLog.entityId || 'N/A'})</span>
                </div>
                <div>
                  <span className="text-slate-400 block font-medium">IP Address</span>
                  <span className="font-mono text-slate-800">{selectedLog.ipAddress || '127.0.0.1'}</span>
                </div>
              </div>

              {selectedLog.previousValue && (
                <div>
                  <span className="font-bold text-slate-700 uppercase block mb-1">Previous State</span>
                  <pre className="p-3 bg-rose-50 border border-rose-200 text-rose-900 rounded-lg overflow-x-auto font-mono text-[11px]">
                    {selectedLog.previousValue}
                  </pre>
                </div>
              )}

              {selectedLog.newValue && (
                <div>
                  <span className="font-bold text-slate-700 uppercase block mb-1">New State / Modification</span>
                  <pre className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-lg overflow-x-auto font-mono text-[11px]">
                    {selectedLog.newValue}
                  </pre>
                </div>
              )}

              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  onClick={() => setSelectedLog(null)}
                  className="px-4 py-2 text-xs font-semibold bg-slate-100 hover:bg-slate-200 rounded-lg"
                >
                  Close
                </button>
              </div>
            </div>
          )}
        </Modal>
      </div>
    </DashboardLayout>
  );
}

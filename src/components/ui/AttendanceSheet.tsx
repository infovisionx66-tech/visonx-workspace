'use client';

import React from 'react';
import { StatusBadge } from './StatusBadge';
import { AttendanceStatus } from '@/types';
import { CheckCheck, XCircle, Clock, Trash2, Edit2, Plus, Save, Eye, CheckCircle2 } from 'lucide-react';

export interface AttendanceRow {
  studentId: string;
  studentName: string;
  universityId: string;
  status: AttendanceStatus;
  checkInTime: string;
  checkOutTime: string;
  hoursWorked: number;
  remarks: string;
  existingRecordId?: string;
  isValidated?: boolean;
  markedById?: string;
}

interface AttendanceSheetProps {
  date: string;
  onDateChange: (date: string) => void;
  rows: AttendanceRow[];
  onRowChange: (index: number, field: keyof AttendanceRow, value: any) => void;
  onMarkAll: (status: AttendanceStatus) => void;
  onSave: () => void;
  saving?: boolean;
  onDeleteRecord?: (recordId: string) => void;
  onValidateRecord?: (recordId: string) => void;
  readOnly?: boolean;
}

export function AttendanceSheet({
  date,
  onDateChange,
  rows,
  onRowChange,
  onMarkAll,
  onSave,
  saving = false,
  onDeleteRecord,
  onValidateRecord,
  readOnly = false,
}: AttendanceSheetProps) {
  return (
    <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm overflow-hidden">
      {/* Top action toolbar */}
      <div className="p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-4 bg-slate-50/50">
        <div className="flex items-center gap-3">
          <label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
            Select Date:
          </label>
          <input
            type="date"
            value={date}
            onChange={(e) => onDateChange(e.target.value)}
            className="px-3 py-1.5 text-xs font-medium bg-white border border-slate-300 rounded-lg shadow-xs focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
          />
        </div>

        {readOnly ? (
          <div className="flex items-center gap-1.5 px-3 py-1 bg-amber-50 border border-amber-200 rounded-lg text-amber-800 text-xs font-bold">
            <Eye className="w-3.5 h-3.5 text-amber-600" />
            <span>View-Only Attendance Register</span>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onMarkAll('PRESENT')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg hover:bg-emerald-100 transition-colors"
            >
              <CheckCheck className="w-3.5 h-3.5" />
              Mark All Present
            </button>
            <button
              type="button"
              onClick={() => onMarkAll('ABSENT')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-lg hover:bg-rose-100 transition-colors"
            >
              <XCircle className="w-3.5 h-3.5" />
              Mark All Absent
            </button>
            <button
              type="button"
              onClick={onSave}
              disabled={saving || rows.length === 0}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 shadow-sm transition-colors disabled:opacity-50 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              {saving ? 'Saving...' : 'Save Attendance Sheet'}
            </button>
          </div>
        )}
      </div>

      {/* Spreadsheet Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-slate-100/70 border-b border-slate-200 text-slate-600 font-semibold uppercase tracking-wider">
              <th className="px-3 py-3 w-12 text-center">#</th>
              <th className="px-4 py-3 min-w-44">Student Name</th>
              <th className="px-3 py-3 min-w-32">University ID</th>
              <th className="px-3 py-3 min-w-36">Validation Status</th>
              <th className="px-3 py-3 min-w-40">Attendance Status</th>
              <th className="px-3 py-3 min-w-28">Check In</th>
              <th className="px-3 py-3 min-w-28">Check Out</th>
              <th className="px-3 py-3 min-w-20">Hours</th>
              <th className="px-4 py-3 min-w-48">Remarks</th>
              {!readOnly && onDeleteRecord && <th className="px-3 py-3 w-16 text-center">Action</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 font-normal">
            {rows.length === 0 ? (
              <tr>
                <td colSpan={readOnly ? 9 : 10} className="px-4 py-10 text-center text-slate-400">
                  No students assigned or available for attendance on this date.
                </td>
              </tr>
            ) : (
              rows.map((row, idx) => (
                <tr key={row.studentId} className="hover:bg-blue-50/20 transition-colors">
                  <td className="px-3 py-2 text-center text-slate-400 font-medium">
                    {idx + 1}
                  </td>
                  <td className="px-4 py-2 font-medium text-slate-850">
                    {row.studentName}
                  </td>
                  <td className="px-3 py-2 text-slate-500 font-mono">
                    {row.universityId}
                  </td>
                  <td className="px-3 py-2">
                    {row.existingRecordId ? (
                      row.isValidated ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                          Validated
                        </span>
                      ) : (
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                            <Clock className="w-3 h-3 text-amber-600" />
                            Pending Review
                          </span>
                          {!readOnly && onValidateRecord && (
                            <button
                              type="button"
                              onClick={() => onValidateRecord(row.existingRecordId!)}
                              className="px-2 py-0.5 text-[10px] font-bold text-white bg-blue-600 hover:bg-blue-700 rounded shadow-xs transition-colors"
                              title="Validate this submission"
                            >
                              Validate
                            </button>
                          )}
                        </div>
                      )
                    ) : (
                      <span className="text-slate-400 text-[10px] italic">Unrecorded</span>
                    )}
                  </td>
                  <td className="px-3 py-2">
                    {readOnly ? (
                      <StatusBadge status={row.status} size="sm" />
                    ) : (
                      <select
                        value={row.status}
                        onChange={(e) =>
                          onRowChange(idx, 'status', e.target.value as AttendanceStatus)
                        }
                        className={`px-2 py-1 text-xs font-semibold rounded-lg border focus:ring-1 focus:outline-none ${
                          row.status === 'PRESENT'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
                            : row.status === 'ABSENT'
                            ? 'bg-rose-50 text-rose-700 border-rose-300'
                            : row.status === 'LEAVE'
                            ? 'bg-amber-50 text-amber-700 border-amber-300'
                            : 'bg-slate-50 text-slate-700 border-slate-300'
                        }`}
                      >
                        <option value="PRESENT">PRESENT</option>
                        <option value="ABSENT">ABSENT</option>
                        <option value="LEAVE">LEAVE</option>
                        <option value="HALF_DAY">HALF DAY</option>
                        <option value="HOLIDAY">HOLIDAY</option>
                      </select>
                    )}
                  </td>
                  <td className="px-3 py-2">
                    {readOnly ? (
                      <span className="text-slate-600">{row.checkInTime || '-'}</span>
                    ) : (
                      <input
                        type="text"
                        placeholder="09:00 AM"
                        value={row.checkInTime}
                        onChange={(e) => onRowChange(idx, 'checkInTime', e.target.value)}
                        className="w-full px-2 py-1 bg-slate-50 border border-slate-200 rounded focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-400"
                      />
                    )}
                  </td>
                  <td className="px-3 py-2">
                    {readOnly ? (
                      <span className="text-slate-600">{row.checkOutTime || '-'}</span>
                    ) : (
                      <input
                        type="text"
                        placeholder="05:00 PM"
                        value={row.checkOutTime}
                        onChange={(e) => onRowChange(idx, 'checkOutTime', e.target.value)}
                        className="w-full px-2 py-1 bg-slate-50 border border-slate-200 rounded focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-400"
                      />
                    )}
                  </td>
                  <td className="px-3 py-2">
                    {readOnly ? (
                      <span className="font-bold text-blue-700">{row.hoursWorked ? `${row.hoursWorked} hrs` : '-'}</span>
                    ) : (
                      <input
                        type="number"
                        step="0.5"
                        min="0"
                        max="24"
                        value={row.hoursWorked}
                        onChange={(e) =>
                          onRowChange(idx, 'hoursWorked', parseFloat(e.target.value) || 0)
                        }
                        className="w-16 px-2 py-1 bg-slate-50 border border-slate-200 rounded focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-400"
                      />
                    )}
                  </td>
                  <td className="px-4 py-2">
                    {readOnly ? (
                      <span className="text-slate-600">{row.remarks || '-'}</span>
                    ) : (
                      <input
                        type="text"
                        placeholder="Optional remarks..."
                        value={row.remarks}
                        onChange={(e) => onRowChange(idx, 'remarks', e.target.value)}
                        className="w-full px-2 py-1 bg-slate-50 border border-slate-200 rounded focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-400"
                      />
                    )}
                  </td>
                  {!readOnly && onDeleteRecord && (
                    <td className="px-3 py-2 text-center">
                      {row.existingRecordId && (
                        <button
                          type="button"
                          onClick={() => onDeleteRecord(row.existingRecordId!)}
                          className="p-1 text-slate-400 hover:text-rose-600 transition-colors"
                          title="Delete Record"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </td>
                  )}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

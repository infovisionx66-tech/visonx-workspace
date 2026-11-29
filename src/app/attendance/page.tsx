'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { useAuth } from '@/context/AuthContext';
import { AttendanceSheet, AttendanceRow } from '@/components/ui/AttendanceSheet';
import { StatusBadge } from '@/components/ui/StatusBadge';
import {
  CalendarCheck,
  Calendar,
  CalendarPlus,
  Clock,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  FileDown,
  UserCheck,
  Send,
  Trash2,
  Check,
  X,
  Filter,
  ShieldCheck,
  AlertCircle,
  Users,
  Info,
  Plus,
  Sparkles,
  Search,
  RefreshCw,
} from 'lucide-react';
import { format } from 'date-fns';

export default function AttendancePage() {
  const { user } = useAuth();
  const isStudent = user?.role === 'STUDENT';
  const isAdminOrTeacher = user?.role === 'SUPER_ADMIN' || user?.role === 'ADMIN' || user?.role === 'TEACHER';
  const isViewOnly = user?.role === 'COLLEGE' || user?.role === 'COLLEGE_TEACHER';

  // Admin tab state: 'PENDING_REVIEW' | 'ALL_RECORDS' | 'DAILY_REGISTER'
  const [activeTab, setActiveTab] = useState<'PENDING_REVIEW' | 'ALL_RECORDS' | 'DAILY_REGISTER'>('PENDING_REVIEW');

  // Daily sheet state
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [rows, setRows] = useState<AttendanceRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Student specific state
  const [studentHistory, setStudentHistory] = useState<any[]>([]);
  const [studentStats, setStudentStats] = useState<any>(null);
  const [studentFilter, setStudentFilter] = useState<'ALL' | 'VALIDATED' | 'PENDING' | 'ABSENT'>('ALL');

  // Student multi-date entry state
  const [entryMode, setEntryMode] = useState<'RANGE' | 'INDIVIDUAL'>('RANGE');
  const [selectedDates, setSelectedDates] = useState<string[]>([]);
  const [rangeFrom, setRangeFrom] = useState('');
  const [rangeTo, setRangeTo] = useState(new Date().toISOString().split('T')[0]);
  const [skipSundays, setSkipSundays] = useState(true);
  const [skipSaturdays, setSkipSaturdays] = useState(false);
  const [singleDate, setSingleDate] = useState(new Date().toISOString().split('T')[0]);
  const [entryStatus, setEntryStatus] = useState<'PRESENT' | 'HALF_DAY'>('PRESENT');
  const [entryCheckIn, setEntryCheckIn] = useState('09:00 AM');
  const [entryCheckOut, setEntryCheckOut] = useState('05:00 PM');
  const [entryHours, setEntryHours] = useState('8');
  const [entryRemarks, setEntryRemarks] = useState('');
  const [submittingEntry, setSubmittingEntry] = useState(false);

  // Admin pending submissions state
  const [pendingList, setPendingList] = useState<any[]>([]);
  const [loadingPending, setLoadingPending] = useState(false);
  const [selectedPendingIds, setSelectedPendingIds] = useState<string[]>([]);
  const [actionInProgress, setActionInProgress] = useState(false);

  // Admin all records state
  const [allAdminRecords, setAllAdminRecords] = useState<any[]>([]);
  const [loadingAllRecords, setLoadingAllRecords] = useState(false);
  const [adminSearchTerm, setAdminSearchTerm] = useState('');
  const [adminStatusFilter, setAdminStatusFilter] = useState<'ALL' | 'PENDING' | 'VALIDATED' | 'ABSENT'>('ALL');

  const showNotification = (text: string, type: 'success' | 'error' = 'success') => {
    setSaveMessage({ type, text });
    setTimeout(() => setSaveMessage(null), 4000);
  };

  // -------------------------------------------------------------
  // Data Fetching
  // -------------------------------------------------------------
  const loadStudentData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/attendance');
      const json = await res.json();
      if (json.success) {
        setStudentHistory(json.data || []);
        if (json.stats) {
          setStudentStats(json.stats);
        }
      }
    } catch (err) {
      console.error('Failed to load student attendance', err);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadPendingSubmissions = useCallback(async () => {
    setLoadingPending(true);
    try {
      const res = await fetch('/api/attendance?validationStatus=PENDING');
      const json = await res.json();
      if (json.success) {
        setPendingList(json.data || []);
        setSelectedPendingIds([]);
      }
    } catch (err) {
      console.error('Failed to load pending submissions', err);
    } finally {
      setLoadingPending(false);
    }
  }, []);

  const loadDailyRegister = useCallback(
    async (selectedDate: string) => {
      setLoading(true);
      try {
        const [stRes, attRes] = await Promise.all([
          fetch('/api/students?pageSize=100'),
          fetch(`/api/attendance?fromDate=${selectedDate}&toDate=${selectedDate}`),
        ]);

        const [stData, attData] = await Promise.all([stRes.json(), attRes.json()]);

        if (stData.success) {
          const existingMap = new Map<string, any>();
          if (attData.success && Array.isArray(attData.data)) {
            for (const item of attData.data) {
              existingMap.set(item.studentId, item);
            }
          }

          const mappedRows: AttendanceRow[] = stData.data.map((st: any) => {
            const existing = existingMap.get(st.id);
            return {
              studentId: st.id,
              studentName: st.name,
              universityId: st.universityId,
              status: existing ? existing.status : 'PRESENT',
              checkInTime: existing?.checkInTime || '09:00 AM',
              checkOutTime: existing?.checkOutTime || '05:00 PM',
              hoursWorked:
                existing?.hoursWorked !== undefined && existing?.hoursWorked !== null
                  ? existing.hoursWorked
                  : 8,
              remarks: existing?.remarks || '',
              existingRecordId: existing?.id,
              isValidated: existing ? existing.isValidated : true,
              markedById: existing?.markedById,
            };
          });

          setRows(mappedRows);
        }
      } catch (err) {
        console.error('Failed to load daily register', err);
      } finally {
        setLoading(false);
      }
    },
    []
  );

  const loadAllAdminRecords = useCallback(async () => {
    setLoadingAllRecords(true);
    try {
      const res = await fetch('/api/attendance');
      const json = await res.json();
      if (json.success) {
        setAllAdminRecords(json.data || []);
      }
    } catch (err) {
      console.error('Failed to load all admin records', err);
    } finally {
      setLoadingAllRecords(false);
    }
  }, []);

  useEffect(() => {
    if (isStudent) {
      loadStudentData();
    } else {
      loadDailyRegister(date);
      if (isAdminOrTeacher) {
        loadPendingSubmissions();
        loadAllAdminRecords();
      }
    }
  }, [isStudent, isAdminOrTeacher, date, loadStudentData, loadDailyRegister, loadPendingSubmissions, loadAllAdminRecords]);

  // -------------------------------------------------------------
  // Student Multi-Date Handlers
  // -------------------------------------------------------------
  const addSingleDate = (dStr: string) => {
    if (!dStr) return;
    const todayStr = new Date().toISOString().split('T')[0];
    if (dStr > todayStr) {
      showNotification('Cannot add future dates for attendance', 'error');
      return;
    }
    if (selectedDates.includes(dStr)) {
      showNotification(`Date ${dStr} is already in your selected list`, 'error');
      return;
    }
    const updated = [...selectedDates, dStr].sort();
    setSelectedDates(updated);
    showNotification(`Added ${dStr} to selection`, 'success');
  };

  const removeDate = (dStr: string) => {
    setSelectedDates((prev) => prev.filter((d) => d !== dStr));
  };

  const clearAllSelectedDates = () => {
    setSelectedDates([]);
  };

  const addDateRange = () => {
    if (!rangeFrom || !rangeTo) {
      showNotification('Please select both From Date and To Date', 'error');
      return;
    }
    let start = new Date(rangeFrom);
    let end = new Date(rangeTo);
    if (start > end) {
      const temp = start;
      start = end;
      end = temp;
    }
    const todayStr = new Date().toISOString().split('T')[0];
    const newDates: string[] = [];
    const curr = new Date(start);

    while (curr <= end) {
      const dateStr = curr.toISOString().split('T')[0];
      if (dateStr <= todayStr) {
        const day = curr.getDay(); // 0 is Sun, 6 is Sat
        const isSun = day === 0;
        const isSat = day === 6;

        if ((!skipSundays || !isSun) && (!skipSaturdays || !isSat)) {
          if (!selectedDates.includes(dateStr) && !newDates.includes(dateStr)) {
            newDates.push(dateStr);
          }
        }
      }
      curr.setDate(curr.getDate() + 1);
    }

    if (newDates.length === 0) {
      showNotification('No new eligible dates in this range (check weekend filters or future dates)', 'error');
      return;
    }

    const merged = [...selectedDates, ...newDates].sort();
    setSelectedDates(merged);
    showNotification(`Added ${newDates.length} date(s) to selection!`, 'success');
  };

  const addPreset = (preset: 'TODAY' | 'YESTERDAY' | 'THIS_WEEK' | 'LAST_WEEK') => {
    const today = new Date();
    const todayStr = today.toISOString().split('T')[0];

    if (preset === 'TODAY') {
      addSingleDate(todayStr);
    } else if (preset === 'YESTERDAY') {
      const yest = new Date(today);
      yest.setDate(yest.getDate() - 1);
      addSingleDate(yest.toISOString().split('T')[0]);
    } else if (preset === 'THIS_WEEK') {
      const day = today.getDay();
      const diffToMon = day === 0 ? 6 : day - 1;
      const monday = new Date(today);
      monday.setDate(today.getDate() - diffToMon);

      const newDates: string[] = [];
      const cur = new Date(monday);
      while (cur <= today) {
        const dStr = cur.toISOString().split('T')[0];
        if (cur.getDay() !== 0) {
          if (!selectedDates.includes(dStr) && !newDates.includes(dStr)) {
            newDates.push(dStr);
          }
        }
        cur.setDate(cur.getDate() + 1);
      }
      if (newDates.length > 0) {
        setSelectedDates((prev) => [...prev, ...newDates].sort());
        showNotification(`Added ${newDates.length} day(s) for this week!`, 'success');
      } else {
        showNotification('This week days are already in your list', 'error');
      }
    } else if (preset === 'LAST_WEEK') {
      const day = today.getDay();
      const diffToMon = (day === 0 ? 6 : day - 1) + 7;
      const lastMon = new Date(today);
      lastMon.setDate(today.getDate() - diffToMon);
      const lastFri = new Date(lastMon);
      lastFri.setDate(lastMon.getDate() + 4);

      const newDates: string[] = [];
      const cur = new Date(lastMon);
      while (cur <= lastFri) {
        const dStr = cur.toISOString().split('T')[0];
        if (!selectedDates.includes(dStr) && !newDates.includes(dStr)) {
          newDates.push(dStr);
        }
        cur.setDate(cur.getDate() + 1);
      }
      if (newDates.length > 0) {
        setSelectedDates((prev) => [...prev, ...newDates].sort());
        showNotification(`Added ${newDates.length} day(s) for last week!`, 'success');
      } else {
        showNotification('Last week days are already in your list', 'error');
      }
    }
  };

  const handleStudentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedDates.length === 0) {
      showNotification('Please add at least one attendance date to submit', 'error');
      return;
    }

    setSubmittingEntry(true);
    try {
      const recordsToSubmit = selectedDates.map((d) => ({
        date: d,
        status: entryStatus,
        checkInTime: entryCheckIn,
        checkOutTime: entryCheckOut,
        hoursWorked: parseFloat(entryHours) || (entryStatus === 'HALF_DAY' ? 4 : 8),
        remarks: entryRemarks.trim() || undefined,
      }));

      const res = await fetch('/api/attendance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ records: recordsToSubmit }),
      });

      const data = await res.json();
      if (data.success) {
        showNotification(
          `Successfully submitted ${selectedDates.length} attendance day(s)! Waiting for Admin to sanction as Present.`,
          'success'
        );
        setSelectedDates([]);
        setEntryRemarks('');
        loadStudentData();
      } else {
        showNotification(data.message || 'Failed to submit attendance', 'error');
      }
    } catch {
      showNotification('An unexpected error occurred while submitting attendance', 'error');
    } finally {
      setSubmittingEntry(false);
    }
  };

  const handleDeleteStudentRecord = async (recordId: string) => {
    if (!confirm('Are you sure you want to cancel this pending attendance submission?')) return;
    try {
      const res = await fetch(`/api/attendance/${recordId}`, { method: 'DELETE' });
      const data = await res.json();
      if (data.success) {
        showNotification('Pending attendance submission deleted successfully', 'success');
        loadStudentData();
      } else {
        showNotification(data.message || 'Failed to delete attendance record', 'error');
      }
    } catch {
      showNotification('An error occurred while deleting the record', 'error');
    }
  };

  // -------------------------------------------------------------
  // Admin Handlers
  // -------------------------------------------------------------
  const handleValidateBatch = async (
    ids: string[],
    action: 'VALIDATE' | 'SANCTION' | 'MARK_ABSENT',
    remarks?: string
  ) => {
    if (ids.length === 0) return;
    setActionInProgress(true);
    try {
      const res = await fetch('/api/attendance', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ attendanceIds: ids, action, remarks }),
      });

      const data = await res.json();
      if (data.success) {
        showNotification(
          action === 'VALIDATE' || action === 'SANCTION'
            ? `Successfully sanctioned ${ids.length} student attendance record(s) as Present!`
            : `Marked ${ids.length} attendance record(s) as Absent / Not Sanctioned.`,
          'success'
        );
        await Promise.all([loadPendingSubmissions(), loadDailyRegister(date), loadAllAdminRecords()]);
      } else {
        showNotification(data.message || 'Failed to sanction attendance', 'error');
      }
    } catch {
      showNotification('An error occurred during sanctioning', 'error');
    } finally {
      setActionInProgress(false);
    }
  };

  const handleRowChange = (index: number, field: keyof AttendanceRow, value: any) => {
    setRows((prev) => {
      const updated = [...prev];
      updated[index] = { ...updated[index], [field]: value };
      return updated;
    });
  };

  const handleMarkAll = (status: any) => {
    setRows((prev) =>
      prev.map((r) => ({
        ...r,
        status,
        hoursWorked: status === 'PRESENT' ? 8 : status === 'HALF_DAY' ? 4 : 0,
      }))
    );
  };

  const handleSaveDailySheet = async () => {
    setSaving(true);
    try {
      const records = rows.map((r) => ({
        studentId: r.studentId,
        date,
        status: r.status,
        checkInTime: r.checkInTime || null,
        checkOutTime: r.checkOutTime || null,
        hoursWorked: Number(r.hoursWorked) || null,
        remarks: r.remarks || null,
        isValidated: true,
      }));

      const res = await fetch('/api/attendance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ date, records }),
      });
      const data = await res.json();

      if (data.success) {
        showNotification('Daily attendance sheet saved and validated successfully!', 'success');
        await Promise.all([loadDailyRegister(date), loadPendingSubmissions(), loadAllAdminRecords()]);
      } else {
        showNotification(data.message || 'Failed to save attendance', 'error');
      }
    } catch {
      showNotification('An error occurred while saving the daily sheet', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteRecord = async (recordId: string) => {
    if (!confirm('Are you sure you want to delete this attendance record?')) return;
    try {
      const res = await fetch(`/api/attendance/${recordId}`, { method: 'DELETE' });
      const data = await res.json();
      if (data.success) {
        showNotification('Attendance record deleted', 'success');
        await Promise.all([loadDailyRegister(date), loadPendingSubmissions(), loadAllAdminRecords()]);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleSingleValidateInSheet = (recordId: string) => {
    handleValidateBatch([recordId], 'VALIDATE');
  };

  // -------------------------------------------------------------
  // Filtered Student Records
  // -------------------------------------------------------------
  const filteredStudentHistory = studentHistory.filter((rec) => {
    if (studentFilter === 'VALIDATED') {
      return rec.isValidated === true && (rec.status === 'PRESENT' || rec.status === 'HALF_DAY');
    }
    if (studentFilter === 'PENDING') {
      return rec.isValidated === false;
    }
    if (studentFilter === 'ABSENT') {
      return rec.status === 'ABSENT' || (rec.isValidated === false && rec.status === 'ABSENT');
    }
    return true;
  });

  const validatedPresentCount = studentHistory.filter(
    (h) => h.isValidated && (h.status === 'PRESENT' || h.status === 'HALF_DAY')
  ).length;
  const pendingCount = studentHistory.filter((h) => !h.isValidated).length;
  const absentCount = studentHistory.filter(
    (h) => h.status === 'ABSENT' || (!h.isValidated && h.status !== 'PRESENT' && h.status !== 'HALF_DAY')
  ).length;

  // Filtered Admin Records
  const filteredAdminRecords = allAdminRecords.filter((rec) => {
    if (adminSearchTerm.trim()) {
      const term = adminSearchTerm.toLowerCase();
      const matchName = rec.student?.name?.toLowerCase().includes(term);
      const matchUnivId = rec.student?.universityId?.toLowerCase().includes(term);
      const matchCollege = rec.student?.college?.name?.toLowerCase().includes(term);
      if (!matchName && !matchUnivId && !matchCollege) return false;
    }
    if (adminStatusFilter === 'PENDING') {
      return !rec.isValidated;
    }
    if (adminStatusFilter === 'VALIDATED') {
      return rec.isValidated && (rec.status === 'PRESENT' || rec.status === 'HALF_DAY');
    }
    if (adminStatusFilter === 'ABSENT') {
      return rec.status === 'ABSENT' || (!rec.isValidated && rec.status === 'ABSENT');
    }
    return true;
  });

  const adminPendingCount = allAdminRecords.filter((r) => !r.isValidated).length;
  const adminValidatedCount = allAdminRecords.filter(
    (r) => r.isValidated && (r.status === 'PRESENT' || r.status === 'HALF_DAY')
  ).length;
  const adminAbsentCount = allAdminRecords.filter((r) => r.status === 'ABSENT').length;

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2 border-b border-slate-200">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2.5">
              <CalendarCheck className="w-6 h-6 text-blue-600" />
              {isStudent
                ? 'My Attendance & Validation'
                : isViewOnly
                ? 'College Attendance Register'
                : 'Attendance Register & Validation'}
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              {isStudent
                ? 'Submit your present dates, monitor Admin validation status, and download certified attendance records.'
                : isViewOnly
                ? 'Read-only view of student attendance records and official Admin validation statuses.'
                : 'Review student self-attendance submissions, validate present days, and manage daily registers.'}
            </p>
          </div>

          {/* Download Official Report Button (Available for Student and View-Only) */}
          {isStudent && user?.studentProfileId && (
            <a
              href={`/api/reports/attendance?studentId=${user.studentProfileId}&format=pdf`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white text-xs font-semibold rounded-xl hover:bg-blue-700 shadow-sm transition-all hover:shadow cursor-pointer shrink-0"
            >
              <FileDown className="w-4 h-4" />
              Download Attendance Report (PDF)
            </a>
          )}
        </div>

        {/* Global Toast / Notification */}
        {saveMessage && (
          <div
            className={`p-3.5 rounded-xl border text-xs font-medium flex items-center gap-2.5 shadow-xs transition-all ${
              saveMessage.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}
          >
            {saveMessage.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            )}
            <span>{saveMessage.text}</span>
          </div>
        )}

        {/* ========================================================= */}
        {/* 1. STUDENT VIEW                                            */}
        {/* ========================================================= */}
        {isStudent && (
          <div className="space-y-6">
            {/* Compliance Stats Cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs">
                <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
                  <span>Validated Present</span>
                  <span className="p-1 rounded-md bg-emerald-50 text-emerald-600">
                    <UserCheck className="w-4 h-4" />
                  </span>
                </div>
                <div className="text-2xl font-bold text-slate-900 mt-2">
                  {studentStats ? studentStats.presentCount : validatedPresentCount}
                </div>
                <p className="text-[11px] text-emerald-700 font-medium mt-0.5">
                  ✓ Verified by Admin
                </p>
              </div>

              <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs">
                <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
                  <span>Pending Admin Review</span>
                  <span className="p-1 rounded-md bg-amber-50 text-amber-600">
                    <Clock className="w-4 h-4" />
                  </span>
                </div>
                <div className="text-2xl font-bold text-slate-900 mt-2">
                  {studentStats?.unvalidatedCount !== undefined ? studentStats.unvalidatedCount : pendingCount}
                </div>
                <p className="text-[11px] text-amber-700 font-medium mt-0.5">
                  Awaiting Admin confirmation
                </p>
              </div>

              <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs">
                <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
                  <span>Absent / Unvalidated</span>
                  <span className="p-1 rounded-md bg-rose-50 text-rose-600">
                    <XCircle className="w-4 h-4" />
                  </span>
                </div>
                <div className="text-2xl font-bold text-slate-900 mt-2">
                  {studentStats ? studentStats.absentCount : absentCount}
                </div>
                <p className="text-[11px] text-rose-700 font-medium mt-0.5">
                  Not validated by Admin
                </p>
              </div>

              <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs">
                <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
                  <span>Validated Attendance Rate</span>
                  <span className="p-1 rounded-md bg-blue-50 text-blue-600">
                    <ShieldCheck className="w-4 h-4" />
                  </span>
                </div>
                <div className="text-2xl font-bold text-blue-700 mt-2">
                  {studentStats ? `${studentStats.attendancePercentage}%` : '0%'}
                </div>
                <div className="w-full bg-slate-100 rounded-full h-1.5 mt-2 overflow-hidden">
                  <div
                    className="bg-blue-600 h-1.5 rounded-full transition-all duration-500"
                    style={{ width: `${Math.min(100, studentStats?.attendancePercentage || 0)}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Multi-Date Attendance Submission Card */}
            <div className="bg-white rounded-xl border border-blue-100 shadow-sm overflow-hidden">
              <div className="bg-gradient-to-r from-blue-50 via-white to-blue-50/50 p-4 border-b border-blue-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="p-2 bg-blue-600 text-white rounded-lg shadow-xs">
                    <CalendarPlus className="w-4 h-4" />
                  </span>
                  <div>
                    <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                      Add Multiple Attendance Days
                      <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-blue-100 text-blue-700">
                        Multi-Day Batch
                      </span>
                    </h2>
                    <p className="text-[11px] text-slate-500">
                      Select multiple dates or a date range you were present. Once submitted, they will await Admin sanction to officially be marked Present.
                    </p>
                  </div>
                </div>

                {/* Quick Presets */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-medium text-slate-500 mr-1 flex items-center gap-1">
                    <Sparkles className="w-3 h-3 text-amber-500" /> Quick Add:
                  </span>
                  <button
                    type="button"
                    onClick={() => addPreset('TODAY')}
                    className="px-2.5 py-1 text-[11px] font-semibold bg-white border border-slate-200 rounded-md text-slate-700 hover:border-blue-400 hover:text-blue-700 hover:bg-blue-50/50 transition-colors cursor-pointer"
                  >
                    + Today
                  </button>
                  <button
                    type="button"
                    onClick={() => addPreset('YESTERDAY')}
                    className="px-2.5 py-1 text-[11px] font-semibold bg-white border border-slate-200 rounded-md text-slate-700 hover:border-blue-400 hover:text-blue-700 hover:bg-blue-50/50 transition-colors cursor-pointer"
                  >
                    + Yesterday
                  </button>
                  <button
                    type="button"
                    onClick={() => addPreset('THIS_WEEK')}
                    className="px-2.5 py-1 text-[11px] font-semibold bg-white border border-slate-200 rounded-md text-slate-700 hover:border-blue-400 hover:text-blue-700 hover:bg-blue-50/50 transition-colors cursor-pointer"
                  >
                    + This Week
                  </button>
                  <button
                    type="button"
                    onClick={() => addPreset('LAST_WEEK')}
                    className="px-2.5 py-1 text-[11px] font-semibold bg-white border border-slate-200 rounded-md text-slate-700 hover:border-blue-400 hover:text-blue-700 hover:bg-blue-50/50 transition-colors cursor-pointer"
                  >
                    + Last Week
                  </button>
                </div>
              </div>

              <div className="p-4 sm:p-5 space-y-4">
                {/* Method Tabs: Date Range vs Specific Date */}
                <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                  <button
                    type="button"
                    onClick={() => setEntryMode('RANGE')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      entryMode === 'RANGE'
                        ? 'bg-blue-600 text-white shadow-xs'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    <Calendar className="w-3.5 h-3.5" />
                    Date Range (Add Multiple Days)
                  </button>
                  <button
                    type="button"
                    onClick={() => setEntryMode('INDIVIDUAL')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      entryMode === 'INDIVIDUAL'
                        ? 'bg-blue-600 text-white shadow-xs'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Pick Specific Dates
                  </button>
                </div>

                {/* Sub-Panel: Date Range Picker */}
                {entryMode === 'RANGE' && (
                  <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 items-end">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          From Date <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="date"
                          value={rangeFrom}
                          onChange={(e) => setRangeFrom(e.target.value)}
                          max={new Date().toISOString().split('T')[0]}
                          className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 font-medium"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          To Date <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="date"
                          value={rangeTo}
                          onChange={(e) => setRangeTo(e.target.value)}
                          max={new Date().toISOString().split('T')[0]}
                          className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 font-medium"
                        />
                      </div>

                      <div className="flex flex-col gap-1.5 pb-1">
                        <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={skipSundays}
                            onChange={(e) => setSkipSundays(e.target.checked)}
                            className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                          />
                          <span>Skip Sundays</span>
                        </label>
                        <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={skipSaturdays}
                            onChange={(e) => setSkipSaturdays(e.target.checked)}
                            className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                          />
                          <span>Skip Saturdays</span>
                        </label>
                      </div>

                      <div>
                        <button
                          type="button"
                          onClick={addDateRange}
                          className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-blue-600 rounded-lg hover:bg-blue-700 shadow-xs transition-colors cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          Add Days in Range
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* Sub-Panel: Single Date Picker */}
                {entryMode === 'INDIVIDUAL' && (
                  <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl">
                    <div className="flex flex-col sm:flex-row items-end gap-3 max-w-lg">
                      <div className="w-full sm:w-64">
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Select Date <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="date"
                          value={singleDate}
                          onChange={(e) => setSingleDate(e.target.value)}
                          max={new Date().toISOString().split('T')[0]}
                          className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 font-medium"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => addSingleDate(singleDate)}
                        className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-blue-600 rounded-lg hover:bg-blue-700 shadow-xs transition-colors cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Add This Date
                      </button>
                    </div>
                  </div>
                )}

                {/* Selected Dates Bucket Tray */}
                <div className="border border-blue-100 rounded-xl bg-blue-50/30 p-3.5">
                  <div className="flex items-center justify-between pb-2 mb-2 border-b border-blue-100/70">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-slate-800">
                        Selected Attendance Dates ({selectedDates.length})
                      </span>
                      {selectedDates.length > 0 && (
                        <span className="text-[10px] text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full font-semibold">
                          Ready for submission
                        </span>
                      )}
                    </div>
                    {selectedDates.length > 0 && (
                      <button
                        type="button"
                        onClick={clearAllSelectedDates}
                        className="text-[11px] font-semibold text-rose-600 hover:text-rose-700 hover:underline cursor-pointer"
                      >
                        Clear All
                      </button>
                    )}
                  </div>

                  {selectedDates.length === 0 ? (
                    <div className="py-4 text-center text-xs text-slate-400">
                      No dates selected yet. Use the Date Range or Quick Add buttons above to select days you attended.
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto pr-1">
                      {selectedDates.map((dStr) => (
                        <span
                          key={dStr}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-white border border-blue-200 text-blue-900 shadow-2xs group"
                        >
                          <span>{format(new Date(dStr + 'T00:00:00'), 'EEE, dd MMM yyyy')}</span>
                          <button
                            type="button"
                            onClick={() => removeDate(dStr)}
                            className="text-slate-400 hover:text-rose-600 transition-colors p-0.5 rounded cursor-pointer"
                            title="Remove date"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Form Inputs for Batch Submission */}
                <form onSubmit={handleStudentSubmit} className="space-y-4 pt-1">
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3.5">
                    {/* Status Selection */}
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Attendance Type
                      </label>
                      <select
                        value={entryStatus}
                        onChange={(e) => {
                          const val = e.target.value as 'PRESENT' | 'HALF_DAY';
                          setEntryStatus(val);
                          setEntryHours(val === 'HALF_DAY' ? '4' : '8');
                        }}
                        className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 font-medium"
                      >
                        <option value="PRESENT">Full Day Present (8 hrs)</option>
                        <option value="HALF_DAY">Half Day Present (4 hrs)</option>
                      </select>
                    </div>

                    {/* Check In */}
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Check-In Time
                      </label>
                      <input
                        type="text"
                        value={entryCheckIn}
                        onChange={(e) => setEntryCheckIn(e.target.value)}
                        placeholder="09:00 AM"
                        className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                      />
                    </div>

                    {/* Check Out */}
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Check-Out Time
                      </label>
                      <input
                        type="text"
                        value={entryCheckOut}
                        onChange={(e) => setEntryCheckOut(e.target.value)}
                        placeholder="05:00 PM"
                        className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                      />
                    </div>

                    {/* Hours */}
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Hours Worked (Per Day)
                      </label>
                      <input
                        type="number"
                        step="0.5"
                        min="1"
                        max="24"
                        value={entryHours}
                        onChange={(e) => setEntryHours(e.target.value)}
                        className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 font-semibold"
                      />
                    </div>
                  </div>

                  {/* Work Description / Remarks */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Work Summary / Notes <span className="text-slate-400 font-normal">(Optional)</span>
                    </label>
                    <input
                      type="text"
                      value={entryRemarks}
                      onChange={(e) => setEntryRemarks(e.target.value)}
                      placeholder="e.g., Project development, training tasks, regular attendance..."
                      className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                    />
                  </div>

                  {/* Alert & Submit Button */}
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-2 border-t border-slate-100">
                    <div className="flex items-start gap-2 text-slate-500 text-[11px] max-w-2xl">
                      <Info className="w-4 h-4 text-blue-500 shrink-0 mt-0.5" />
                      <span>
                        Student-submitted dates are recorded as <strong className="text-amber-700">Pending Admin Sanction</strong>. Once sanctioned by Admin, they will count as <strong className="text-emerald-700">Present</strong> in your certified attendance percentage and official report download.
                      </span>
                    </div>

                    <button
                      type="submit"
                      disabled={submittingEntry || selectedDates.length === 0}
                      className="inline-flex items-center justify-center gap-2 px-6 py-2.5 text-xs font-bold text-white bg-blue-600 rounded-lg hover:bg-blue-700 shadow-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer shrink-0"
                    >
                      <Send className="w-3.5 h-3.5" />
                      {submittingEntry
                        ? 'Submitting...'
                        : selectedDates.length > 0
                        ? `Submit ${selectedDates.length} Day(s) for Admin Sanction`
                        : 'Select Dates to Submit'}
                    </button>
                  </div>
                </form>
              </div>
            </div>

            {/* Attendance History & Validation Status Table */}
            <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm overflow-hidden">
              <div className="p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3 bg-slate-50/50">
                <div className="flex items-center gap-2">
                  <CalendarCheck className="w-4 h-4 text-blue-600" />
                  <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                    My Attendance Records & Validation History
                  </h3>
                </div>

                {/* Status Filter Tabs */}
                <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-lg text-[11px]">
                  <button
                    type="button"
                    onClick={() => setStudentFilter('ALL')}
                    className={`px-2.5 py-1 rounded-md font-semibold transition-all ${
                      studentFilter === 'ALL'
                        ? 'bg-white text-blue-700 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    All ({studentHistory.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setStudentFilter('VALIDATED')}
                    className={`px-2.5 py-1 rounded-md font-semibold transition-all ${
                      studentFilter === 'VALIDATED'
                        ? 'bg-white text-emerald-700 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Validated ({validatedPresentCount})
                  </button>
                  <button
                    type="button"
                    onClick={() => setStudentFilter('PENDING')}
                    className={`px-2.5 py-1 rounded-md font-semibold transition-all ${
                      studentFilter === 'PENDING'
                        ? 'bg-white text-amber-700 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Pending ({pendingCount})
                  </button>
                  <button
                    type="button"
                    onClick={() => setStudentFilter('ABSENT')}
                    className={`px-2.5 py-1 rounded-md font-semibold transition-all ${
                      studentFilter === 'ABSENT'
                        ? 'bg-white text-rose-700 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Absent ({absentCount})
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-slate-100/70 border-b border-slate-200 text-slate-600 uppercase font-semibold">
                    <tr>
                      <th className="px-4 py-3 min-w-32">Date</th>
                      <th className="px-4 py-3 min-w-40">Validation Status</th>
                      <th className="px-4 py-3 min-w-28">Status</th>
                      <th className="px-4 py-3 min-w-32">Timings</th>
                      <th className="px-4 py-3 min-w-20">Hours</th>
                      <th className="px-4 py-3 min-w-64">Notes / Remarks</th>
                      <th className="px-4 py-3 w-16 text-center">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-normal">
                    {loading ? (
                      <tr>
                        <td colSpan={7} className="text-center py-10 text-slate-400">
                          Loading attendance records...
                        </td>
                      </tr>
                    ) : filteredStudentHistory.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="text-center py-10 text-slate-400">
                          No attendance records found for this filter.
                        </td>
                      </tr>
                    ) : (
                      filteredStudentHistory.map((rec: any) => (
                        <tr key={rec.id} className="hover:bg-slate-50/50 transition-colors">
                          <td className="px-4 py-3 font-semibold text-slate-900">
                            {format(new Date(rec.date), 'dd/MM/yyyy')}
                          </td>
                          <td className="px-4 py-3">
                            {rec.isValidated ? (
                              <div className="flex flex-col gap-0.5">
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 w-fit">
                                  <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                  Sanctioned Present by Admin
                                </span>
                                {rec.validatedBy && (
                                  <span className="text-[10px] text-slate-400 font-normal">
                                    by {rec.validatedBy.teacherProfile?.name || rec.validatedBy.name || rec.validatedBy.username || 'Admin'}
                                    {rec.validatedAt ? ` on ${format(new Date(rec.validatedAt), 'dd/MM')}` : ''}
                                  </span>
                                )}
                              </div>
                            ) : (
                              <div className="flex flex-col gap-0.5">
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200 w-fit">
                                  <Clock className="w-3 h-3 text-amber-600" />
                                  Pending Admin Sanction
                                </span>
                                <span className="text-[10px] text-slate-400">
                                  Waiting for Admin to sanction as Present
                                </span>
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <StatusBadge status={rec.status} size="sm" />
                          </td>
                          <td className="px-4 py-3 text-slate-600 font-mono text-[11px]">
                            {rec.checkInTime || '-'} - {rec.checkOutTime || '-'}
                          </td>
                          <td className="px-4 py-3 font-bold text-blue-700">
                            {rec.hoursWorked ? `${rec.hoursWorked} hrs` : '-'}
                          </td>
                          <td className="px-4 py-3 text-slate-600">
                            {rec.remarks || '-'}
                          </td>
                          <td className="px-4 py-3 text-center">
                            {!rec.isValidated && (
                              <button
                                type="button"
                                onClick={() => handleDeleteStudentRecord(rec.id)}
                                className="p-1 text-slate-400 hover:text-rose-600 transition-colors"
                                title="Cancel submission"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* 2. ADMIN & MENTOR VIEW                                     */}
        {/* ========================================================= */}
        {isAdminOrTeacher && (
          <div className="space-y-6">
            {/* Action Alert if Pending Submissions exist */}
            {pendingList.length > 0 && activeTab !== 'PENDING_REVIEW' && (
              <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 shadow-xs">
                <div className="flex items-center gap-3">
                  <span className="p-2 bg-amber-500 text-white rounded-lg shrink-0">
                    <Clock className="w-4 h-4" />
                  </span>
                  <div>
                    <h4 className="text-xs font-bold text-amber-900">
                      {pendingList.length} Student Attendance Day(s) Awaiting Sanction
                    </h4>
                    <p className="text-[11px] text-amber-700">
                      Students submitted attendance days that require Admin approval to officially count as Present.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('PENDING_REVIEW')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 rounded-lg shadow-xs transition-colors cursor-pointer shrink-0"
                >
                  Review & Sanction ({pendingList.length})
                </button>
              </div>
            )}

            {/* Tab Navigation */}
            <div className="flex border-b border-slate-200 gap-4 overflow-x-auto">
              <button
                type="button"
                onClick={() => setActiveTab('PENDING_REVIEW')}
                className={`pb-3 text-xs font-bold border-b-2 transition-all flex items-center gap-2 cursor-pointer relative shrink-0 ${
                  activeTab === 'PENDING_REVIEW'
                    ? 'border-blue-600 text-blue-600'
                    : 'border-transparent text-slate-500 hover:text-slate-700'
                }`}
              >
                <Clock className="w-4 h-4" />
                <span>Student Submissions for Sanction</span>
                {pendingList.length > 0 && (
                  <span className="px-1.5 py-0.2 rounded-full text-[10px] font-extrabold bg-amber-500 text-white shadow-xs">
                    {pendingList.length}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('ALL_RECORDS')}
                className={`pb-3 text-xs font-bold border-b-2 transition-all flex items-center gap-2 cursor-pointer relative shrink-0 ${
                  activeTab === 'ALL_RECORDS'
                    ? 'border-blue-600 text-blue-600'
                    : 'border-transparent text-slate-500 hover:text-slate-700'
                }`}
              >
                <CalendarCheck className="w-4 h-4" />
                <span>All Attendance Records (Master Log)</span>
                {allAdminRecords.length > 0 && (
                  <span className="px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-slate-200 text-slate-700">
                    {allAdminRecords.length}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('DAILY_REGISTER')}
                className={`pb-3 text-xs font-bold border-b-2 transition-all flex items-center gap-2 cursor-pointer shrink-0 ${
                  activeTab === 'DAILY_REGISTER'
                    ? 'border-blue-600 text-blue-600'
                    : 'border-transparent text-slate-500 hover:text-slate-700'
                }`}
              >
                <Users className="w-4 h-4" />
                <span>Daily Class Register</span>
              </button>
            </div>

            {/* TAB CONTENT: PENDING REVIEW */}
            {activeTab === 'PENDING_REVIEW' && (
              <div className="space-y-4">
                {/* Banner */}
                <div className="p-4 bg-gradient-to-r from-blue-50 to-indigo-50/40 border border-blue-200/80 rounded-xl flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <span className="p-2 bg-blue-600 text-white rounded-lg shrink-0">
                      <UserCheck className="w-4 h-4" />
                    </span>
                    <div>
                      <h3 className="text-xs font-bold text-slate-900">
                        Student Submissions Awaiting Sanction ({pendingList.length})
                      </h3>
                      <p className="text-[11px] text-slate-500">
                        Students submitted these attendance dates. Sanctioning them will mark them as <strong className="text-emerald-700">Present (Sanctioned by Admin)</strong> and recalculate their official percentage.
                      </p>
                    </div>
                  </div>

                  {pendingList.length > 0 && (
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          handleValidateBatch(
                            pendingList.map((p) => p.id),
                            'SANCTION'
                          )
                        }
                        disabled={actionInProgress}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg shadow-sm transition-colors cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                        Sanction All as Present ({pendingList.length})
                      </button>
                    </div>
                  )}
                </div>

                {/* Batch Action Toolbar when items selected */}
                {selectedPendingIds.length > 0 && (
                  <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl flex flex-wrap items-center justify-between gap-3 text-xs">
                    <span className="font-semibold text-blue-900">
                      {selectedPendingIds.length} submission(s) selected
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleValidateBatch(selectedPendingIds, 'SANCTION')}
                        disabled={actionInProgress}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 text-white font-semibold rounded-lg hover:bg-emerald-700 transition-colors cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                        Sanction Selected as Present
                      </button>
                      <button
                        type="button"
                        onClick={() => handleValidateBatch(selectedPendingIds, 'MARK_ABSENT')}
                        disabled={actionInProgress}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-rose-600 text-white font-semibold rounded-lg hover:bg-rose-700 transition-colors cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                        Mark Selected Absent
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedPendingIds([])}
                        className="px-2 py-1 text-slate-500 hover:text-slate-800 cursor-pointer"
                      >
                        Clear
                      </button>
                    </div>
                  </div>
                )}

                {/* Submissions Table */}
                <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead className="bg-slate-100/70 border-b border-slate-200 text-slate-600 uppercase font-semibold">
                        <tr>
                          <th className="px-3 py-3 w-10 text-center">
                            <input
                              type="checkbox"
                              checked={
                                pendingList.length > 0 &&
                                selectedPendingIds.length === pendingList.length
                              }
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setSelectedPendingIds(pendingList.map((p) => p.id));
                                } else {
                                  setSelectedPendingIds([]);
                                }
                              }}
                              className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                            />
                          </th>
                          <th className="px-4 py-3 min-w-44">Student Name</th>
                          <th className="px-3 py-3 min-w-32">University ID</th>
                          <th className="px-3 py-3 min-w-32">College</th>
                          <th className="px-3 py-3 min-w-28">Date</th>
                          <th className="px-3 py-3 min-w-24">Hours</th>
                          <th className="px-4 py-3 min-w-56">Student Remarks</th>
                          <th className="px-4 py-3 min-w-48 text-center">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 font-normal">
                        {loadingPending ? (
                          <tr>
                            <td colSpan={8} className="text-center py-10 text-slate-400">
                              Loading pending submissions...
                            </td>
                          </tr>
                        ) : pendingList.length === 0 ? (
                          <tr>
                            <td colSpan={8} className="text-center py-12 text-slate-400">
                              <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-2 opacity-80" />
                              <p className="font-semibold text-slate-700">All submissions are up to date!</p>
                              <p className="text-[11px] text-slate-400 mt-0.5">
                                No pending student attendance submissions awaiting sanction.
                              </p>
                            </td>
                          </tr>
                        ) : (
                          pendingList.map((item: any) => {
                            const isSelected = selectedPendingIds.includes(item.id);
                            return (
                              <tr
                                key={item.id}
                                className={`transition-colors ${
                                  isSelected ? 'bg-blue-50/40' : 'hover:bg-slate-50/50'
                                }`}
                              >
                                <td className="px-3 py-3 text-center">
                                  <input
                                    type="checkbox"
                                    checked={isSelected}
                                    onChange={(e) => {
                                      if (e.target.checked) {
                                        setSelectedPendingIds((prev) => [...prev, item.id]);
                                      } else {
                                        setSelectedPendingIds((prev) =>
                                          prev.filter((id) => id !== item.id)
                                        );
                                      }
                                    }}
                                    className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                                  />
                                </td>
                                <td className="px-4 py-3 font-semibold text-slate-900">
                                  {item.student?.name || '-'}
                                </td>
                                <td className="px-3 py-3 text-slate-500 font-mono text-[11px]">
                                  {item.student?.universityId || '-'}
                                </td>
                                <td className="px-3 py-3 text-slate-600">
                                  {item.student?.college?.name || '-'}
                                </td>
                                <td className="px-3 py-3 font-medium text-slate-800">
                                  {format(new Date(item.date), 'dd/MM/yyyy')}
                                </td>
                                <td className="px-3 py-3 font-bold text-blue-700">
                                  {item.hoursWorked ? `${item.hoursWorked} hrs` : '8 hrs'}
                                </td>
                                <td className="px-4 py-3 text-slate-600">
                                  {item.remarks || '-'}
                                </td>
                                <td className="px-4 py-3 text-center">
                                  <div className="flex items-center justify-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => handleValidateBatch([item.id], 'SANCTION')}
                                      disabled={actionInProgress}
                                      className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-50 text-emerald-700 hover:bg-emerald-600 hover:text-white border border-emerald-200 rounded-lg text-xs font-bold transition-all shadow-2xs cursor-pointer"
                                      title="Sanction as Present"
                                    >
                                      <Check className="w-3.5 h-3.5" />
                                      Sanction Present
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleValidateBatch([item.id], 'MARK_ABSENT')}
                                      disabled={actionInProgress}
                                      className="inline-flex items-center gap-1 px-2.5 py-1 bg-rose-50 text-rose-700 hover:bg-rose-600 hover:text-white border border-rose-200 rounded-lg text-xs font-bold transition-all shadow-2xs cursor-pointer"
                                      title="Mark as Absent"
                                    >
                                      <X className="w-3.5 h-3.5" />
                                      Mark Absent
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* TAB CONTENT: ALL ATTENDANCE RECORDS (MASTER LOG) */}
            {activeTab === 'ALL_RECORDS' && (
              <div className="space-y-4">
                {/* Search, Filter & Quick Stats Toolbar */}
                <div className="bg-white border border-slate-200/80 rounded-xl p-4 shadow-xs space-y-3">
                  <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
                    {/* Search Bar */}
                    <div className="relative flex-1 max-w-md">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={adminSearchTerm}
                        onChange={(e) => setAdminSearchTerm(e.target.value)}
                        placeholder="Search student, university ID, college..."
                        className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 bg-slate-50/50"
                      />
                      {adminSearchTerm && (
                        <button
                          type="button"
                          onClick={() => setAdminSearchTerm('')}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs"
                        >
                          ✕
                        </button>
                      )}
                    </div>

                    {/* Filter Pills */}
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0">
                      <button
                        type="button"
                        onClick={() => setAdminStatusFilter('ALL')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                          adminStatusFilter === 'ALL'
                            ? 'bg-blue-600 text-white shadow-xs'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        All ({allAdminRecords.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setAdminStatusFilter('PENDING')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                          adminStatusFilter === 'PENDING'
                            ? 'bg-amber-600 text-white shadow-xs'
                            : 'bg-amber-50 text-amber-700 hover:bg-amber-100 border border-amber-200'
                        }`}
                      >
                        <Clock className="w-3.5 h-3.5" />
                        Pending Sanction ({adminPendingCount})
                      </button>
                      <button
                        type="button"
                        onClick={() => setAdminStatusFilter('VALIDATED')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                          adminStatusFilter === 'VALIDATED'
                            ? 'bg-emerald-600 text-white shadow-xs'
                            : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Sanctioned ({adminValidatedCount})
                      </button>
                      <button
                        type="button"
                        onClick={() => setAdminStatusFilter('ABSENT')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                          adminStatusFilter === 'ABSENT'
                            ? 'bg-rose-600 text-white shadow-xs'
                            : 'bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200'
                        }`}
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        Absent ({adminAbsentCount})
                      </button>

                      <button
                        type="button"
                        onClick={loadAllAdminRecords}
                        disabled={loadingAllRecords}
                        className="p-1.5 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer ml-1"
                        title="Refresh attendance records"
                      >
                        <RefreshCw className={`w-4 h-4 ${loadingAllRecords ? 'animate-spin text-blue-600' : ''}`} />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Table Card */}
                <div className="bg-white border border-slate-200/80 rounded-xl overflow-hidden shadow-xs">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-50/80 border-b border-slate-200 text-slate-500 font-semibold uppercase text-[10px] tracking-wider">
                          <th className="px-4 py-3">Date</th>
                          <th className="px-4 py-3">Student</th>
                          <th className="px-3 py-3">Univ ID / Roll</th>
                          <th className="px-3 py-3">College</th>
                          <th className="px-3 py-3 text-center">Status</th>
                          <th className="px-3 py-3 text-center">Sanction Status</th>
                          <th className="px-3 py-3">Hours</th>
                          <th className="px-4 py-3">Remarks</th>
                          <th className="px-4 py-3 text-center">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {loadingAllRecords ? (
                          <tr>
                            <td colSpan={9} className="text-center py-12 text-slate-400">
                              <RefreshCw className="w-5 h-5 text-blue-600 animate-spin mx-auto mb-2" />
                              Loading attendance records...
                            </td>
                          </tr>
                        ) : filteredAdminRecords.length === 0 ? (
                          <tr>
                            <td colSpan={9} className="text-center py-12 text-slate-400">
                              <Calendar className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                              <p className="font-semibold text-slate-700">No attendance records found</p>
                              <p className="text-[11px] text-slate-400 mt-0.5">
                                {adminSearchTerm
                                  ? `No results match "${adminSearchTerm}". Try adjusting your search or filters.`
                                  : 'No student attendance records recorded yet.'}
                              </p>
                            </td>
                          </tr>
                        ) : (
                          filteredAdminRecords.map((item: any) => {
                            const isPending = !item.isValidated;
                            return (
                              <tr key={item.id} className="hover:bg-slate-50/50 transition-colors">
                                <td className="px-4 py-3 font-semibold text-slate-800 whitespace-nowrap">
                                  {format(new Date(item.date), 'dd/MM/yyyy')}
                                </td>
                                <td className="px-4 py-3 font-semibold text-slate-900 whitespace-nowrap">
                                  {item.student?.name || '-'}
                                </td>
                                <td className="px-3 py-3 text-slate-500 font-mono text-[11px] whitespace-nowrap">
                                  {item.student?.universityId || '-'}
                                </td>
                                <td className="px-3 py-3 text-slate-600 whitespace-nowrap">
                                  {item.student?.college?.name || '-'}
                                </td>
                                <td className="px-3 py-3 text-center whitespace-nowrap">
                                  {item.status === 'PRESENT' ? (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                      Present
                                    </span>
                                  ) : item.status === 'HALF_DAY' ? (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                                      Half Day
                                    </span>
                                  ) : item.status === 'ABSENT' ? (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                                      Absent
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-slate-50 text-slate-600 border border-slate-200">
                                      {item.status}
                                    </span>
                                  )}
                                </td>
                                <td className="px-3 py-3 text-center whitespace-nowrap">
                                  {isPending ? (
                                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-300">
                                      <Clock className="w-3 h-3 text-amber-600" />
                                      Pending Sanction
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-300">
                                      <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                      Sanctioned by Admin
                                    </span>
                                  )}
                                </td>
                                <td className="px-3 py-3 font-semibold text-slate-700 whitespace-nowrap">
                                  {item.hoursWorked ? `${item.hoursWorked} hrs` : '-'}
                                </td>
                                <td className="px-4 py-3 text-slate-600 max-w-xs truncate">
                                  {item.remarks || '-'}
                                </td>
                                <td className="px-4 py-3 text-center whitespace-nowrap">
                                  <div className="flex items-center justify-center gap-1.5">
                                    {isPending ? (
                                      <>
                                        <button
                                          type="button"
                                          onClick={() => handleValidateBatch([item.id], 'SANCTION')}
                                          disabled={actionInProgress}
                                          className="inline-flex items-center gap-1 px-2 py-1 bg-emerald-50 text-emerald-700 hover:bg-emerald-600 hover:text-white border border-emerald-200 rounded-lg text-xs font-bold transition-all shadow-2xs cursor-pointer"
                                          title="Sanction as Present"
                                        >
                                          <Check className="w-3.5 h-3.5" />
                                          Sanction
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => handleValidateBatch([item.id], 'MARK_ABSENT')}
                                          disabled={actionInProgress}
                                          className="inline-flex items-center gap-1 px-2 py-1 bg-rose-50 text-rose-700 hover:bg-rose-600 hover:text-white border border-rose-200 rounded-lg text-xs font-bold transition-all shadow-2xs cursor-pointer"
                                          title="Mark as Absent"
                                        >
                                          <X className="w-3.5 h-3.5" />
                                          Absent
                                        </button>
                                      </>
                                    ) : item.status !== 'ABSENT' ? (
                                      <button
                                        type="button"
                                        onClick={() => handleValidateBatch([item.id], 'MARK_ABSENT')}
                                        disabled={actionInProgress}
                                        className="inline-flex items-center gap-1 px-2 py-1 bg-slate-50 text-slate-600 hover:bg-rose-50 hover:text-rose-700 border border-slate-200 rounded-lg text-xs font-semibold transition-all cursor-pointer"
                                        title="Revoke and mark as Absent"
                                      >
                                        <X className="w-3 h-3" />
                                        Mark Absent
                                      </button>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() => handleValidateBatch([item.id], 'SANCTION')}
                                        disabled={actionInProgress}
                                        className="inline-flex items-center gap-1 px-2 py-1 bg-slate-50 text-slate-600 hover:bg-emerald-50 hover:text-emerald-700 border border-slate-200 rounded-lg text-xs font-semibold transition-all cursor-pointer"
                                        title="Change to Sanctioned Present"
                                      >
                                        <Check className="w-3 h-3" />
                                        Sanction
                                      </button>
                                    )}

                                    <button
                                      type="button"
                                      onClick={() => handleDeleteRecord(item.id)}
                                      className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-md transition-colors cursor-pointer"
                                      title="Delete record"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* TAB CONTENT: DAILY REGISTER */}
            {activeTab === 'DAILY_REGISTER' && (
              <AttendanceSheet
                date={date}
                onDateChange={setDate}
                rows={rows}
                onRowChange={handleRowChange}
                onMarkAll={handleMarkAll}
                onSave={handleSaveDailySheet}
                saving={saving}
                onDeleteRecord={handleDeleteRecord}
                onValidateRecord={handleSingleValidateInSheet}
                readOnly={false}
              />
            )}
          </div>
        )}

        {/* ========================================================= */}
        {/* 3. COLLEGE / COLLEGE TEACHER VIEW (READ-ONLY)              */}
        {/* ========================================================= */}
        {isViewOnly && (
          <div className="space-y-6">
            <AttendanceSheet
              date={date}
              onDateChange={setDate}
              rows={rows}
              onRowChange={handleRowChange}
              onMarkAll={handleMarkAll}
              onSave={handleSaveDailySheet}
              saving={false}
              readOnly={true}
            />
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}

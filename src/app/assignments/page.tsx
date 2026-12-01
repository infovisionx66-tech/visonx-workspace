'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { useAuth } from '@/context/AuthContext';
import { DataTable, Column } from '@/components/ui/DataTable';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Modal } from '@/components/ui/Modal';
import {
  FileCheck2,
  Plus,
  Upload,
  Calendar,
  Clock,
  Eye,
  FileText,
  CheckCircle,
  AlertCircle,
  Cloud,
  Paperclip,
  ExternalLink,
  Trash2,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { format } from 'date-fns';

export default function AssignmentsPage() {
  const { user } = useAuth();
  const [assignments, setAssignments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Create Assignment Modal
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [question, setQuestion] = useState('');
  const [instructions, setInstructions] = useState('');
  const [type, setType] = useState('PRACTICAL');
  const [internshipSubjectId, setInternshipSubjectId] = useState('');
  const [maxMarks, setMaxMarks] = useState(100);
  const [startDate, setStartDate] = useState(new Date().toISOString().split('T')[0]);
  const [deadline, setDeadline] = useState(
    new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
  );
  const [assignTo, setAssignTo] = useState<'ALL_SUBJECT' | 'ALL_STUDENTS' | 'INDIVIDUAL'>('ALL_SUBJECT');
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [selectedTeacherId, setSelectedTeacherId] = useState<string>('');
  const [teachers, setTeachers] = useState<any[]>([]);
  const [internshipSubjects, setInternshipSubjects] = useState<any[]>([]);
  const [students, setStudents] = useState<any[]>([]);
  const [studentSearchTerm, setStudentSearchTerm] = useState('');
  const [attachmentFile, setAttachmentFile] = useState<File | null>(null);
  const [createLoading, setCreateLoading] = useState(false);
  const [createError, setCreateError] = useState('');

  // Student Upload PDF Modal
  const [uploadModalAssignment, setUploadModalAssignment] = useState<any | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadLoading, setUploadLoading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [uploadSuccess, setUploadSuccess] = useState('');

  const isAdmin = user?.role === 'SUPER_ADMIN' || user?.role === 'ADMIN';
  const isTeacher = user?.role === 'TEACHER';
  const isAdminOrTeacher = isAdmin || isTeacher;
  const isStudent = user?.role === 'STUDENT';

  const fetchAssignments = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/assignments');
      const data = await res.json();
      if (data.success) setAssignments(data.data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAssignments();

    async function loadAux() {
      try {
        const promises: Promise<any>[] = [
          fetch('/api/internship-subjects?activeOnly=true'),
          fetch('/api/students?pageSize=200'),
        ];

        if (isAdmin) {
          promises.push(fetch('/api/teachers'));
        }

        const responses = await Promise.all(promises);
        const dataJson = await Promise.all(responses.map((r) => r.json()));

        const sData = dataJson[0];
        const stData = dataJson[1];

        if (sData.success) {
          setInternshipSubjects(sData.data);
          if (sData.data.length > 0) setInternshipSubjectId(sData.data[0].id);
        }
        if (stData.success) setStudents(stData.data);

        if (isAdmin && dataJson[2]?.success) {
          setTeachers(dataJson[2].data || []);
        }
      } catch (err) {
        console.error(err);
      }
    }
    loadAux();
  }, [isAdmin]);

  const filteredStudents = students.filter((st) => {
    if (!studentSearchTerm.trim()) return true;
    const term = studentSearchTerm.toLowerCase();
    return (
      st.name?.toLowerCase().includes(term) ||
      st.universityId?.toLowerCase().includes(term) ||
      st.college?.name?.toLowerCase().includes(term)
    );
  });

  const handleDeleteAssignment = async (id: string, assignmentTitle: string) => {
    if (!confirm(`Are you sure you want to delete assignment "${assignmentTitle}"?`)) return;
    try {
      const res = await fetch(`/api/assignments/${id}`, { method: 'DELETE' });
      const data = await res.json();
      if (data.success) {
        fetchAssignments();
      } else {
        alert(data.message || 'Failed to delete assignment');
      }
    } catch {
      alert('An error occurred while deleting the assignment');
    }
  };

  const handleCreateAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError('');
    setCreateLoading(true);

    try {
      const targetSubjectId = internshipSubjectId || (internshipSubjects.length > 0 ? internshipSubjects[0].id : '');
      if (!targetSubjectId) {
        setCreateError('Please select or configure an Internship Domain Track before creating an assignment.');
        setCreateLoading(false);
        return;
      }

      let attachmentUrl: string | undefined = undefined;
      let attachmentName: string | undefined = undefined;

      // If an attachment file is selected, upload it to cloud storage first
      if (attachmentFile) {
        const formData = new FormData();
        formData.append('file', attachmentFile);
        formData.append('category', 'assignments');
        formData.append('description', `Task attachment for: ${title}`);

        const uploadRes = await fetch('/api/storage/upload', {
          method: 'POST',
          body: formData,
        });

        if (uploadRes.status === 413) {
          setCreateError('Attachment is too large (max ~4 MB on cloud server). Please compress the file and retry.');
          setCreateLoading(false);
          return;
        }

        const isJson = uploadRes.headers.get('content-type')?.includes('application/json');
        const uploadData = isJson ? await uploadRes.json() : null;

        if (!uploadRes.ok || !uploadData?.success || !uploadData?.data) {
          setCreateError(uploadData?.message || 'Failed to upload assignment attachment. Please try again.');
          setCreateLoading(false);
          return;
        }

        attachmentUrl = uploadData.data.fileUrl;
        attachmentName = uploadData.data.fileName;
      }

      const res = await fetch('/api/assignments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          description,
          question,
          instructions: instructions || undefined,
          type,
          internshipSubjectId: targetSubjectId,
          teacherId: selectedTeacherId || undefined,
          maxMarks: Number(maxMarks) || 100,
          startDate: startDate || new Date().toISOString().split('T')[0],
          deadline,
          assignTo,
          studentIds: assignTo === 'INDIVIDUAL' ? selectedStudentIds : undefined,
          attachmentUrl,
          attachmentName,
        }),
      });
      const data = await res.json();

      if (!data.success) {
        setCreateError(data.message || 'Failed to create assignment');
      } else {
        setCreateModalOpen(false);
        setTitle('');
        setDescription('');
        setQuestion('');
        setInstructions('');
        setSelectedTeacherId('');
        setSelectedStudentIds([]);
        setAttachmentFile(null);
        setCreateError('');
        fetchAssignments();
      }
    } catch {
      setCreateError('An unexpected error occurred while creating the assignment');
    } finally {
      setCreateLoading(false);
    }
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadModalAssignment || !selectedFile) return;

    if (!selectedFile.name.toLowerCase().endsWith('.pdf')) {
      setUploadError('Only PDF files are allowed');
      return;
    }

    setUploadLoading(true);
    setUploadError('');
    setUploadSuccess('');

    try {
      const formData = new FormData();
      formData.append('file', selectedFile);
      formData.append('assignmentId', uploadModalAssignment.id);

      const res = await fetch('/api/submissions', {
        method: 'POST',
        body: formData,
      });

      if (res.status === 413) {
        setUploadError('PDF file exceeds the cloud upload limit (~4 MB). Please compress your PDF and try again.');
        return;
      }

      const isJson = res.headers.get('content-type')?.includes('application/json');
      const data = isJson ? await res.json() : null;

      if (!res.ok || !data?.success) {
        setUploadError(data?.message || 'Failed to upload PDF work');
      } else {
        setUploadSuccess(data.message || 'Work submitted successfully!');
        setTimeout(() => {
          setUploadModalAssignment(null);
          setSelectedFile(null);
          setUploadSuccess('');
          fetchAssignments();
        }, 1500);
      }
    } catch {
      setUploadError('Upload failed. Please check connection and file size.');
    } finally {
      setUploadLoading(false);
    }
  };


  const columns: Column<any>[] = [
    {
      header: 'Assignment / Task Title',
      accessorKey: 'title',
      cell: (row) => (
        <div>
          <Link
            href={`/assignments/${row.id}`}
            className="font-bold text-slate-900 hover:text-blue-600 block transition-colors"
          >
            {row.title}
          </Link>
          <span className="text-xs text-slate-500 line-clamp-1">{row.description}</span>
          {row.attachmentUrl && (
            <div className="mt-1 flex items-center gap-1.5">
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                <Paperclip className="w-3 h-3" />
                {row.attachmentName || 'Task PDF / Document'}
              </span>
            </div>
          )}
        </div>
      ),
    },
    {
      header: 'Domain Track',
      cell: (row) => (
        <span className="text-xs font-medium text-slate-700 bg-slate-100 px-2.5 py-1 rounded-md">
          {row.internshipSubject?.name}
        </span>
      ),
    },
    {
      header: 'Max Marks',
      cell: (row) => <span className="font-semibold text-slate-800">{row.maxMarks} pts</span>,
    },
    {
      header: 'Deadline',
      cell: (row) => (
        <span className="text-xs text-slate-600 font-medium">
          {format(new Date(row.deadline), 'dd/MM/yyyy')}
        </span>
      ),
    },
    ...(isStudent
      ? [
          {
            header: 'My Status',
            cell: (row: any) => {
              const myStatus = row.studentAssignments?.[0]?.status || 'PENDING';
              return <StatusBadge status={myStatus} size="sm" />;
            },
          },
        ]
      : [
          {
            header: 'Submissions',
            cell: (row: any) => (
              <span className="text-xs font-bold text-blue-600">
                {row._count?.submissions || 0} / {row._count?.studentAssignments || 0}
              </span>
            ),
          },
        ]),
    {
      header: 'Actions',
      cell: (row) => (
        <div className="flex items-center gap-2">
          {row.attachmentUrl && (
            <a
              href={row.attachmentUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg transition-colors"
              title="Download or preview reference task file"
            >
              <Paperclip className="w-3.5 h-3.5" />
              File
            </a>
          )}

          <Link
            href={`/assignments/${row.id}`}
            className="px-2.5 py-1 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
          >
            Details
          </Link>

          {isAdmin && (
            <button
              type="button"
              onClick={() => handleDeleteAssignment(row.id, row.title)}
              className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
              title="Delete Assignment"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}

          {isStudent && (
            <button
              onClick={() => {
                setUploadModalAssignment(row);
                setSelectedFile(null);
                setUploadError('');
                setUploadSuccess('');
              }}
              className="inline-flex items-center gap-1 px-3 py-1 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-xs transition-colors cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              Upload PDF
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-slate-900 tracking-tight">
              {isStudent ? 'My Assigned Questions & Tasks' : 'Assignment Management'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {isStudent
                ? 'Review assigned practical work, upload answers in PDF format, and receive mentor evaluations'
                : 'Create problem sets, assign individual cohorts, and supervise incoming student work'}
            </p>
          </div>

          {isAdminOrTeacher && (
            <button
              onClick={() => setCreateModalOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-sm transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Create New Assignment
            </button>
          )}
        </div>

        <DataTable
          columns={columns}
          data={assignments}
          loading={loading}
          searchPlaceholder="Search assignment title..."
        />

        {/* Create Assignment Modal */}
        <Modal
          isOpen={createModalOpen}
          onClose={() => setCreateModalOpen(false)}
          title="Create New Assignment"
          description="Assign questions, practical tasks, or capstone projects to students"
          maxWidth="2xl"
        >
          <form onSubmit={handleCreateAssignment} className="space-y-4">
            {createError && (
              <div className="flex items-start gap-2 p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">Cannot Create Assignment</p>
                  <p className="mt-0.5">{createError}</p>
                </div>
              </div>
            )}

            {isAdmin && (
              <div className="flex items-center justify-between p-2.5 bg-blue-50 border border-blue-200 rounded-xl text-xs">
                <span className="inline-flex items-center gap-1.5 font-bold text-blue-800">
                  <ShieldCheck className="w-4 h-4 text-blue-600" />
                  Administrator Assignment Mode
                </span>
                <span className="text-[11px] text-blue-600">
                  Full access to create, assign, and distribute tasks
                </span>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                Assignment Title <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Python OOP & Inventory System Implementation"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>

            {isAdmin && (
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Assigning Mentor / Teacher
                </label>
                <select
                  value={selectedTeacherId}
                  onChange={(e) => setSelectedTeacherId(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                >
                  <option value="">Default Mentor for this Track / System Administrator</option>
                  {teachers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.department || t.college?.name || 'Academic Mentor'})
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Assign under a specific faculty mentor, or leave default for System Administrator.
                </p>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Internship Subject <span className="text-rose-500">*</span>
                </label>
                <select
                  value={internshipSubjectId}
                  onChange={(e) => {
                    setInternshipSubjectId(e.target.value);
                    if (createError) setCreateError('');
                  }}
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg"
                  required
                >
                  <option value="" disabled>-- Select Track --</option>
                  {internshipSubjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Assignment Type
                </label>
                <select
                  value={type}
                  onChange={(e) => setType(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg"
                >
                  <option value="PRACTICAL">Practical Work</option>
                  <option value="PROJECT">Capstone Project</option>
                  <option value="QUESTION">Question / Logic</option>
                  <option value="TASK">Task / Lab</option>
                  <option value="QUIZ">Quiz / Assessment</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                Description / Overview <span className="text-rose-500">*</span>
              </label>
              <textarea
                rows={2}
                required
                placeholder="Brief summary of assignment goals..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                Problem Statement / Questions <span className="text-rose-500">*</span>
              </label>
              <textarea
                rows={3}
                required
                placeholder="Specific questions, constraints, or feature requirements..."
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                Submission Instructions
              </label>
              <input
                type="text"
                placeholder="e.g. Upload a single consolidated PDF including source code and execution logs"
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Maximum Marks
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  value={maxMarks}
                  onChange={(e) => setMaxMarks(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Start Date
                </label>
                <input
                  type="date"
                  required
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Deadline <span className="text-rose-500">*</span>
                </label>
                <input
                  type="date"
                  required
                  value={deadline}
                  onChange={(e) => setDeadline(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                Reference Material / Task File (Uploaded to Google Drive)
              </label>
              <div className="flex items-center gap-3">
                <input
                  type="file"
                  accept=".pdf,.docx,.doc,.txt,.zip"
                  onChange={(e) => {
                    if (e.target.files && e.target.files[0]) {
                      setAttachmentFile(e.target.files[0]);
                    } else {
                      setAttachmentFile(null);
                    }
                  }}
                  className="block w-full text-xs text-slate-500 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 cursor-pointer"
                />
              </div>
              <p className="text-[11px] text-slate-400 mt-1 flex items-center gap-1">
                <Cloud className="w-3.5 h-3.5 text-blue-500" />
                Optional task question paper, guidelines, or template stored in Google Drive.
              </p>
            </div>

            {/* Target Assignment */}
            <div className="p-3 bg-blue-50/50 rounded-xl border border-blue-200">
              <label className="block text-xs font-bold text-blue-900 uppercase mb-2">
                Assign Audience & Distribution
              </label>
              <div className="flex flex-wrap gap-4 mb-2">
                <label className="flex items-center gap-1.5 text-xs font-semibold cursor-pointer text-slate-800">
                  <input
                    type="radio"
                    name="assignTo"
                    checked={assignTo === 'ALL_SUBJECT'}
                    onChange={() => setAssignTo('ALL_SUBJECT')}
                  />
                  All Students in this Subject Track
                </label>
                {isAdmin && (
                  <label className="flex items-center gap-1.5 text-xs font-semibold cursor-pointer text-slate-800">
                    <input
                      type="radio"
                      name="assignTo"
                      checked={assignTo === 'ALL_STUDENTS'}
                      onChange={() => setAssignTo('ALL_STUDENTS')}
                    />
                    All Students (Entire Institution)
                  </label>
                )}
                <label className="flex items-center gap-1.5 text-xs font-semibold cursor-pointer text-slate-800">
                  <input
                    type="radio"
                    name="assignTo"
                    checked={assignTo === 'INDIVIDUAL'}
                    onChange={() => setAssignTo('INDIVIDUAL')}
                  />
                  Select Individual Students ({selectedStudentIds.length})
                </label>
              </div>

              {assignTo === 'INDIVIDUAL' && (
                <div className="space-y-2 mt-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="relative flex-1">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        placeholder="Search student by name or university ID..."
                        value={studentSearchTerm}
                        onChange={(e) => setStudentSearchTerm(e.target.value)}
                        className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                      />
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => setSelectedStudentIds(filteredStudents.map((s) => s.id))}
                        className="px-2 py-1 text-[11px] font-semibold text-blue-700 bg-white border border-blue-200 rounded-md hover:bg-blue-50 cursor-pointer"
                      >
                        Select All ({filteredStudents.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedStudentIds([])}
                        className="px-2 py-1 text-[11px] font-medium text-slate-600 bg-white border border-slate-200 rounded-md hover:bg-slate-50 cursor-pointer"
                      >
                        Clear
                      </button>
                    </div>
                  </div>

                  <div className="max-h-40 overflow-y-auto bg-white p-2 rounded-lg border border-slate-200 text-xs divide-y divide-slate-100">
                    {filteredStudents.length === 0 ? (
                      <p className="text-center py-4 text-slate-400 text-xs">No matching students found</p>
                    ) : (
                      filteredStudents.map((st) => {
                        const isChecked = selectedStudentIds.includes(st.id);
                        return (
                          <label
                            key={st.id}
                            className={`flex items-center gap-2 py-1.5 px-2 rounded cursor-pointer transition-colors ${
                              isChecked ? 'bg-blue-50/60 font-medium' : 'hover:bg-slate-50'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => {
                                if (isChecked) {
                                  setSelectedStudentIds(selectedStudentIds.filter((id) => id !== st.id));
                                } else {
                                  setSelectedStudentIds([...selectedStudentIds, st.id]);
                                }
                              }}
                              className="rounded text-blue-600 focus:ring-blue-500"
                            />
                            <span className="text-slate-800">{st.name}</span>
                            <span className="text-[11px] text-slate-400 font-mono">({st.universityId})</span>
                            {st.college?.name && (
                              <span className="text-[10px] text-slate-500 ml-auto truncate max-w-[160px]">
                                {st.college.name}
                              </span>
                            )}
                          </label>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCreateModalOpen(false)}
                className="px-4 py-2 text-xs font-medium text-slate-600 bg-white border border-slate-200 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={createLoading}
                className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-sm cursor-pointer"
              >
                {createLoading ? 'Publishing...' : 'Publish Assignment'}
              </button>
            </div>
          </form>
        </Modal>

        {/* Student PDF Upload Modal */}
        <Modal
          isOpen={!!uploadModalAssignment}
          onClose={() => setUploadModalAssignment(null)}
          title={`Upload Work: ${uploadModalAssignment?.title}`}
          description="Upload your completed solution in PDF format (Max 15MB). Submissions are safely stored in Google Drive."
          maxWidth="md"
        >
          <form onSubmit={handleUploadSubmit} className="space-y-4">
            {uploadError && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                {uploadError}
              </div>
            )}
            {uploadSuccess && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs rounded-xl flex items-center gap-2">
                <CheckCircle className="w-4 h-4 shrink-0" />
                {uploadSuccess}
              </div>
            )}

            <div className="p-4 bg-slate-50 rounded-xl border border-dashed border-slate-300 text-center">
              <Upload className="w-8 h-8 text-blue-600 mx-auto mb-2" />
              <p className="text-xs font-semibold text-slate-700">Select PDF document to upload</p>
              <p className="text-[11px] text-slate-400 mt-0.5">
                PDF files only (stored with 15 GB Google Drive storage)
              </p>

              <input
                type="file"
                accept=".pdf,application/pdf"
                required
                onChange={(e) => {
                  if (e.target.files && e.target.files[0]) {
                    setSelectedFile(e.target.files[0]);
                  }
                }}
                className="mt-3 block w-full text-xs text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 cursor-pointer"
              />
            </div>

            {selectedFile && (
              <div className="p-3 bg-blue-50/50 rounded-lg border border-blue-200 flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-blue-600" />
                  <span className="font-semibold text-slate-800">{selectedFile.name}</span>
                </div>
                <span className="text-[11px] text-slate-400 font-mono">
                  {Math.round(selectedFile.size / 1024)} KB
                </span>
              </div>
            )}

            <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setUploadModalAssignment(null)}
                className="px-4 py-2 text-xs font-medium text-slate-600 bg-white border border-slate-200 rounded-lg cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={uploadLoading || !selectedFile}
                className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-sm disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
              >
                {uploadLoading && (
                  <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                )}
                {uploadLoading ? 'Uploading to Drive...' : 'Submit PDF'}
              </button>
            </div>
          </form>
        </Modal>
      </div>
    </DashboardLayout>
  );
}

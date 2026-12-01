'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { User, Mail, Lock, Building2, BookOpen, Clock, Calendar, CheckCircle, ArrowRight } from 'lucide-react';

export default function RegisterPage() {
  const router = useRouter();

  // Form states
  const [studentName, setStudentName] = useState('');
  const [universityId, setUniversityId] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [collegeId, setCollegeId] = useState('');
  const [collegeSubjectId, setCollegeSubjectId] = useState('');
  const [internshipSubjectId, setInternshipSubjectId] = useState('');
  const [startingDate, setStartingDate] = useState(new Date().toISOString().split('T')[0]);
  const [durationType, setDurationType] = useState<'HOURS' | 'DAYS'>('DAYS');
  const [durationValue, setDurationValue] = useState<number>(30);

  // Dynamic dropdown data
  const [colleges, setColleges] = useState<any[]>([]);
  const [collegeSubjects, setCollegeSubjects] = useState<any[]>([]);
  const [internshipSubjects, setInternshipSubjects] = useState<any[]>([]);
  const [durationOptions, setDurationOptions] = useState<any[]>([]);

  const [loading, setLoading] = useState(false);
  const [fetchingOptions, setFetchingOptions] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  // Load Colleges, Internship Subjects, Duration Options on Mount
  useEffect(() => {
    async function loadInitialData() {
      try {
        const [cRes, iRes, dRes] = await Promise.all([
          fetch('/api/colleges?activeOnly=true'),
          fetch('/api/internship-subjects?activeOnly=true'),
          fetch('/api/duration-options?activeOnly=true'),
        ]);

        const [cData, iData, dData] = await Promise.all([cRes.json(), iRes.json(), dRes.json()]);

        if (cData.success) {
          setColleges(cData.data);
          if (cData.data.length > 0) setCollegeId(cData.data[0].id);
        }
        if (iData.success) {
          setInternshipSubjects(iData.data);
          if (iData.data.length > 0) setInternshipSubjectId(iData.data[0].id);
        }
        if (dData.success) {
          setDurationOptions(dData.data);
        }
      } catch (err) {
        console.error('Failed to load form options:', err);
      } finally {
        setFetchingOptions(false);
      }
    }
    loadInitialData();
  }, []);

  // When collegeId changes, filter college subjects
  useEffect(() => {
    if (!collegeId) return;

    async function fetchCollegeSubjects() {
      try {
        const res = await fetch(`/api/college-subjects?collegeId=${collegeId}&activeOnly=true`);
        const data = await res.json();
        if (data.success) {
          setCollegeSubjects(data.data);
          if (data.data.length > 0) {
            setCollegeSubjectId(data.data[0].id);
          } else {
            setCollegeSubjectId('');
          }
        }
      } catch (err) {
        console.error(err);
      }
    }

    fetchCollegeSubjects();
  }, [collegeId]);

  // Filter duration presets based on durationType
  const currentDurationPresets = durationOptions.filter((d) => d.type === durationType);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentName,
          universityId,
          email,
          password,
          collegeId,
          collegeSubjectId,
          internshipSubjectId,
          startingDate,
          durationType,
          durationValue: Number(durationValue),
        }),
      });

      const data = await res.json();

      if (!data.success) {
        setError(data.message || 'Registration failed');
      } else {
        setSuccess(true);
      }
    } catch {
      setError('An error occurred during registration. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-blue-700 via-blue-500 via-35% to-white py-6 sm:py-12 px-3 sm:px-6 lg:px-8">
      <div className="max-w-2xl mx-auto">
        <div className="text-center mb-6 sm:mb-8">
          <div className="inline-flex items-center gap-3.5 px-2 py-1 mb-3 text-left">
            <div className="inline-flex items-center justify-center w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-white p-1.5 border border-blue-200 shadow-lg shrink-0">
              <div className="relative w-full h-full">
                <Image src="/logo.png" alt="VisionX Logo" fill className="object-contain" priority />
              </div>
            </div>
            <div className="flex flex-col justify-center">
              <span className="text-lg sm:text-xl font-black tracking-tight uppercase leading-none">
                <span className="text-white">VISION </span>
                <span className="text-black">X</span>
              </span>
              <span className="text-lg sm:text-xl font-black tracking-tight text-white uppercase leading-none mt-1">
                WORKSPACE
              </span>
              <p className="mt-1.5 text-[9px] text-blue-100 uppercase tracking-[0.2em] font-bold leading-none">
                FOR THE FUTURE
              </p>
            </div>
          </div>
          <h2 className="text-lg sm:text-2xl font-extrabold text-white mt-2">Student Account Registration</h2>
          <p className="mt-1 text-xs sm:text-sm text-blue-50">
            Create your account to start and manage your VisionX internship program.
          </p>
          <p className="mt-1 text-[11px] sm:text-xs text-blue-100">
            Only student accounts can be created here. Admin, Mentor, College, and College Teacher accounts are created exclusively by the Administrator.
          </p>
        </div>

        <div className="bg-white/95 backdrop-blur-xl shadow-2xl shadow-blue-900/10 rounded-2xl p-4 sm:p-10 border border-blue-100/80">
          {success ? (
            <div className="text-center py-8">
              <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto mb-4">
                <CheckCircle className="w-10 h-10" />
              </div>
              <h3 className="text-2xl font-bold text-slate-900">Registration Successful!</h3>
              <p className="mt-2 text-sm text-slate-600 max-w-md mx-auto">
                Welcome <span className="font-semibold text-slate-800">{studentName}</span>! Your
                student account (<span className="font-mono text-blue-700">{universityId}</span>)
                has been registered successfully in vision x workspace.
              </p>
              <div className="mt-6">
                <Link
                  href="/login"
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-blue-600 text-white font-semibold hover:bg-blue-700 shadow-md transition-all"
                >
                  Proceed to Login
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-6">
              {error && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium">
                  {error}
                </div>
              )}

              {/* 1. Student Name & University ID */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Student Full Name <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      placeholder="e.g. Aarav Sharma"
                      minLength={2}
                      maxLength={100}
                      value={studentName}
                      onChange={(e) => setStudentName(e.target.value)}
                      className="w-full pl-9 pr-4 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    University ID <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <BookOpen className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      placeholder="e.g. KTU123456"
                      value={universityId}
                      onChange={(e) => setUniversityId(e.target.value)}
                      className="w-full pl-9 pr-4 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 uppercase"
                    />
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1">Must be unique per university record</p>
                </div>
              </div>

              {/* Email & Password */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Email Address <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      required
                      placeholder="name@ktu.edu"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full pl-9 pr-4 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Password <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="password"
                      required
                      minLength={8}
                      placeholder="min 8 chars, 1 letter, 1 number"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full pl-9 pr-4 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
                    />
                  </div>
                </div>
              </div>

              {/* College & College Subject Dropdowns */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    College Name <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <Building2 className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <select
                      required
                      value={collegeId}
                      onChange={(e) => setCollegeId(e.target.value)}
                      className="w-full pl-9 pr-4 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
                    >
                      {fetchingOptions ? (
                        <option>Loading colleges...</option>
                      ) : (
                        colleges.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name} {c.code ? `(${c.code})` : ''}
                          </option>
                        ))
                      )}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    College Subject / Department <span className="text-rose-500">*</span>
                  </label>
                  <select
                    required
                    value={collegeSubjectId}
                    onChange={(e) => setCollegeSubjectId(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
                  >
                    {collegeSubjects.length === 0 ? (
                      <option value="">No subjects found for college</option>
                    ) : (
                      collegeSubjects.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} {s.code ? `(${s.code})` : ''}
                        </option>
                      ))
                    )}
                  </select>
                </div>
              </div>

              {/* Internship Subject & Starting Date */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Internship Subject <span className="text-rose-500">*</span>
                  </label>
                  <select
                    required
                    value={internshipSubjectId}
                    onChange={(e) => setInternshipSubjectId(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
                  >
                    {internshipSubjects.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Starting Date <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <Calendar className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="date"
                      required
                      value={startingDate}
                      onChange={(e) => setStartingDate(e.target.value)}
                      className="w-full pl-9 pr-4 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
                    />
                  </div>
                </div>
              </div>

              {/* Duration Type & Value */}
              <div className="p-4 rounded-xl bg-blue-50/60 border border-blue-100">
                <label className="block text-xs font-bold text-blue-900 uppercase tracking-wider mb-2">
                  Duration Mode & Target
                </label>

                <div className="flex items-center gap-6 mb-3">
                  <label className="flex items-center gap-2 cursor-pointer text-sm font-semibold text-slate-800">
                    <input
                      type="radio"
                      name="durationType"
                      value="DAYS"
                      checked={durationType === 'DAYS'}
                      onChange={() => {
                        setDurationType('DAYS');
                        setDurationValue(30);
                      }}
                      className="text-blue-600 focus:ring-blue-500"
                    />
                    Days Mode
                  </label>

                  <label className="flex items-center gap-2 cursor-pointer text-sm font-semibold text-slate-800">
                    <input
                      type="radio"
                      name="durationType"
                      value="HOURS"
                      checked={durationType === 'HOURS'}
                      onChange={() => {
                        setDurationType('HOURS');
                        setDurationValue(120);
                      }}
                      className="text-blue-600 focus:ring-blue-500"
                    />
                    Hours Mode
                  </label>
                </div>

                <div className="flex items-center gap-3">
                  <div className="flex-1">
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      Select or specify Number of {durationType === 'HOURS' ? 'Hours' : 'Days'}:
                    </label>
                    <input
                      type="number"
                      required
                      min={1}
                      value={durationValue}
                      onChange={(e) => setDurationValue(Number(e.target.value))}
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
                    />
                  </div>

                  {currentDurationPresets.length > 0 && (
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 mb-1">
                        Preset Options:
                      </label>
                      <div className="flex flex-wrap gap-1.5">
                        {currentDurationPresets.map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setDurationValue(opt.value)}
                            className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-all ${durationValue === opt.value
                              ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                              }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 px-4 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-700 hover:to-blue-600 shadow-md shadow-blue-500/25 focus:outline-none focus:ring-2 focus:ring-blue-500/30 transition-all flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {loading ? (
                  <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                ) : (
                  <>
                    Complete Student Registration
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>

              <div className="text-center text-xs text-slate-500 space-y-1">
                <div>
                  Already have a student account?{' '}
                  <Link href="/login" className="font-semibold text-blue-600 hover:text-blue-700">
                    Sign in here
                  </Link>
                </div>
                <div className="text-[11px] text-slate-400">
                  Admin, Mentor, College, and College Teacher accounts cannot be self-registered. Please contact the Administrator.
                </div>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

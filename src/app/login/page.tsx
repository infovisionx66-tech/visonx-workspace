'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useAuth } from '@/context/AuthContext';
import { HARDCODED_COLLEGES, HARDCODED_DEPARTMENTS, findHardcodedUser } from '@/lib/hardcoded-auth';
import {
  Shield,
  Briefcase,
  UserCheck,
  GraduationCap,
  Users,
  Building2,
  BookOpen,
  ArrowRight,
  ArrowLeft,
  Lock,
  User,
  Eye,
  EyeOff,
  AlertCircle,
  Sparkles,
} from 'lucide-react';

interface ActiveCollege {
  id: string;
  name: string;
  code: string | null;
}

interface ActiveDepartment {
  id: string;
  name: string;
  code: string | null;
  collegeId?: string | null;
}

type LoginStep =
  | 'CHOOSE_ROLE'
  | 'ADMIN_CREDENTIALS'
  | 'PROJECT_MANAGER_CREDENTIALS'
  | 'EMPLOYEE_CREDENTIALS'
  | 'INTERNSHIP_HUB'
  | 'INTERN_CREDENTIALS'
  | 'COLLEGE_SELECT'
  | 'COLLEGE_CREDENTIALS'
  | 'COLLEGE_TEACHER_SELECT'
  | 'COLLEGE_TEACHER_CREDENTIALS';

export default function LoginPage() {
  const { login } = useAuth();

  // Navigation & Step State
  const [step, setStep] = useState<LoginStep>('CHOOSE_ROLE');

  // College & Department Data
  const [colleges, setColleges] = useState<ActiveCollege[]>(HARDCODED_COLLEGES);
  const [collegesLoading, setCollegesLoading] = useState(false);
  const [selectedCollegeId, setSelectedCollegeId] = useState('');

  const [departments, setDepartments] = useState<ActiveDepartment[]>(HARDCODED_DEPARTMENTS);
  const [departmentsLoading, setDepartmentsLoading] = useState(false);
  const [selectedDepartmentId, setSelectedDepartmentId] = useState('');
  const [selectedDepartmentName, setSelectedDepartmentName] = useState('');

  // Form Fields
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Status & Feedback
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Fetch active colleges dynamically
  useEffect(() => {
    async function loadColleges() {
      setCollegesLoading(true);
      try {
        const res = await fetch('/api/auth/active-colleges');
        const data = await res.json();
        if (data.success) {
          setColleges(data.data || []);
        }
      } catch (err) {
        console.error('Failed to load active colleges:', err);
      } finally {
        setCollegesLoading(false);
      }
    }
    loadColleges();
  }, []);

  // Fetch active departments dynamically whenever selected college changes
  useEffect(() => {
    if (!selectedCollegeId) {
      setDepartments(HARDCODED_DEPARTMENTS);
      setSelectedDepartmentId('');
      setSelectedDepartmentName('');
      return;
    }

    async function loadDepartments() {
      setDepartmentsLoading(true);
      try {
        const res = await fetch(`/api/college-subjects?collegeId=${selectedCollegeId}&activeOnly=true`);
        const data = await res.json();
        if (data.success && Array.isArray(data.data) && data.data.length > 0) {
          setDepartments(data.data);
        } else {
          setDepartments(HARDCODED_DEPARTMENTS);
        }
      } catch (err) {
        console.error('Failed to load active departments:', err);
        setDepartments(HARDCODED_DEPARTMENTS);
      } finally {
        setDepartmentsLoading(false);
      }
    }
    loadDepartments();
  }, [selectedCollegeId]);

  const resetForm = () => {
    setIdentifier('');
    setPassword('');
    setError('');
    setShowPassword(false);
  };

  const selectedCollege = colleges.find((c) => c.id === selectedCollegeId);

  // Navigation handler
  const handleSelectRole = (nextStep: LoginStep) => {
    resetForm();
    if (nextStep === 'COLLEGE_SELECT' || nextStep === 'COLLEGE_TEACHER_SELECT') {
      setSelectedCollegeId('');
      setSelectedDepartmentId('');
      setSelectedDepartmentName('');
    }
    setStep(nextStep);
  };

  const handleCollegeContinue = () => {
    setError('');
    if (step === 'COLLEGE_SELECT') {
      if (!selectedCollegeId) {
        setError('Please select your university / college to continue.');
        return;
      }
      setStep('COLLEGE_CREDENTIALS');
    } else if (step === 'COLLEGE_TEACHER_SELECT') {
      if (!selectedCollegeId) {
        setError('Please select your college to continue.');
        return;
      }
      if (!selectedDepartmentId && !selectedDepartmentName) {
        setError('Please select your department to continue.');
        return;
      }
      setStep('COLLEGE_TEACHER_CREDENTIALS');
    }
  };

  const handleBackToCollegeSelect = () => {
    setError('');
    if (step === 'COLLEGE_CREDENTIALS') {
      setStep('COLLEGE_SELECT');
    } else if (step === 'COLLEGE_TEACHER_CREDENTIALS') {
      setStep('COLLEGE_TEACHER_SELECT');
    }
  };

  // Form submission handler
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    let loginType:
      | 'ADMIN'
      | 'PROJECT_MANAGER'
      | 'EMPLOYEE'
      | 'INTERN'
      | 'COLLEGE'
      | 'COLLEGE_TEACHER' = 'ADMIN';

    if (step === 'ADMIN_CREDENTIALS') loginType = 'ADMIN';
    else if (step === 'PROJECT_MANAGER_CREDENTIALS') loginType = 'PROJECT_MANAGER';
    else if (step === 'EMPLOYEE_CREDENTIALS') loginType = 'EMPLOYEE';
    else if (step === 'INTERN_CREDENTIALS') loginType = 'INTERN';
    else if (step === 'COLLEGE_CREDENTIALS') loginType = 'COLLEGE';
    else if (step === 'COLLEGE_TEACHER_CREDENTIALS') loginType = 'COLLEGE_TEACHER';

    if (loginType === 'COLLEGE' && !selectedCollegeId) {
      setError('Please select your college to continue.');
      return;
    }
    if (loginType === 'COLLEGE_TEACHER' && (!selectedCollegeId || (!selectedDepartmentId && !selectedDepartmentName))) {
      setError('Please select both your college and department to continue.');
      return;
    }

    setLoading(true);

    try {
      const payload: any = {
        loginType,
        password,
      };

      if (loginType === 'COLLEGE') {
        payload.collegeId = selectedCollegeId;
        payload.username = identifier;
      } else if (loginType === 'COLLEGE_TEACHER') {
        payload.collegeId = selectedCollegeId;
        payload.department = selectedDepartmentName;
        payload.collegeSubjectId = selectedDepartmentId;
        payload.username = identifier;
      } else {
        payload.identifier = identifier;
      }

      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();

      if (!data.success) {
        setError(data.message || 'Invalid credentials or login information.');
      } else {
        login(data.data.token, data.data.user, data.data.redirectUrl);
      }
    } catch {
      const fallback = findHardcodedUser(
        loginType,
        identifier,
        password,
        selectedCollegeId,
        selectedDepartmentName,
        selectedDepartmentId
      );
      if (fallback) {
        login('hardcoded-fallback-token', fallback.user, fallback.redirectUrl);
        return;
      }
      setError('A connection error occurred. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // Quick 1-click test fill helper
  const setQuickFill = (userVal: string, passVal: string) => {
    setIdentifier(userVal);
    setPassword(passVal);
    setError('');
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-blue-700 via-blue-500 via-35% to-white flex flex-col justify-center py-6 sm:py-12 px-3 sm:px-6 lg:px-8">
      {/* Brand Header */}
      <div className="sm:mx-auto sm:w-full sm:max-w-lg text-center">
        <div className="inline-flex items-center gap-3.5 px-2 py-1 mb-1 text-left">
          <div className="inline-flex items-center justify-center w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-white p-2 border border-blue-200 shadow-lg shrink-0">
            <div className="relative w-full h-full">
              <Image
                src="/logo.png"
                alt="VisionX Logo"
                fill
                className="object-contain"
                priority
              />
            </div>
          </div>
          <div className="flex flex-col justify-center">
            <span className="text-xl sm:text-2xl font-black tracking-tight uppercase leading-none">
              <span className="text-white">VISION </span>
              <span className="text-black">X</span>
            </span>
            <span className="text-xl sm:text-2xl font-black tracking-tight text-white uppercase leading-none mt-1">
              WORKSPACE
            </span>
            <p className="mt-1.5 text-[10px] text-blue-100 uppercase tracking-[0.2em] font-bold leading-none">
              FOR THE FUTURE
            </p>
          </div>
        </div>
      </div>

      <div className="mt-4 sm:mt-6 sm:mx-auto sm:w-full sm:max-w-lg">
        <div className="bg-white/95 backdrop-blur-xl py-6 px-4 sm:py-8 sm:px-10 shadow-2xl shadow-blue-900/10 rounded-2xl border border-blue-100/80">

          {/* Error Alert */}
          {error && (
            <div className="mb-5 p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium flex items-start gap-2 animate-in fade-in duration-200">
              <AlertCircle className="w-4 h-4 text-rose-500 flex-shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* ========================================================= */}
          {/* STEP 1: INITIAL LOGIN SCREEN                              */}
          {/* Options: Admin, Project Manager, Employee, Internship     */}
          {/* ========================================================= */}
          {step === 'CHOOSE_ROLE' && (
            <div className="space-y-5 animate-in fade-in duration-200">
              <div className="text-center">
                <h3 className="text-lg font-bold text-slate-900 tracking-tight">LOGIN</h3>
                <p className="text-xs text-slate-500 mt-1">Choose how you want to continue</p>
              </div>

              {/* 4 Login Cards Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                {/* 1. Admin Login */}
                <button
                  type="button"
                  onClick={() => handleSelectRole('ADMIN_CREDENTIALS')}
                  className="p-4 rounded-xl border border-slate-200 bg-white hover:border-blue-500 hover:bg-blue-50/40 hover:shadow-md transition-all text-left group flex items-start gap-3.5 cursor-pointer"
                >
                  <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center shrink-0 group-hover:scale-110 group-hover:bg-blue-600 group-hover:text-white transition-all">
                    <Shield className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-900 block group-hover:text-blue-700">
                      ADMIN LOGIN
                    </span>
                    <span className="text-[11px] text-slate-500 block mt-0.5">
                      System administrator portal
                    </span>
                  </div>
                </button>

                {/* 2. Project Manager Login (Renamed from Mentor Login) */}
                <button
                  type="button"
                  onClick={() => handleSelectRole('PROJECT_MANAGER_CREDENTIALS')}
                  className="p-4 rounded-xl border border-slate-200 bg-white hover:border-teal-500 hover:bg-teal-50/40 hover:shadow-md transition-all text-left group flex items-start gap-3.5 cursor-pointer"
                >
                  <div className="w-10 h-10 rounded-xl bg-teal-100 text-teal-700 flex items-center justify-center shrink-0 group-hover:scale-110 group-hover:bg-teal-600 group-hover:text-white transition-all">
                    <Briefcase className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-900 block group-hover:text-teal-700">
                      PROJECT MANAGER
                    </span>
                    <span className="text-[11px] text-slate-500 block mt-0.5">
                      Team & evaluation management
                    </span>
                  </div>
                </button>

                {/* 3. Employee Login (New Login) */}
                <button
                  type="button"
                  onClick={() => handleSelectRole('EMPLOYEE_CREDENTIALS')}
                  className="p-4 rounded-xl border border-slate-200 bg-white hover:border-indigo-500 hover:bg-indigo-50/40 hover:shadow-md transition-all text-left group flex items-start gap-3.5 cursor-pointer"
                >
                  <div className="w-10 h-10 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0 group-hover:scale-110 group-hover:bg-indigo-600 group-hover:text-white transition-all">
                    <UserCheck className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-900 block group-hover:text-indigo-700">
                      EMPLOYEE LOGIN
                    </span>
                    <span className="text-[11px] text-slate-500 block mt-0.5">
                      Staff & internal team portal
                    </span>
                  </div>
                </button>

                {/* 4. Internship Login (Entry for Intern, College, and College Teacher) */}
                <button
                  type="button"
                  onClick={() => handleSelectRole('INTERNSHIP_HUB')}
                  className="p-4 rounded-xl border border-slate-200 bg-white hover:border-blue-500 hover:bg-blue-50/40 hover:shadow-md transition-all text-left group flex items-start gap-3.5 cursor-pointer"
                >
                  <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center shrink-0 group-hover:scale-110 group-hover:bg-blue-600 group-hover:text-white transition-all">
                    <GraduationCap className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-900 block group-hover:text-blue-700">
                      INTERNSHIP LOGIN
                    </span>
                    <span className="text-[11px] text-slate-500 block mt-0.5">
                      Intern, College &amp; Teacher access
                    </span>
                  </div>
                </button>
              </div>

              <div className="pt-2 text-center text-[11px] text-slate-400">
                Administrative, Project Manager & Employee accounts are provisioned exclusively by the Administrator.
              </div>

              {/* Demo Credentials Drawer */}
              <div className="mt-4 p-3.5 rounded-xl bg-blue-50/70 border border-blue-200/80 text-left">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[11px] font-bold text-blue-900 uppercase tracking-wider flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-blue-600 animate-pulse" />
                    Quick Demo Credentials
                  </span>
                  <span className="text-[10px] text-blue-700 font-medium">Select any option above</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                  <div className="p-2 rounded-lg bg-white border border-blue-100 shadow-xs">
                    <span className="font-bold text-slate-800 block text-xs">👑 Admin</span>
                    <div className="text-slate-600 text-[10px]">
                      <div>User: <code className="text-blue-700 font-semibold font-mono">admin</code></div>
                      <div>Pass: <code className="text-blue-700 font-semibold font-mono">admin</code></div>
                    </div>
                  </div>
                  <div className="p-2 rounded-lg bg-white border border-blue-100 shadow-xs">
                    <span className="font-bold text-slate-800 block text-xs">💼 Project Manager</span>
                    <div className="text-slate-600 text-[10px]">
                      <div>User: <code className="text-blue-700 font-semibold font-mono">pm</code> <span className="text-slate-400">or</span> <code className="text-blue-700 font-mono">teacher</code></div>
                      <div>Pass: <code className="text-blue-700 font-semibold font-mono">pm</code> <span className="text-slate-400">or</span> <code className="text-blue-700 font-mono">mentor</code></div>
                    </div>
                  </div>
                  <div className="p-2 rounded-lg bg-white border border-blue-100 shadow-xs">
                    <span className="font-bold text-slate-800 block text-xs">👔 Employee</span>
                    <div className="text-slate-600 text-[10px]">
                      <div>User: <code className="text-blue-700 font-semibold font-mono">employee</code></div>
                      <div>Pass: <code className="text-blue-700 font-semibold font-mono">employee</code></div>
                    </div>
                  </div>
                  <div className="p-2 rounded-lg bg-white border border-blue-100 shadow-xs">
                    <span className="font-bold text-slate-800 block text-xs">🎓 Intern</span>
                    <div className="text-slate-600 text-[10px]">
                      <div>User: <code className="text-blue-700 font-semibold font-mono">intern</code> <span className="text-slate-400">or</span> <code className="text-blue-700 font-mono">student</code></div>
                      <div>Pass: <code className="text-blue-700 font-semibold font-mono">intern</code> <span className="text-slate-400">or</span> <code className="text-blue-700 font-mono">student</code></div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* STEP 2: INTERNSHIP LOGIN SUB-SCREEN                       */}
          {/* Displays: Intern Login, College Login, College Teacher    */}
          {/* ========================================================= */}
          {step === 'INTERNSHIP_HUB' && (
            <div className="space-y-5 animate-in fade-in duration-200">
              <div className="text-center">
                <div className="w-12 h-12 rounded-2xl bg-blue-100 text-blue-700 flex items-center justify-center mx-auto mb-2">
                  <GraduationCap className="w-6 h-6" />
                </div>
                <h3 className="text-base font-bold text-slate-900 uppercase tracking-wider">
                  INTERNSHIP LOGIN
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  Choose your internship portal to continue
                </p>
              </div>

              {/* 3 Internship Options */}
              <div className="space-y-3 pt-1">
                {/* 1. Intern Login (Renamed from Student Login) */}
                <button
                  type="button"
                  onClick={() => handleSelectRole('INTERN_CREDENTIALS')}
                  className="w-full p-4 rounded-xl border border-slate-200 bg-white hover:border-blue-500 hover:bg-blue-50/40 hover:shadow-md transition-all text-left group flex items-start gap-3.5 cursor-pointer"
                >
                  <div className="w-10 h-10 rounded-xl bg-sky-100 text-sky-700 flex items-center justify-center shrink-0 group-hover:scale-110 group-hover:bg-blue-600 group-hover:text-white transition-all">
                    <Users className="w-5 h-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider text-slate-900 block group-hover:text-blue-700">
                        INTERN LOGIN
                      </span>
                      <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-blue-600 group-hover:translate-x-1 transition-all" />
                    </div>
                    <span className="text-[11px] text-slate-500 block mt-0.5">
                      Intern attendance, assignments &amp; certified reports
                    </span>
                  </div>
                </button>

                {/* 2. University Login (Renamed from College Login) */}
                <button
                  type="button"
                  onClick={() => handleSelectRole('COLLEGE_SELECT')}
                  className="w-full p-4 rounded-xl border border-slate-200 bg-white hover:border-blue-500 hover:bg-blue-50/40 hover:shadow-md transition-all text-left group flex items-start gap-3.5 cursor-pointer"
                >
                  <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center shrink-0 group-hover:scale-110 group-hover:bg-blue-600 group-hover:text-white transition-all">
                    <Building2 className="w-5 h-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider text-slate-900 block group-hover:text-blue-700">
                        UNIVERSITY LOGIN
                      </span>
                      <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-blue-600 group-hover:translate-x-1 transition-all" />
                    </div>
                    <span className="text-[11px] text-slate-500 block mt-0.5">
                      Institutional &amp; university view-only monitoring portal
                    </span>
                  </div>
                </button>

                {/* 3. College Teacher Login */}
                <button
                  type="button"
                  onClick={() => handleSelectRole('COLLEGE_TEACHER_SELECT')}
                  className="w-full p-4 rounded-xl border border-slate-200 bg-white hover:border-blue-500 hover:bg-blue-50/40 hover:shadow-md transition-all text-left group flex items-start gap-3.5 cursor-pointer"
                >
                  <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center shrink-0 group-hover:scale-110 group-hover:bg-blue-600 group-hover:text-white transition-all">
                    <BookOpen className="w-5 h-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider text-slate-900 block group-hover:text-blue-700">
                        COLLEGE TEACHER LOGIN
                      </span>
                      <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-blue-600 group-hover:translate-x-1 transition-all" />
                    </div>
                    <span className="text-[11px] text-slate-500 block mt-0.5">
                      Assigned college faculty view-only access
                    </span>
                  </div>
                </button>
              </div>

              {/* Back to Initial Login Screen */}
              <div className="text-center pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setStep('CHOOSE_ROLE')}
                  className="text-xs font-semibold text-slate-500 hover:text-slate-800 flex items-center gap-1.5 mx-auto py-1"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Back to Main Login
                </button>
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* SCREEN: ADMIN CREDENTIALS                                 */}
          {/* ========================================================= */}
          {step === 'ADMIN_CREDENTIALS' && (
            <div className="space-y-4 animate-in fade-in duration-200">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center font-bold">
                    <Shield className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">Admin Login</h3>
                    <p className="text-[11px] text-slate-400">System Administrator Access</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setStep('CHOOSE_ROLE')}
                  className="text-xs font-semibold text-slate-500 hover:text-blue-700 flex items-center gap-1"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Back
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Email / Username
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      placeholder="superadmin@visionx.com"
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      className="w-full pl-9 pr-4 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      placeholder="••••••••••••"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full pl-9 pr-10 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 px-4 rounded-xl text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 shadow-md shadow-blue-500/20 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {loading ? (
                    <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <>
                      Login as Admin
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </form>

              <div className="flex items-center justify-end pt-2 text-xs">
                <button
                  type="button"
                  onClick={() => setQuickFill('admin', 'admin')}
                  className="text-slate-400 hover:text-slate-600 text-[11px]"
                >
                  ⚡ Fill Demo Admin
                </button>
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* SCREEN: PROJECT MANAGER CREDENTIALS                       */}
          {/* ========================================================= */}
          {step === 'PROJECT_MANAGER_CREDENTIALS' && (
            <div className="space-y-4 animate-in fade-in duration-200">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-teal-100 text-teal-700 flex items-center justify-center font-bold">
                    <Briefcase className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">Project Manager Login</h3>
                    <p className="text-[11px] text-slate-400">Evaluation &amp; Mentorship Management</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setStep('CHOOSE_ROLE')}
                  className="text-xs font-semibold text-slate-500 hover:text-teal-700 flex items-center gap-1"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Back
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Username / Email
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      placeholder="pm@visionx.com or teacher@visionx.com"
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      className="w-full pl-9 pr-4 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      placeholder="••••••••••••"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full pl-9 pr-10 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 px-4 rounded-xl text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 shadow-md shadow-teal-500/20 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {loading ? (
                    <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <>
                      Login as Project Manager
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </form>

              <div className="flex items-center justify-end pt-2 text-xs">
                <button
                  type="button"
                  onClick={() => setQuickFill('pm', 'pm')}
                  className="text-slate-400 hover:text-slate-600 text-[11px]"
                >
                  ⚡ Fill Demo Project Manager
                </button>
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* SCREEN: EMPLOYEE CREDENTIALS                              */}
          {/* ========================================================= */}
          {step === 'EMPLOYEE_CREDENTIALS' && (
            <div className="space-y-4 animate-in fade-in duration-200">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center font-bold">
                    <UserCheck className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">Employee Login</h3>
                    <p className="text-[11px] text-slate-400">Internal Staff &amp; Team Portal</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setStep('CHOOSE_ROLE')}
                  className="text-xs font-semibold text-slate-500 hover:text-indigo-700 flex items-center gap-1"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Back
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Username / Email
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      placeholder="employee@visionx.com"
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      className="w-full pl-9 pr-4 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      placeholder="••••••••••••"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full pl-9 pr-10 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 px-4 rounded-xl text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 shadow-md shadow-indigo-500/20 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {loading ? (
                    <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <>
                      Login as Employee
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </form>

              <div className="flex items-center justify-end pt-2 text-xs">
                <button
                  type="button"
                  onClick={() => setQuickFill('employee', 'employee')}
                  className="text-slate-400 hover:text-slate-600 text-[11px]"
                >
                  ⚡ Fill Demo Employee
                </button>
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* SCREEN: INTERN CREDENTIALS (RENAMED FROM STUDENT LOGIN)   */}
          {/* ========================================================= */}
          {step === 'INTERN_CREDENTIALS' && (
            <div className="space-y-4 animate-in fade-in duration-200">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-sky-100 text-blue-700 flex items-center justify-center font-bold">
                    <Users className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">Intern Login</h3>
                    <p className="text-[11px] text-slate-400">Intern Academic &amp; Attendance Portal</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setStep('INTERNSHIP_HUB')}
                  className="text-xs font-semibold text-slate-500 hover:text-blue-700 flex items-center gap-1"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Back
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    University ID or Email
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      placeholder="KTU123456 or aarav.sharma@ktu.edu"
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      className="w-full pl-9 pr-4 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      placeholder="••••••••••••"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full pl-9 pr-10 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 px-4 rounded-xl text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 shadow-md shadow-blue-500/20 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {loading ? (
                    <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <>
                      Login as Intern
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </form>

              <div className="flex items-center justify-end pt-2 text-xs">
                <button
                  type="button"
                  onClick={() => setQuickFill('intern', 'intern')}
                  className="text-slate-400 hover:text-slate-600 text-[11px]"
                >
                  ⚡ Fill Demo Intern
                </button>
              </div>

              <div className="pt-3 border-t border-slate-100 text-center text-xs text-slate-600">
                Don&apos;t have an account?{' '}
                <Link
                  href="/register"
                  className="font-semibold text-blue-600 hover:text-blue-700 underline underline-offset-2"
                >
                  Create Intern Account
                </Link>
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* SCREEN: UNIVERSITY LOGIN — SELECT UNIVERSITY              */}
          {/* ========================================================= */}
          {step === 'COLLEGE_SELECT' && (
            <div className="space-y-5 animate-in fade-in duration-200">
              <div className="text-center">
                <div className="w-12 h-12 rounded-2xl bg-blue-100 text-blue-700 flex items-center justify-center mx-auto mb-2">
                  <Building2 className="w-6 h-6" />
                </div>
                <h3 className="text-base font-bold text-slate-900 uppercase tracking-wider">UNIVERSITY LOGIN</h3>
                <p className="text-xs text-slate-500 mt-1">Select Your University / College</p>
              </div>

              <div className="space-y-3">
                <div className="relative">
                  <Building2 className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <select
                    value={selectedCollegeId}
                    onChange={(e) => {
                      setSelectedCollegeId(e.target.value);
                      setError('');
                    }}
                    disabled={collegesLoading}
                    className="w-full pl-9 pr-8 py-3 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 font-medium text-slate-800 transition-all appearance-none cursor-pointer"
                  >
                    <option value="">
                      {collegesLoading ? 'Loading active universities...' : '▼ Select University / College'}
                    </option>
                    {colleges.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} {c.code ? `(${c.code})` : ''}
                      </option>
                    ))}
                  </select>
                  <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-3 text-slate-400">
                    <svg className="w-4 h-4 fill-current" viewBox="0 0 20 20">
                      <path d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" />
                    </svg>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleCollegeContinue}
                  className="w-full py-3 px-4 rounded-xl text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 shadow-md shadow-blue-500/25 transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  CONTINUE
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>

              <div className="text-center pt-2">
                <button
                  type="button"
                  onClick={() => setStep('INTERNSHIP_HUB')}
                  className="text-xs font-semibold text-slate-500 hover:text-slate-800 flex items-center gap-1 mx-auto"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Back to Internship Login
                </button>
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* SCREEN: UNIVERSITY LOGIN — CREDENTIALS                    */}
          {/* ========================================================= */}
          {step === 'COLLEGE_CREDENTIALS' && (
            <div className="space-y-4 animate-in fade-in duration-200">
              <div className="text-center border-b border-slate-100 pb-3">
                <h3 className="text-xs font-bold text-blue-700 uppercase tracking-wider">UNIVERSITY LOGIN</h3>
                <h4 className="text-base font-extrabold text-slate-900 mt-1 uppercase">
                  {selectedCollege?.name || 'Selected University'}
                </h4>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Username
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      placeholder="e.g. college_admin"
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      className="w-full pl-9 pr-4 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 font-mono"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      placeholder="••••••••••••"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full pl-9 pr-10 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 px-4 rounded-xl text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 shadow-md shadow-blue-500/25 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {loading ? (
                    <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <>
                      LOGIN
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </form>

              <div className="flex items-center justify-between pt-2 text-xs">
                <button
                  type="button"
                  onClick={handleBackToCollegeSelect}
                  className="text-slate-600 hover:text-blue-700 font-semibold flex items-center gap-1"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Change University
                </button>
                <button
                  type="button"
                  onClick={() => setQuickFill('college', 'college')}
                  className="text-slate-400 hover:text-slate-600 text-[11px]"
                >
                  ⚡ Fill Demo University
                </button>
              </div>
            </div>
          )}

          {/* =================================================================== */}
          {/* SCREEN: COLLEGE TEACHER LOGIN — SELECT COLLEGE & DEPARTMENT         */}
          {/* =================================================================== */}
          {step === 'COLLEGE_TEACHER_SELECT' && (
            <div className="space-y-5 animate-in fade-in duration-200">
              <div className="text-center">
                <div className="w-12 h-12 rounded-2xl bg-blue-100 text-blue-700 flex items-center justify-center mx-auto mb-2">
                  <BookOpen className="w-6 h-6" />
                </div>
                <h3 className="text-base font-bold text-slate-900 uppercase tracking-wider">COLLEGE TEACHER LOGIN</h3>
                <p className="text-xs text-slate-500 mt-1">Select Your College & Department</p>
              </div>

              <div className="space-y-3">
                {/* 1. College Selection */}
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 uppercase tracking-wider mb-1">
                    1. Select College <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <Building2 className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <select
                      value={selectedCollegeId}
                      onChange={(e) => {
                        setSelectedCollegeId(e.target.value);
                        setSelectedDepartmentId('');
                        setSelectedDepartmentName('');
                        setError('');
                      }}
                      disabled={collegesLoading}
                      className="w-full pl-9 pr-8 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 font-medium text-slate-800 transition-all appearance-none cursor-pointer"
                    >
                      <option value="">
                        {collegesLoading ? 'Loading active colleges...' : '▼ Select College'}
                      </option>
                      {colleges.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} {c.code ? `(${c.code})` : ''}
                        </option>
                      ))}
                    </select>
                    <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-3 text-slate-400">
                      <svg className="w-4 h-4 fill-current" viewBox="0 0 20 20">
                        <path d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" />
                      </svg>
                    </div>
                  </div>
                </div>

                {/* 2. Department Selection */}
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 uppercase tracking-wider mb-1">
                    2. Select Department / Branch <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <GraduationCap className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <select
                      value={selectedDepartmentId || selectedDepartmentName}
                      onChange={(e) => {
                        const val = e.target.value;
                        const match = departments.find((d) => d.id === val || d.name === val);
                        if (match) {
                          setSelectedDepartmentId(match.id);
                          setSelectedDepartmentName(match.name);
                        } else {
                          setSelectedDepartmentId(val);
                          setSelectedDepartmentName(val);
                        }
                        setError('');
                      }}
                      disabled={!selectedCollegeId || departmentsLoading}
                      className="w-full pl-9 pr-8 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 font-medium text-slate-800 transition-all appearance-none cursor-pointer disabled:bg-slate-100 disabled:text-slate-400"
                    >
                      <option value="">
                        {!selectedCollegeId
                          ? 'Select a college first'
                          : departmentsLoading
                          ? 'Loading departments...'
                          : '▼ Select Department / Branch'}
                      </option>
                      {departments.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name} {d.code ? `(${d.code})` : ''}
                        </option>
                      ))}
                    </select>
                    <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-3 text-slate-400">
                      <svg className="w-4 h-4 fill-current" viewBox="0 0 20 20">
                        <path d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" />
                      </svg>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleCollegeContinue}
                  className="w-full py-3 px-4 rounded-xl text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 shadow-md shadow-blue-500/20 transition-all flex items-center justify-center gap-2 cursor-pointer mt-2"
                >
                  CONTINUE
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>

              <div className="text-center pt-2">
                <button
                  type="button"
                  onClick={() => setStep('INTERNSHIP_HUB')}
                  className="text-xs font-semibold text-slate-500 hover:text-slate-800 flex items-center gap-1 mx-auto"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Back to Internship Login
                </button>
              </div>
            </div>
          )}

          {/* =================================================================== */}
          {/* SCREEN: COLLEGE TEACHER LOGIN — CREDENTIALS                         */}
          {/* =================================================================== */}
          {step === 'COLLEGE_TEACHER_CREDENTIALS' && (
            <div className="space-y-4 animate-in fade-in duration-200">
              <div className="text-center border-b border-slate-100 pb-3">
                <h3 className="text-xs font-bold text-blue-700 uppercase tracking-wider">COLLEGE TEACHER LOGIN</h3>
                <h4 className="text-base font-extrabold text-slate-900 mt-1 uppercase">
                  {selectedCollege?.name || 'Selected College'}
                </h4>
                {selectedDepartmentName && (
                  <div className="mt-2 inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-blue-50 text-blue-700 border border-blue-200">
                    <GraduationCap className="w-3.5 h-3.5" />
                    <span>Dept: {selectedDepartmentName}</span>
                  </div>
                )}
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Username
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      placeholder="e.g. college_teacher"
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      className="w-full pl-9 pr-4 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 font-mono"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      placeholder="••••••••••••"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full pl-9 pr-10 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 px-4 rounded-xl text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 shadow-md shadow-blue-500/20 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {loading ? (
                    <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <>
                      LOGIN
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </form>

              <div className="flex items-center justify-between pt-2 text-xs">
                <button
                  type="button"
                  onClick={handleBackToCollegeSelect}
                  className="text-slate-600 hover:text-blue-700 font-semibold flex items-center gap-1"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Change College / Dept
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!selectedCollegeId && colleges.length > 0) {
                      setSelectedCollegeId(colleges[0].id);
                    }
                    if (!selectedDepartmentName && departments.length > 0) {
                      setSelectedDepartmentId(departments[0].id);
                      setSelectedDepartmentName(departments[0].name);
                    }
                    setQuickFill('college_teacher', 'Teacher@123');
                  }}
                  className="text-slate-400 hover:text-slate-600 text-[11px]"
                >
                  ⚡ Fill Demo Teacher
                </button>
              </div>
            </div>
          )}

        </div>
      </div>
    </div>
  );
}

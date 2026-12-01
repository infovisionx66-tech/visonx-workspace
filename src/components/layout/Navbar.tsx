'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import {
  Menu,
  LogOut,
  KeyRound,
  Check,
  ShieldCheck,
  Eye,
  Search,
  Calendar,
  ChevronDown,
  User,
  FileText,
  Award,
  CalendarCheck,
  FileCheck2,
  Users,
  GraduationCap,
  Building2,
  BookOpen,
  Clock,
  BarChart3,
  ShieldAlert,
  Settings,
  LayoutDashboard,
  ExternalLink,
  Sparkles,
} from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { format } from 'date-fns';

interface NavbarProps {
  onMobileMenuToggle: () => void;
}

export function Navbar({ onMobileMenuToggle }: NavbarProps) {
  const { user, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  // Profile Dropdown state
  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Search input state
  const [searchQuery, setSearchQuery] = useState('');

  // Password Modal State
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [passwordSuccess, setPasswordSuccess] = useState('');
  const [loading, setLoading] = useState(false);

  // Close profile dropdown on clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setProfileDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Close dropdown on route change
  useEffect(() => {
    setProfileDropdownOpen(false);
  }, [pathname]);

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError('');
    setPasswordSuccess('');

    if (newPassword !== confirmPassword) {
      setPasswordError('New passwords do not match');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/auth/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json();

      if (!data.success) {
        setPasswordError(data.message || 'Failed to change password');
      } else {
        setPasswordSuccess('Password changed successfully!');
        setTimeout(() => {
          setPasswordModalOpen(false);
          setCurrentPassword('');
          setNewPassword('');
          setConfirmPassword('');
          setPasswordSuccess('');
        }, 1500);
      }
    } catch {
      setPasswordError('An error occurred. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    const q = encodeURIComponent(searchQuery.trim());
    if (user?.role === 'STUDENT') {
      router.push(`/assignments?search=${q}`);
    } else {
      router.push(`/students?search=${q}`);
    }
  };

  if (!user) return null;

  const isViewOnly = user.role === 'COLLEGE' || user.role === 'COLLEGE_TEACHER';

  // Determine current page metadata based on URL path
  const getRouteMeta = () => {
    if (pathname.startsWith('/students')) {
      return { title: 'Students Directory', subtitle: 'Manage candidate records & profiles', icon: Users };
    }
    if (pathname.startsWith('/teachers')) {
      return { title: 'Faculty & Mentors', subtitle: 'Cohort supervisors & teacher directory', icon: GraduationCap };
    }
    if (pathname.startsWith('/colleges')) {
      return { title: 'Affiliated Colleges', subtitle: 'Institution partners & department nodes', icon: Building2 };
    }
    if (pathname.startsWith('/subjects')) {
      return { title: 'Internship Subjects', subtitle: 'Curriculum tracks & specialization domains', icon: BookOpen };
    }
    if (pathname.startsWith('/duration-options')) {
      return { title: 'Duration Options', subtitle: 'Course hours & duration units configuration', icon: Clock };
    }
    if (pathname.startsWith('/assignments')) {
      return { title: 'Assignments & Projects', subtitle: 'Curriculum task briefs & submissions', icon: FileCheck2 };
    }
    if (pathname.startsWith('/submissions')) {
      return { title: 'Submission Reviews', subtitle: 'Student work evaluations & PDF grading', icon: FileText };
    }
    if (pathname.startsWith('/attendance')) {
      return { title: 'Attendance Register', subtitle: 'Time tracking logs, compliance & sanctions', icon: CalendarCheck };
    }
    if (pathname.startsWith('/evaluations')) {
      return { title: 'Evaluations & Scorecards', subtitle: 'Performance rubrics & certified reports', icon: Award };
    }
    if (pathname.startsWith('/reports')) {
      return { title: 'Official Reports Center', subtitle: 'Audited transcripts, attendance logs & scorecards', icon: BarChart3 };
    }
    if (pathname.startsWith('/audit-logs')) {
      return { title: 'Security & Audit Logs', subtitle: 'Immutable platform activity history', icon: ShieldAlert };
    }
    if (pathname.startsWith('/settings')) {
      return { title: 'Platform Settings', subtitle: 'System preferences & administrative parameters', icon: Settings };
    }
    return { title: 'Operations Dashboard', subtitle: 'Real-time cohort progress & approvals control', icon: LayoutDashboard };
  };

  const routeMeta = getRouteMeta();
  const PageIcon = routeMeta.icon;

  // Get user avatar initials
  const getInitials = (name?: string) => {
    if (!name) return 'U';
    const cleaned = name
      .replace(/\([^)]*\)/g, ' ')
      .replace(/^(Dr|Mr|Mrs|Ms|Prof)\.?\s+/i, '')
      .trim();
    const parts = cleaned
      .split(/\s+/)
      .map((p) => p.replace(/[^a-zA-Z0-9]/g, ''))
      .filter(Boolean);
    if (parts.length === 0) return 'U';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  };

  return (
    <>
      <header className="sticky top-0 z-30 flex h-16 w-full items-center justify-between border-b border-slate-200 bg-white/95 backdrop-blur-md px-3 sm:px-6 lg:px-8 shadow-xs">
        {/* Left Section: Mobile Menu + Breadcrumb & Current Page Info */}
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <button
            onClick={onMobileMenuToggle}
            className="p-2 -ml-1 rounded-xl text-slate-500 hover:bg-slate-100 lg:hidden transition-colors cursor-pointer shrink-0 touch-manipulation"
            title="Toggle Navigation Menu"
            aria-label="Toggle navigation menu"
          >
            <Menu className="w-5 h-5" />
          </button>

          {/* Desktop Breadcrumb & Current Route Title */}
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0 border border-blue-100 shadow-2xs">
              <PageIcon className="w-4 h-4" />
            </div>

            <div className="min-w-0 flex flex-col justify-center">
              <div className="flex items-center gap-2">
                <span className="hidden xl:inline text-[11px] font-semibold text-slate-400">
                  Workspace <span className="text-slate-300 mx-1">/</span>
                </span>
                <h1 className="text-xs sm:text-sm font-bold text-slate-900 tracking-tight truncate max-w-[150px] xs:max-w-[200px] sm:max-w-none">
                  {routeMeta.title}
                </h1>
                {isViewOnly && (
                  <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                    <Eye className="w-2.5 h-2.5 text-amber-600" />
                    VIEW-ONLY
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-400 truncate mt-0.5 hidden sm:block">
                {routeMeta.subtitle}
              </p>
            </div>
          </div>
        </div>

        {/* Center Section: Desktop Quick Search & Date Indicator */}
        <div className="hidden md:flex items-center gap-3">
          <form
            onSubmit={handleSearchSubmit}
            className="flex items-center w-56 lg:w-72 xl:w-80 bg-slate-50/90 hover:bg-slate-100/80 focus-within:bg-white border border-slate-200 rounded-xl px-2.5 py-1.5 focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500/20 transition-colors"
          >
            <Search className="w-3.5 h-3.5 text-slate-400 shrink-0 mr-2 pointer-events-none" />
            <input
              type="text"
              placeholder={user.role === 'STUDENT' ? 'Search assignments...' : 'Search students, reports...'}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-transparent text-xs text-slate-800 focus:outline-none placeholder:text-slate-400 font-medium"
            />
            <kbd className="hidden lg:inline-flex items-center px-1.5 py-0.5 text-[9px] font-mono text-slate-400 bg-white border border-slate-200 rounded shadow-2xs shrink-0 pointer-events-none ml-1">
              ↵
            </kbd>
          </form>

          {/* Current Date Chip */}
          <div className="hidden xl:flex items-center gap-1.5 text-xs text-slate-500 bg-slate-50/90 px-2.5 py-1.5 rounded-xl border border-slate-200/80 font-medium shrink-0">
            <Calendar className="w-3.5 h-3.5 text-blue-600" />
            <span>{format(new Date(), 'dd MMM yyyy')}</span>
          </div>
        </div>

        {/* Right Section: Quick Links & Elevated Profile Card Dropdown */}
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Quick Reports Link */}
          <Link
            href="/reports"
            className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:text-blue-700 hover:bg-blue-50 rounded-xl border border-slate-200/80 transition-colors"
            title="Official Reports Center"
          >
            <BarChart3 className="w-3.5 h-3.5 text-slate-500" />
            <span className="hidden lg:inline">Reports</span>
          </Link>

          {/* User Profile Trigger & Menu */}
          <div className="relative" ref={dropdownRef}>
            <button
              onClick={() => setProfileDropdownOpen((prev) => !prev)}
              className="flex items-center gap-1.5 sm:gap-2.5 p-1 pr-2 sm:px-2.5 sm:py-1.5 rounded-full sm:rounded-xl bg-slate-50/90 sm:bg-transparent hover:bg-slate-100 transition-colors border border-slate-200/80 sm:border-transparent hover:border-slate-200 cursor-pointer touch-manipulation"
              title="User Account Menu"
              aria-label="User Account Menu"
              aria-expanded={profileDropdownOpen}
            >
              {/* User Avatar Circle with Initials */}
              <div className="w-8 h-8 rounded-full sm:rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white flex items-center justify-center font-bold text-xs leading-none tracking-tight shadow-xs ring-2 ring-white select-none shrink-0">
                {getInitials(user.name)}
              </div>

              {/* Name and Role Title on Desktop */}
              <div className="hidden sm:block text-left">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-bold text-slate-800 leading-none max-w-[120px] truncate block">
                    {user.name}
                  </span>
                  <StatusBadge status={user.role} size="sm" />
                </div>
                <p className="text-[10px] text-slate-400 font-mono mt-0.5 leading-none truncate max-w-[150px]">
                  {user.universityId ? user.universityId : user.email}
                </p>
              </div>

              <ChevronDown
                className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-200 shrink-0 ${
                  profileDropdownOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {/* Elevated Dropdown Popover */}
            {profileDropdownOpen && (
              <div className="absolute right-0 mt-2 w-72 max-w-[calc(100vw-1.5rem)] bg-white rounded-2xl shadow-xl border border-slate-200/90 py-2 z-50 animate-in fade-in slide-in-from-top-2 duration-150">
                {/* User Card Header */}
                <div className="px-4 py-3 border-b border-slate-100 bg-slate-50/50">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white flex items-center justify-center font-bold text-sm shadow-sm shrink-0">
                      {getInitials(user.name)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-slate-900 truncate">{user.name}</p>
                      <p className="text-xs text-slate-500 truncate">{user.email}</p>
                    </div>
                  </div>

                  <div className="mt-2.5 pt-2 border-t border-slate-200/60 flex items-center justify-between text-[11px] text-slate-500 font-medium">
                    <span>Account Role:</span>
                    <StatusBadge status={user.role} size="sm" />
                  </div>

                  {user.collegeName && (
                    <div className="mt-1 text-[11px] text-slate-500 flex items-center justify-between">
                      <span>College:</span>
                      <strong className="text-slate-700 truncate max-w-[140px]">{user.collegeName}</strong>
                    </div>
                  )}

                  {user.universityId && (
                    <div className="mt-1 text-[11px] text-slate-500 flex items-center justify-between">
                      <span>University ID:</span>
                      <strong className="text-blue-700 font-mono">{user.universityId}</strong>
                    </div>
                  )}
                </div>

                {/* Quick Menu Links */}
                <div className="p-1.5 space-y-0.5 text-xs">
                  <Link
                    href="/dashboard"
                    onClick={() => setProfileDropdownOpen(false)}
                    className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-slate-700 hover:bg-slate-100 hover:text-blue-700 transition-colors font-medium"
                  >
                    <LayoutDashboard className="w-4 h-4 text-slate-400" />
                    Overview Dashboard
                  </Link>

                  <Link
                    href="/evaluations"
                    onClick={() => setProfileDropdownOpen(false)}
                    className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-slate-700 hover:bg-slate-100 hover:text-blue-700 transition-colors font-medium"
                  >
                    <Award className="w-4 h-4 text-slate-400" />
                    Evaluations & Scorecards
                  </Link>

                  <Link
                    href="/attendance"
                    onClick={() => setProfileDropdownOpen(false)}
                    className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-slate-700 hover:bg-slate-100 hover:text-blue-700 transition-colors font-medium"
                  >
                    <CalendarCheck className="w-4 h-4 text-slate-400" />
                    Attendance Register
                  </Link>

                  {!isViewOnly && (
                    <button
                      type="button"
                      onClick={() => {
                        setProfileDropdownOpen(false);
                        setPasswordModalOpen(true);
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-slate-700 hover:bg-slate-100 hover:text-blue-700 transition-colors font-medium text-left cursor-pointer"
                    >
                      <KeyRound className="w-4 h-4 text-slate-400" />
                      Change Account Password
                    </button>
                  )}
                </div>

                {/* Logout Divider & Button */}
                <div className="pt-1 border-t border-slate-100 p-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setProfileDropdownOpen(false);
                      logout();
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-rose-600 hover:bg-rose-50 transition-colors font-bold text-xs text-left cursor-pointer"
                  >
                    <LogOut className="w-4 h-4 text-rose-600" />
                    Sign Out of VisionX
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Change Password Modal */}
      <Modal
        isOpen={passwordModalOpen}
        onClose={() => setPasswordModalOpen(false)}
        title="Change Your Account Password"
        description="Update your credentials for secure access to VisionX ERP"
        maxWidth="md"
      >
        <form onSubmit={handleChangePassword} className="space-y-4">
          {passwordError && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium">
              {passwordError}
            </div>
          )}

          {passwordSuccess && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-700 font-medium flex items-center gap-2">
              <Check className="w-4 h-4" />
              {passwordSuccess}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Current Password
            </label>
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              New Password (min 6 characters)
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Confirm New Password
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setPasswordModalOpen(false)}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-sm disabled:opacity-60 flex items-center gap-1.5 cursor-pointer"
            >
              {loading && <span className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />}
              Update Password
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
}

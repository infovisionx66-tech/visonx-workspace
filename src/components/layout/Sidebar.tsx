'use client';

import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import {
  LayoutDashboard,
  Users,
  GraduationCap,
  Building2,
  BookOpen,
  Clock,
  FileCheck2,
  FileText,
  CalendarCheck,
  Award,
  BarChart3,
  ShieldAlert,
  Settings,
  KeyRound,
  Eye,
  X,
} from 'lucide-react';

interface SidebarProps {
  mobileOpen: boolean;
  onMobileClose: () => void;
}

export function Sidebar({ mobileOpen, onMobileClose }: SidebarProps) {
  const pathname = usePathname();
  const { user } = useAuth();

  if (!user) return null;

  const isAdminUser = user.role === 'SUPER_ADMIN' || user.role === 'ADMIN';
  const isTeacherUser = user.role === 'TEACHER';
  const isStudentUser = user.role === 'STUDENT';
  const isCollegeUser = user.role === 'COLLEGE';
  const isCollegeTeacherUser = user.role === 'COLLEGE_TEACHER';
  const isViewOnlyUser = isCollegeUser || isCollegeTeacherUser;

  const navLinks = [
    { label: 'Dashboard', href: '/dashboard', icon: LayoutDashboard, show: true },

    // Students
    {
      label: isViewOnlyUser ? 'College Students' : isAdminUser ? 'Students' : 'My Students',
      href: '/students',
      icon: Users,
      show: isAdminUser || isTeacherUser || isViewOnlyUser,
    },

    // Teachers
    {
      label: isCollegeUser ? 'College Teachers' : 'Teachers',
      href: '/teachers',
      icon: GraduationCap,
      show: isAdminUser || isCollegeUser,
    },

    // Colleges
    { label: 'Colleges', href: '/colleges', icon: Building2, show: isAdminUser },

    // Subjects & Options
    { label: 'Subjects', href: '/subjects', icon: BookOpen, show: isAdminUser },
    { label: 'Duration Options', href: '/duration-options', icon: Clock, show: isAdminUser },

    // Assignments & Submissions
    {
      label: isStudentUser ? 'My Assignments' : 'Assignments',
      href: '/assignments',
      icon: FileCheck2,
      show: !isViewOnlyUser,
    },
    {
      label: 'Submissions',
      href: '/submissions',
      icon: FileText,
      show: isAdminUser || isTeacherUser,
    },

    // Attendance
    {
      label: isStudentUser ? 'My Attendance' : 'Attendance',
      href: '/attendance',
      icon: CalendarCheck,
      show: true,
    },

    // Evaluations
    {
      label: isStudentUser ? 'My Evaluation' : 'Evaluations',
      href: '/evaluations',
      icon: Award,
      show: true,
    },

    // Reports
    {
      label: isStudentUser ? 'Official Reports' : 'Reports',
      href: '/reports',
      icon: BarChart3,
      show: true,
    },

    // Admin Credentials & Settings
    { label: 'Login Credentials', href: '/credentials', icon: KeyRound, show: isAdminUser },
    { label: 'Audit Logs', href: '/audit-logs', icon: ShieldAlert, show: isAdminUser },
    { label: 'Settings', href: '/settings', icon: Settings, show: isAdminUser },
  ];

  const visibleLinks = navLinks.filter((item) => item.show);

  return (
    <>
      {/* Mobile backdrop */}
      {mobileOpen && (
        <div
          onClick={onMobileClose}
          className="fixed inset-0 z-40 bg-slate-900/50 backdrop-blur-sm lg:hidden transition-opacity"
        />
      )}

      {/* Sidebar container */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-64 max-w-[82vw] flex-col border-r border-slate-200/80 bg-white/95 backdrop-blur-md shadow-2xl transition-transform duration-300 ease-in-out lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand header */}
        <div className="flex h-20 items-center justify-between px-4 sm:px-5 border-b border-blue-700/30 bg-gradient-to-r from-blue-600 to-blue-500">
          <Link href="/dashboard" className="flex items-center gap-3 min-w-0 group">
            <div className="relative w-11 h-11 rounded-full bg-white border border-blue-200 flex items-center justify-center shrink-0 p-1.5 group-hover:scale-105 transition-transform shadow-sm">
              <Image
                src="/logo.png"
                alt="VisionX Logo"
                width={30}
                height={30}
                className="w-full h-full object-contain"
                priority
              />
            </div>
            <div className="flex flex-col min-w-0 justify-center">
              <span className="text-[15px] font-black tracking-tight uppercase leading-none">
                <span className="text-white">VISION </span>
                <span className="text-black">X</span>
              </span>
              <span className="text-[15px] font-black tracking-tight text-white uppercase leading-none mt-1">
                WORKSPACE
              </span>
              <span className="text-[9px] font-bold tracking-[0.16em] text-blue-100 uppercase leading-none mt-1">
                FOR THE FUTURE
              </span>
            </div>
          </Link>

          <button
            onClick={onMobileClose}
            className="p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/15 lg:hidden cursor-pointer transition-colors"
            title="Close menu"
            aria-label="Close menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* View-Only Mode Banner */}
        {isViewOnlyUser && (
          <div className="mx-4 mt-3 px-3 py-2 rounded-xl bg-amber-50 border border-amber-200/80 flex items-center gap-2 text-amber-800 text-xs">
            <Eye className="w-4 h-4 text-amber-600 flex-shrink-0" />
            <div className="min-w-0">
              <p className="font-bold text-[11px] leading-tight">VIEW-ONLY ACCESS</p>
              <p className="text-[10px] text-amber-700 truncate">{user.collegeName || 'Assigned College'}</p>
            </div>
          </div>
        )}

        {/* Navigation links */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-1">
          {visibleLinks.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href || (item.href !== '/dashboard' && pathname.startsWith(item.href));

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onMobileClose}
                className={`group flex items-center gap-3 px-3.5 py-2.5 text-xs font-semibold rounded-xl transition-all ${
                  active
                    ? 'bg-gradient-to-r from-blue-600 to-blue-500 text-white shadow-md shadow-blue-500/25'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-blue-700'
                }`}
              >
                <Icon
                  className={`w-4 h-4 transition-transform group-hover:scale-110 ${
                    active ? 'text-white' : 'text-slate-400 group-hover:text-blue-600'
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </div>

        {/* User profile footer */}
        <div className="p-4 border-t border-slate-100 bg-slate-50/50">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-blue-600 to-blue-500 flex items-center justify-center text-white text-xs font-bold shadow-sm flex-shrink-0">
              {user.name?.charAt(0).toUpperCase() || 'U'}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-slate-800 truncate">{user.name}</p>
              <p className="text-[10px] text-slate-400 truncate">
                {user.collegeName || user.username || user.email}
              </p>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}

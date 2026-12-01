'use client';

import React, { useState, useEffect } from 'react';
import Image from 'next/image';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Settings as SettingsIcon, Save, CheckCircle2, ShieldCheck, Sliders } from 'lucide-react';

export default function SettingsPage() {
  const [settings, setSettings] = useState<Record<string, string>>({
    ORG_NAME: 'VisionX Technologies Pvt Ltd',
    MIN_ATTENDANCE_PERCENT: '80',
    MIN_ASSIGNMENT_PERCENT: '80',
    MAX_PDF_SIZE_MB: '15',
    PASSING_EVAL_SCORE: '50',
    CONTACT_EMAIL: 'support@visionx.com',
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    async function loadSettings() {
      try {
        const res = await fetch('/api/settings');
        const data = await res.json();
        if (data.success && data.data) {
          setSettings((prev) => ({ ...prev, ...data.data }));
        }
      } finally {
        setLoading(false);
      }
    }
    loadSettings();
  }, []);

  const handleChange = (key: string, value: string) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSuccess(false);

    try {
      const res = await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(settings),
      });
      const data = await res.json();
      if (data.success) {
        setSuccess(true);
        setTimeout(() => setSuccess(false), 3000);
      } else {
        alert(data.message);
      }
    } catch {
      alert('Failed to save settings');
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="max-w-4xl space-y-6">
        <div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight">System Settings & Completion Engine</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Configure institutional parameters, compliance thresholds, and automated completion criteria
          </p>
        </div>

        {success && (
          <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs rounded-xl flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            System settings updated and saved successfully!
          </div>
        )}

        <form onSubmit={handleSave} className="space-y-6">
          {/* General Brand Settings */}
          <div className="bg-white rounded-2xl p-4 sm:p-6 border border-slate-200/80 shadow-xs space-y-4">
            <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2 border-b border-slate-100 pb-3">
              <SettingsIcon className="w-4 h-4 text-blue-600" />
              General Organization Identity
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Organization Name
                </label>
                <input
                  type="text"
                  required
                  value={settings.ORG_NAME || ''}
                  onChange={(e) => handleChange('ORG_NAME', e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Contact Support Email
                </label>
                <input
                  type="email"
                  required
                  value={settings.CONTACT_EMAIL || ''}
                  onChange={(e) => handleChange('CONTACT_EMAIL', e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
              </div>
            </div>

            <div className="inline-flex items-center gap-3.5 px-4 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-blue-500 border border-blue-400/40 shadow-xs mt-2">
              <div className="relative w-11 h-11 rounded-full bg-white border border-blue-200 p-1.5 flex items-center justify-center shrink-0">
                <Image src="/logo.png" alt="VisionX Logo" fill className="object-contain p-1" />
              </div>
              <div className="flex flex-col">
                <span className="text-xs font-black tracking-tight uppercase leading-none">
                  <span className="text-white">VISION </span>
                  <span className="text-black">X</span>
                </span>
                <span className="text-xs font-black tracking-tight text-white uppercase leading-none mt-0.5">
                  WORKSPACE
                </span>
                <span className="text-[9px] font-bold tracking-[0.16em] text-blue-100 uppercase mt-1 leading-none">FOR THE FUTURE</span>
              </div>
            </div>
          </div>

          {/* Completion Rule Engine Criteria */}
          <div className="bg-white rounded-2xl p-4 sm:p-6 border border-slate-200/80 shadow-xs space-y-4">
            <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2 border-b border-slate-100 pb-3">
              <Sliders className="w-4 h-4 text-blue-600" />
              Completion Engine & Compliance Thresholds
            </h3>

            <p className="text-xs text-slate-500">
              When a candidate reaches all designated thresholds, the completion engine automatically qualifies
              their status as <strong>COMPLETED</strong> and finalizes their internship records.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Min. Attendance (%)
                </label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  required
                  value={settings.MIN_ATTENDANCE_PERCENT || '80'}
                  onChange={(e) => handleChange('MIN_ATTENDANCE_PERCENT', e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
                <span className="text-[11px] text-slate-400 mt-1 block">Default: 80%</span>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Min. Assignment Completion (%)
                </label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  required
                  value={settings.MIN_ASSIGNMENT_PERCENT || '80'}
                  onChange={(e) => handleChange('MIN_ASSIGNMENT_PERCENT', e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
                <span className="text-[11px] text-slate-400 mt-1 block">Default: 80%</span>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Passing Evaluation Score (%)
                </label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  required
                  value={settings.PASSING_EVAL_SCORE || '50'}
                  onChange={(e) => handleChange('PASSING_EVAL_SCORE', e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
                <span className="text-[11px] text-slate-400 mt-1 block">Default: 50%</span>
              </div>
            </div>
          </div>

          {/* PDF Storage & Upload Security */}
          <div className="bg-white rounded-2xl p-4 sm:p-6 border border-slate-200/80 shadow-xs space-y-4">
            <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2 border-b border-slate-100 pb-3">
              <ShieldCheck className="w-4 h-4 text-blue-600" />
              File Upload & Security Architecture
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Max Student PDF Upload Size (MB)
                </label>
                <input
                  type="number"
                  min={1}
                  max={50}
                  required
                  value={settings.MAX_PDF_SIZE_MB || '15'}
                  onChange={(e) => handleChange('MAX_PDF_SIZE_MB', e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  File Upload Security Policy
                </label>
                <div className="px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-600">
                  Enforces MIME <span className="font-mono text-blue-700">application/pdf</span>, magic byte signature <span className="font-mono text-blue-700">%PDF-</span>, and random sanitized keys.
                </div>
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-6 py-2.5 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-md transition-colors disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              {saving ? 'Saving Settings...' : 'Save Configuration'}
            </button>
          </div>
        </form>
      </div>
    </DashboardLayout>
  );
}

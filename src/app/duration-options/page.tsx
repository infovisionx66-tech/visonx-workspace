'use client';

import React, { useState, useEffect } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { DataTable, Column } from '@/components/ui/DataTable';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Modal } from '@/components/ui/Modal';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Clock, Plus, Trash2 } from 'lucide-react';

export default function DurationOptionsPage() {
  const [options, setOptions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);

  const [type, setType] = useState<'HOURS' | 'DAYS'>('HOURS');
  const [value, setValue] = useState<number>(24);
  const [label, setLabel] = useState('24 Hours');
  const [status, setStatus] = useState<'ACTIVE' | 'INACTIVE'>('ACTIVE');

  const [deleteOption, setDeleteOption] = useState<any | null>(null);

  const fetchOptions = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/duration-options');
      const data = await res.json();
      if (data.success) setOptions(data.data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOptions();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/duration-options', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type, value: Number(value), label, status }),
    });
    const data = await res.json();
    if (data.success) {
      setModalOpen(false);
      fetchOptions();
    } else {
      alert(data.message);
    }
  };

  const handleDelete = async () => {
    if (!deleteOption) return;
    const res = await fetch(`/api/duration-options/${deleteOption.id}`, { method: 'DELETE' });
    const data = await res.json();
    if (data.success) {
      setDeleteOption(null);
      fetchOptions();
    } else {
      alert(data.message);
    }
  };

  const columns: Column<any>[] = [
    {
      header: 'Duration Mode',
      accessorKey: 'type',
      cell: (row) => (
        <span
          className={`font-bold text-xs px-2.5 py-1 rounded-full ${
            row.type === 'HOURS' ? 'bg-blue-100 text-blue-800' : 'bg-blue-50 text-blue-700'
          }`}
        >
          {row.type}
        </span>
      ),
    },
    {
      header: 'Value',
      accessorKey: 'value',
      cell: (row) => <span className="font-bold text-slate-900">{row.value}</span>,
    },
    {
      header: 'Display Label',
      accessorKey: 'label',
      cell: (row) => <span className="font-medium text-slate-700">{row.label}</span>,
    },
    {
      header: 'Status',
      cell: (row) => <StatusBadge status={row.status} size="sm" />,
    },
    {
      header: 'Actions',
      cell: (row) => (
        <button
          onClick={() => setDeleteOption(row)}
          className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-slate-100"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      ),
    },
  ];

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-slate-900 tracking-tight">Duration Presets</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Configure allowed hour and day durations available during student registration
            </p>
          </div>

          <button
            onClick={() => {
              setType('HOURS');
              setValue(24);
              setLabel('24 Hours');
              setStatus('ACTIVE');
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-sm transition-colors"
          >
            <Plus className="w-4 h-4" />
            Add Duration Option
          </button>
        </div>

        <DataTable columns={columns} data={options} loading={loading} />

        <Modal
          isOpen={modalOpen}
          onClose={() => setModalOpen(false)}
          title="Add Duration Preset"
        >
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Duration Type
                </label>
                <select
                  value={type}
                  onChange={(e) => {
                    const t = e.target.value as 'HOURS' | 'DAYS';
                    setType(t);
                    setLabel(`${value} ${t === 'HOURS' ? 'Hours' : 'Days'}`);
                  }}
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg"
                >
                  <option value="HOURS">HOURS</option>
                  <option value="DAYS">DAYS</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Numeric Value
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  value={value}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setValue(val);
                    setLabel(`${val} ${type === 'HOURS' ? 'Hours' : 'Days'}`);
                  }}
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                Display Label
              </label>
              <input
                type="text"
                required
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg"
              />
            </div>

            <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 text-xs font-medium text-slate-600 bg-white border border-slate-200 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-sm"
              >
                Add Option
              </button>
            </div>
          </form>
        </Modal>

        <ConfirmDialog
          isOpen={!!deleteOption}
          onClose={() => setDeleteOption(null)}
          onConfirm={handleDelete}
          title="Delete Duration Option"
          message={`Are you sure you want to delete ${deleteOption?.label}?`}
        />
      </div>
    </DashboardLayout>
  );
}

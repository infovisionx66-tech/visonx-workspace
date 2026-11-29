import React from 'react';

interface StatusBadgeProps {
  status: string;
  size?: 'sm' | 'md';
}

export function StatusBadge({ status, size = 'md' }: StatusBadgeProps) {
  const normalized = status.toUpperCase();

  const getStyle = () => {
    switch (normalized) {
      case 'COLLEGE':
        return 'bg-blue-50 text-blue-700 border-blue-200 ring-blue-600/20';

      case 'COLLEGE_TEACHER':
        return 'bg-blue-50 text-blue-700 border-blue-200 ring-blue-600/20';

      case 'SUPER_ADMIN':
      case 'ADMIN':
        return 'bg-blue-100 text-blue-800 border-blue-300 ring-blue-700/20';

      case 'TEACHER':
        return 'bg-teal-50 text-teal-700 border-teal-200 ring-teal-600/20';

      case 'STUDENT':
        return 'bg-sky-50 text-sky-700 border-sky-200 ring-sky-600/20';

      case 'ACTIVE':
      case 'APPROVED':
      case 'COMPLETED':
      case 'PRESENT':
      case 'PUBLISHED':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200 ring-emerald-600/20';

      case 'SUBMITTED':
      case 'UNDER_REVIEW':
        return 'bg-blue-50 text-blue-700 border-blue-200 ring-blue-600/20';

      case 'PENDING':
      case 'REVISION_REQUIRED':
      case 'LEAVE':
      case 'HALF_DAY':
        return 'bg-amber-50 text-amber-700 border-amber-200 ring-amber-600/20';

      case 'INACTIVE':
      case 'SUSPENDED':
      case 'REJECTED':
      case 'ABSENT':
      case 'OVERDUE':
        return 'bg-rose-50 text-rose-700 border-rose-200 ring-rose-600/20';

      case 'HOLIDAY':
      case 'DRAFT':
      case 'ARCHIVED':
      default:
        return 'bg-slate-50 text-slate-700 border-slate-200 ring-slate-600/20';
    }
  };

  const formatText = () => {
    return status.replace(/_/g, ' ');
  };

  const sizeClasses = size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-2.5 py-1 text-xs';

  return (
    <span
      className={`inline-flex items-center font-medium rounded-full border ring-1 ring-inset ${sizeClasses} ${getStyle()}`}
    >
      <span className="w-1.5 h-1.5 mr-1.5 rounded-full bg-current opacity-70" />
      {formatText()}
    </span>
  );
}

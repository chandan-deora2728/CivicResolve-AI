import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  ImageOff,
  Radio,
  ShieldAlert,
  Truck,
} from 'lucide-react';
import type { ComplaintStatus, UrgencyLevel } from '../types/complaint';

export function UrgencyLabel({ urgency }: { urgency: UrgencyLevel }) {
  const styles: Record<UrgencyLevel, string> = {
    Critical: 'text-red-700 font-semibold',
    High: 'text-amber-700 font-semibold',
    Medium: 'text-sky-700 font-medium',
    Low: 'text-slate-600 font-medium',
  };

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs whitespace-nowrap ${styles[urgency]}`}>
      {urgency === 'Critical' && <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
      {urgency === 'High' && <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
      <span>{urgency}</span>
    </span>
  );
}

export function StatusLabel({ status }: { status: ComplaintStatus }) {
  const config: Record<
    ComplaintStatus,
    { text: string; icon: React.ReactNode }
  > = {
    Submitted: {
      text: 'text-slate-700',
      icon: <Clock className="w-3.5 h-3.5 text-slate-500 shrink-0" aria-hidden="true" />,
    },
    Triaged: {
      text: 'text-blue-700',
      icon: <Radio className="w-3.5 h-3.5 text-blue-600 shrink-0" aria-hidden="true" />,
    },
    Dispatched: {
      text: 'text-amber-800',
      icon: <Truck className="w-3.5 h-3.5 text-amber-600 shrink-0" aria-hidden="true" />,
    },
    Resolved: {
      text: 'text-emerald-700',
      icon: <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" aria-hidden="true" />,
    },
  };

  const current = config[status];
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${current.text}`}>
      {current.icon}
      <span>{status}</span>
    </span>
  );
}

export function SafetyMarker({ reason }: { reason?: string | null }) {
  return (
    <span
      title={reason || 'Public Safety Hazard'}
      className="inline-flex items-center gap-1 text-xs font-semibold text-red-700 whitespace-nowrap"
    >
      <ShieldAlert className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>Safety Flag</span>
    </span>
  );
}

export function EvidencePhoto({
  src,
  alt,
  className = '',
}: {
  src: string | null;
  alt: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-slate-100 border border-slate-200 text-slate-500 p-4 rounded-xl ${className}`}
      >
        <ImageOff className="w-6 h-6 mb-1.5 text-slate-400" aria-hidden="true" />
        <span className="text-xs font-medium text-slate-600 text-center">
          No photographic evidence attached
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`object-cover bg-slate-100 border border-slate-200 rounded-xl ${className}`}
    />
  );
}

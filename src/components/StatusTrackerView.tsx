import React, { useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Clock,
  Link2,
  MapPin,
  Search,
  ShieldAlert,
} from 'lucide-react';
import type { Complaint } from '../types/complaint';
import { ALL_STATUSES, formatRelativeTime } from '../utils/triageLogic';
import { EvidencePhoto, StatusLabel, UrgencyLabel } from './StatusVisuals';

interface StatusTrackerViewProps {
  complaints: Complaint[];
  initialTicketId?: string | null;
}

export function StatusTrackerView({
  complaints,
  initialTicketId,
}: StatusTrackerViewProps) {
  const [queryId, setQueryId] = useState(
    initialTicketId || complaints[0]?.id || 'CR-2026-1041',
  );
  const [activeId, setActiveId] = useState(
    initialTicketId || complaints[0]?.id || 'CR-2026-1041',
  );

  const matched = complaints.find(
    (c) => c.id.toLowerCase() === activeId.trim().toLowerCase(),
  );

  const handleLookup = (e: React.FormEvent) => {
    e.preventDefault();
    if (queryId.trim()) {
      setActiveId(queryId.trim());
    }
  };

  const currentStageIndex = matched
    ? ALL_STATUSES.indexOf(matched.status)
    : -1;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
          Citizen Status Tracker
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Look up real-time triage progress, assigned department crew, and official city responses by ticket ID.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-4 space-y-4">
          <form
            onSubmit={handleLookup}
            className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3"
          >
            <label
              htmlFor="ticket-lookup-input"
              className="block text-sm font-semibold text-slate-900"
            >
              Lookup Ticket ID
            </label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search
                  className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="ticket-lookup-input"
                  type="text"
                  value={queryId}
                  onChange={(e) => setQueryId(e.target.value)}
                  placeholder="CR-2026-1041"
                  className="w-full min-h-[42px] pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
              <button
                type="submit"
                className="min-h-[42px] px-4 py-2 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold whitespace-nowrap transition-colors"
              >
                Track
              </button>
            </div>
          </form>

          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 text-xs font-semibold text-slate-700">
              Recent Public Tickets
            </div>
            <div className="divide-y divide-slate-100 max-h-[380px] overflow-y-auto">
              {complaints.slice(0, 8).map((c) => {
                const isSelected = matched?.id === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      setQueryId(c.id);
                      setActiveId(c.id);
                    }}
                    className={`w-full text-left px-4 py-3 transition-colors min-h-[56px] ${
                      isSelected ? 'bg-blue-50' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono font-semibold text-blue-700 tabular-nums">
                        {c.id}
                      </span>
                      <StatusLabel status={c.status} />
                    </div>
                    <div className="mt-1 text-xs font-medium text-slate-800 line-clamp-1">
                      {c.summaryTitle}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="lg:col-span-8">
          {matched ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-slate-200 pb-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="font-mono font-semibold text-slate-900 tabular-nums">
                      {matched.id}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{matched.ward}</span>
                    <span aria-hidden="true">·</span>
                    <span>Reported {formatRelativeTime(matched.createdAt)}</span>
                  </div>
                  <h2 className="mt-1 text-xl font-bold text-slate-900">
                    {matched.summaryTitle}
                  </h2>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <UrgencyLabel urgency={matched.urgency} />
                  <StatusLabel status={matched.status} />
                </div>
              </div>

              {/* 4-Stage Visual Stepper */}
              <div>
                <div className="text-xs font-semibold text-slate-700 mb-3">
                  Resolution Progress
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {ALL_STATUSES.map((stage, idx) => {
                    const completed = idx <= currentStageIndex;
                    const isCurrent = idx === currentStageIndex;
                    return (
                      <div
                        key={stage}
                        className={`rounded-xl border p-3 ${
                          isCurrent
                            ? 'border-blue-600 bg-blue-50/70'
                            : completed
                            ? 'border-emerald-200 bg-emerald-50/50'
                            : 'border-slate-200 bg-slate-50/50'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1 text-xs font-semibold">
                          <span
                            className={
                              isCurrent
                                ? 'text-blue-800'
                                : completed
                                ? 'text-emerald-800'
                                : 'text-slate-400'
                            }
                          >
                            0{idx + 1}. {stage}
                          </span>
                          {completed && (
                            <CheckCircle2
                              className={`w-3.5 h-3.5 ${
                                isCurrent ? 'text-blue-700' : 'text-emerald-700'
                              }`}
                              aria-hidden="true"
                            />
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {matched.safetyFlag && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-3.5 flex items-start gap-2.5 text-xs text-red-900">
                  <ShieldAlert className="w-4 h-4 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <div className="font-semibold">Priority Safety Hazard</div>
                    <p className="mt-0.5 text-red-800">{matched.safetyReason}</p>
                  </div>
                </div>
              )}

              {matched.duplicateOfId && (
                <div className="rounded-xl border border-blue-200 bg-blue-50 p-3.5 flex items-center justify-between gap-3 text-xs text-blue-950">
                  <div className="flex items-center gap-2">
                    <Link2 className="w-4 h-4 text-blue-700 shrink-0" aria-hidden="true" />
                    <span>
                      Linked to primary cluster ticket{' '}
                      <strong className="font-mono">{matched.duplicateOfId}</strong>
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setQueryId(matched.duplicateOfId!);
                      setActiveId(matched.duplicateOfId!);
                    }}
                    className="font-semibold text-blue-700 hover:underline whitespace-nowrap"
                  >
                    View Parent Ticket
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs border-y border-slate-200 py-4">
                <div className="space-y-1">
                  <div className="text-slate-500">Assigned Municipal Department</div>
                  <div className="font-semibold text-slate-900 inline-flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                    <span>{matched.department}</span>
                  </div>
                </div>
                <div className="space-y-1">
                  <div className="text-slate-500">Target SLA Window</div>
                  <div className="font-mono font-semibold text-slate-900 tabular-nums inline-flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                    <span>{matched.slaTargetHours} hours from triage</span>
                  </div>
                </div>
                <div className="sm:col-span-2 space-y-1">
                  <div className="text-slate-500">Location</div>
                  <div className="text-slate-800 inline-flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-blue-700" aria-hidden="true" />
                    <span>
                      {matched.locationText} · {matched.landmark}
                    </span>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-semibold text-slate-700">
                  Official City Operations Update
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 text-sm text-slate-800 leading-relaxed">
                  {matched.staffResponse || matched.suggestedResponse}
                </div>
              </div>

              {matched.photoUrl && (
                <div>
                  <div className="text-xs font-semibold text-slate-700 mb-2">
                    Submitted Evidence
                  </div>
                  <EvidencePhoto
                    src={matched.photoUrl}
                    alt={matched.summaryTitle}
                    className="w-full h-56"
                  />
                </div>
              )}

              <div>
                <h3 className="text-xs font-semibold text-slate-700 mb-3">
                  Activity Log
                </h3>
                <ol className="space-y-3 border-l border-slate-200 ml-2 pl-4">
                  {matched.timeline.map((ev, index) => (
                    <li key={`${ev.stage}-${index}`}>
                      <div className="text-xs font-semibold text-slate-900">
                        {ev.stage} ·{' '}
                        <span className="font-normal text-slate-500">
                          {ev.actor}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 mt-0.5">{ev.note}</p>
                      <div className="text-[11px] font-mono text-slate-400 tabular-nums mt-0.5">
                        {new Date(ev.timestamp).toLocaleString()}
                      </div>
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center">
              <p className="text-sm font-semibold text-slate-900">
                No ticket found for &ldquo;{activeId}&rdquo;
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Check the ticket ID format (for example, CR-2026-1041) or select one of the recent public tickets on the left.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

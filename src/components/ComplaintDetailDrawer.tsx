import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Building2,
  Check,
  Clock,
  Link2,
  MapPin,
  ShieldAlert,
  Sparkles,
  X,
} from 'lucide-react';
import type { Complaint, ComplaintStatus } from '../types/complaint';
import { ALL_STATUSES, formatRelativeTime } from '../utils/triageLogic';
import { EvidencePhoto, SafetyMarker, StatusLabel, UrgencyLabel } from './StatusVisuals';

interface ComplaintDetailDrawerProps {
  complaint: Complaint | null;
  onClose: () => void;
  onUpdateComplaint: (
    id: string,
    patch: { status?: ComplaintStatus; staffResponse?: string },
  ) => Promise<void>;
  onSelectComplaintById: (id: string) => void;
}

export function ComplaintDetailDrawer({
  complaint,
  onClose,
  onUpdateComplaint,
  onSelectComplaintById,
}: ComplaintDetailDrawerProps) {
  const [statusDraft, setStatusDraft] = useState<ComplaintStatus>('Submitted');
  const [responseDraft, setResponseDraft] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    if (complaint) {
      setStatusDraft(complaint.status);
      setResponseDraft(complaint.staffResponse ?? complaint.suggestedResponse);
      setSaveNotice(null);
      setSaveError(null);
    }
  }, [complaint]);

  useEffect(() => {
    if (!complaint) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [complaint, onClose]);

  if (!complaint) return null;

  const handleSave = async () => {
    setSaving(true);
    setSaveNotice(null);
    setSaveError(null);
    try {
      await onUpdateComplaint(complaint.id, {
        status: statusDraft,
        staffResponse: responseDraft,
      });
      setSaveNotice('Ticket updated and citizen notification logged.');
    } catch (err) {
      setSaveError(
        err instanceof Error ? err.message : 'Failed to save update.',
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="drawer-ticket-title"
    >
      <div
        className="flex-1"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside className="w-full max-w-xl bg-white border-l border-slate-200 h-full overflow-y-auto flex flex-col">
        <div className="sticky top-0 z-10 bg-white border-b border-slate-200 px-5 py-4 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span className="font-mono font-semibold text-slate-900 tabular-nums">
                {complaint.id}
              </span>
              <span aria-hidden="true">·</span>
              <span>{complaint.ward}</span>
              <span aria-hidden="true">·</span>
              <span>{formatRelativeTime(complaint.createdAt)}</span>
            </div>
            <h2
              id="drawer-ticket-title"
              className="mt-1 text-lg font-bold text-slate-900 leading-snug"
            >
              {complaint.summaryTitle}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close ticket details"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-6 flex-1">
          {complaint.safetyFlag && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-3.5 flex items-start gap-3">
              <ShieldAlert className="w-5 h-5 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="text-xs text-red-900 leading-relaxed">
                <div className="font-semibold">Immediate Safety Hazard Flagged</div>
                <p className="mt-0.5 text-red-800">
                  {complaint.safetyReason || 'Requires prioritized field response.'}
                </p>
              </div>
            </div>
          )}

          {complaint.duplicateOfId && (
            <div className="rounded-xl border border-blue-200 bg-blue-50 p-3.5 flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5 text-xs text-blue-950">
                <Link2 className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <div className="font-semibold">
                    Duplicate Cluster Linked to {complaint.duplicateOfId}
                  </div>
                  <p className="mt-0.5 text-blue-800">
                    {complaint.duplicateReason}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onSelectComplaintById(complaint.duplicateOfId!)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:text-blue-900 whitespace-nowrap shrink-0"
              >
                <span>Open Parent</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {complaint.photoUrl && (
            <div>
              <div className="text-xs font-medium text-slate-500 mb-2">
                Citizen Photo Evidence
              </div>
              <EvidencePhoto
                src={complaint.photoUrl}
                alt={`Evidence photo for ${complaint.summaryTitle}`}
                className="w-full h-56"
              />
            </div>
          )}

          <div>
            <div className="text-xs font-medium text-slate-500 mb-1.5">
              Citizen Report ({complaint.channel})
            </div>
            <p className="text-sm text-slate-800 leading-relaxed bg-slate-50 border border-slate-200 rounded-xl p-3.5">
              {complaint.description}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
              <span>Reporter: {complaint.reporterName}</span>
              <span aria-hidden="true">·</span>
              <span>{complaint.reporterContact}</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 border-y border-slate-200 py-4">
            <div>
              <div className="text-xs text-slate-500">Category</div>
              <div className="mt-1 text-sm font-semibold text-slate-900">
                {complaint.category}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Urgency & Safety</div>
              <div className="mt-1 flex flex-wrap items-center gap-2.5">
                <UrgencyLabel urgency={complaint.urgency} />
                {complaint.safetyFlag && <SafetyMarker reason={complaint.safetyReason} />}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Routed Department</div>
              <div className="mt-1 inline-flex items-center gap-1.5 text-sm font-medium text-slate-800">
                <Building2 className="w-3.5 h-3.5 text-slate-500 shrink-0" aria-hidden="true" />
                <span>{complaint.department}</span>
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Resolution SLA</div>
              <div className="mt-1 inline-flex items-center gap-1.5 text-sm font-mono tabular-nums font-medium text-slate-800">
                <Clock className="w-3.5 h-3.5 text-slate-500 shrink-0" aria-hidden="true" />
                <span>{complaint.slaTargetHours}h target</span>
              </div>
            </div>
            <div className="col-span-2">
              <div className="text-xs text-slate-500">Extracted Location</div>
              <div className="mt-1 flex items-start gap-1.5 text-sm text-slate-800">
                <MapPin className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  {complaint.locationText} — <span className="text-slate-600">{complaint.landmark}</span>
                </span>
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-900">
                Resolution Workflow & Staff Response
              </h3>
              <StatusLabel status={complaint.status} />
            </div>

            <div>
              <span className="block text-xs font-medium text-slate-600 mb-1.5">
                Update Ticket Stage
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 bg-slate-100 rounded-lg">
                {ALL_STATUSES.map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusDraft(st)}
                    className={`min-h-[38px] px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      statusDraft === st
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label
                  htmlFor="staff-response-input"
                  className="text-xs font-medium text-slate-600"
                >
                  Citizen Response Message
                </label>
                <button
                  type="button"
                  onClick={() => setResponseDraft(complaint.suggestedResponse)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-800"
                >
                  <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Use AI Draft</span>
                </button>
              </div>
              <textarea
                id="staff-response-input"
                rows={3}
                value={responseDraft}
                onChange={(e) => setResponseDraft(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
              />
            </div>

            {saveError && (
              <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                {saveError}
              </div>
            )}
            {saveNotice && (
              <div className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2 flex items-center gap-1.5">
                <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{saveNotice}</span>
              </div>
            )}

            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white text-sm font-semibold transition-colors"
            >
              {saving ? 'Saving Update...' : 'Save Status & Send Response'}
            </button>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-slate-900 mb-3">
              Resolution Audit Timeline
            </h3>
            <ol className="space-y-3 border-l border-slate-200 ml-2 pl-4">
              {complaint.timeline.map((ev, index) => (
                <li key={`${ev.stage}-${index}`} className="relative">
                  <div className="text-xs font-semibold text-slate-900">
                    {ev.stage} ·{' '}
                    <span className="font-normal text-slate-500">
                      {ev.actor}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 mt-0.5">{ev.note}</p>
                  <div className="text-[11px] font-mono tabular-nums text-slate-400 mt-0.5">
                    {new Date(ev.timestamp).toLocaleString()}
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </aside>
    </div>
  );
}

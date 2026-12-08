import { useState } from 'react';
import {
  ArrowRight,
  FileText,
  MapPin,
  RotateCcw,
  Search,
  ShieldAlert,
  SlidersHorizontal,
} from 'lucide-react';
import type {
  Complaint,
  ComplaintCategory,
  ComplaintFilters,
  ComplaintStatus,
  KpiMetrics,
  UrgencyLevel,
} from '../types/complaint';
import {
  ALL_CATEGORIES,
  ALL_STATUSES,
  ALL_URGENCIES,
  formatRelativeTime,
} from '../utils/triageLogic';
import { KpiAnalyticsStrip } from './KpiAnalyticsStrip';
import { SafetyMarker, StatusLabel, UrgencyLabel } from './StatusVisuals';

interface TriageDashboardViewProps {
  complaints: Complaint[];
  filteredComplaints: Complaint[];
  metrics: KpiMetrics;
  filters: ComplaintFilters;
  loading: boolean;
  onFiltersChange: (next: ComplaintFilters) => void;
  onSelectComplaint: (complaint: Complaint) => void;
  onOpenMap: () => void;
  onOpenTrack: () => void;
}

function QueueThumbnail({
  src,
  alt,
}: {
  src: string | null;
  alt: string;
}) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className="w-16 h-12 rounded-lg border border-slate-200 bg-slate-100 flex items-center justify-center shrink-0 text-slate-400"
        aria-hidden="true"
      >
        <FileText className="w-4 h-4" />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="w-16 h-12 rounded-lg object-cover border border-slate-200 bg-slate-100 shrink-0"
    />
  );
}

export function TriageDashboardView({
  complaints,
  filteredComplaints,
  metrics,
  filters,
  loading,
  onFiltersChange,
  onSelectComplaint,
  onOpenMap,
  onOpenTrack,
}: TriageDashboardViewProps) {
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const hasActiveFilters =
    filters.search !== '' ||
    filters.status !== 'All' ||
    filters.urgency !== 'All' ||
    filters.category !== 'All' ||
    filters.safetyOnly;

  const resetFilters = () =>
    onFiltersChange({
      search: '',
      status: 'All',
      urgency: 'All',
      category: 'All',
      safetyOnly: false,
    });

  return (
    <div className="space-y-6">
      {/* Modern Architectural Hero Showcase */}
      <section
        aria-label="Civic Operations Overview"
        className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch"
      >
        <div className="lg:col-span-7 p-6 sm:p-7 flex flex-col justify-between gap-5">
          <div>
            <div className="text-xs font-medium text-blue-700">
              Municipal 311 Operations · 5 Active Wards
            </div>
            <h1 className="mt-1.5 text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
              Operations Triage Queue
            </h1>
            <p className="mt-2 text-sm text-slate-600 max-w-xl leading-relaxed">
              Automated multimodal intake, public safety hazard escalation, duplicate clustering, and department dispatch across city neighborhoods.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-3 border-t border-slate-100 text-xs">
            <button
              type="button"
              onClick={onOpenMap}
              className="inline-flex items-center gap-1.5 font-semibold text-slate-800 hover:text-blue-700 transition-colors whitespace-nowrap"
            >
              <MapPin className="w-3.5 h-3.5 text-blue-700" aria-hidden="true" />
              <span>Explore Hazard Map</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={onOpenTrack}
              className="inline-flex items-center gap-1.5 font-semibold text-slate-800 hover:text-blue-700 transition-colors whitespace-nowrap"
            >
              <span>Lookup Citizen Ticket</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>

            <span className="text-slate-500 tabular-nums sm:ml-auto">
              {metrics.openCount} active · {metrics.resolvedCount} resolved
            </span>
          </div>
        </div>

        <div className="lg:col-span-5 relative min-h-[190px] lg:min-h-[210px] bg-slate-900 overflow-hidden">
          {!heroImgFailed ? (
            <img
              src="/src/assets/images/civic_hero_cityscape_1796730811832.jpg"
              alt="Modern municipal boulevard with transit shelter and sunlit urban corridor"
              referrerPolicy="no-referrer"
              onError={() => setHeroImgFailed(true)}
              className="w-full h-full lg:h-full object-cover object-center"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-slate-800 via-slate-900 to-blue-950" />
          )}
          <div
            className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/35 to-transparent"
            aria-hidden="true"
          />
          <div className="absolute bottom-0 left-0 right-0 p-5 text-white">
            <div className="text-xs font-medium text-blue-200">
              City Infrastructure & Field Dispatch
            </div>
            <div className="mt-0.5 text-sm font-semibold leading-snug">
              Prioritizing safety-critical reports with a 4-hour emergency SLA
            </div>
          </div>
        </div>
      </section>

      <KpiAnalyticsStrip
        metrics={metrics}
        activeCategory={filters.category}
        onSelectCategory={(category) =>
          onFiltersChange({ ...filters, category })
        }
      />

      <section
        aria-label="Complaint Queue Filters and Records"
        className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden"
      >
        <div className="p-4 border-b border-slate-200 space-y-3">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <label htmlFor="queue-search" className="sr-only">
                Search complaints by ticket ID, street, or keyword
              </label>
              <input
                id="queue-search"
                type="search"
                value={filters.search}
                onChange={(e) =>
                  onFiltersChange({ ...filters, search: e.target.value })
                }
                placeholder="Search ID, street, ward, or keyword..."
                className="w-full min-h-[40px] pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div
                className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto"
                role="group"
                aria-label="Filter by status"
              >
                {(['All', ...ALL_STATUSES] as Array<'All' | ComplaintStatus>).map(
                  (st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => onFiltersChange({ ...filters, status: st })}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
                        filters.status === st
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {st}
                    </button>
                  ),
                )}
              </div>

              <button
                type="button"
                aria-pressed={filters.safetyOnly}
                onClick={() =>
                  onFiltersChange({
                    ...filters,
                    safetyOnly: !filters.safetyOnly,
                  })
                }
                className={`min-h-[38px] px-3 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                  filters.safetyOnly
                    ? 'bg-red-50 border-red-300 text-red-800'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <ShieldAlert className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Safety Hazards Only</span>
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span className="inline-flex items-center gap-1.5 text-slate-500 font-medium">
              <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Refine:</span>
            </span>

            <label className="inline-flex items-center gap-1.5 text-slate-600">
              <span>Urgency</span>
              <select
                value={filters.urgency}
                onChange={(e) =>
                  onFiltersChange({
                    ...filters,
                    urgency: e.target.value as 'All' | UrgencyLevel,
                  })
                }
                className="min-h-[34px] rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                <option value="All">All Urgencies</option>
                {ALL_URGENCIES.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </label>

            <label className="inline-flex items-center gap-1.5 text-slate-600">
              <span>Category</span>
              <select
                value={filters.category}
                onChange={(e) =>
                  onFiltersChange({
                    ...filters,
                    category: e.target.value as 'All' | ComplaintCategory,
                  })
                }
                className="min-h-[34px] rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                <option value="All">All Categories</option>
                {ALL_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>

            <span className="ml-auto text-slate-500 tabular-nums">
              Showing {filteredComplaints.length} of {complaints.length} tickets
            </span>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 text-blue-700 hover:text-blue-800 font-medium"
              >
                <RotateCcw className="w-3 h-3" aria-hidden="true" />
                <span>Reset</span>
              </button>
            )}
          </div>
        </div>

        {loading ? (
          <div className="divide-y divide-slate-100">
            {[1, 2, 3, 4].map((row) => (
              <div key={row} className="p-4 animate-pulse flex items-center justify-between gap-4">
                <div className="space-y-2 flex-1">
                  <div className="h-4 bg-slate-200 rounded w-1/3" />
                  <div className="h-3 bg-slate-100 rounded w-2/3" />
                </div>
                <div className="h-6 bg-slate-100 rounded w-20" />
              </div>
            ))}
          </div>
        ) : filteredComplaints.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-semibold text-slate-800">
              No complaints match your current filter selection.
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Try clearing your search query or adjusting status and category filters.
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="mt-4 min-h-[40px] px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800"
            >
              Clear All Filters
            </button>
          </div>
        ) : (
          <>
            {/* Desktop High-Density Table with Photo Evidence Thumbnails */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-500">
                    <th className="py-2.5 pl-4 pr-3">Ticket</th>
                    <th className="py-2.5 px-3">Issue, Evidence & Location</th>
                    <th className="py-2.5 px-3">Department</th>
                    <th className="py-2.5 px-3">Urgency</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 pl-3 pr-4 text-right">SLA / Age</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filteredComplaints.map((c) => (
                    <tr
                      key={c.id}
                      className="hover:bg-slate-50/90 transition-colors"
                    >
                      <td className="py-3 pl-4 pr-3 align-middle whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onSelectComplaint(c)}
                          className="font-mono text-xs font-semibold text-blue-700 hover:underline tabular-nums text-left"
                        >
                          {c.id}
                        </button>
                        <div className="mt-0.5 text-[11px] text-slate-500">
                          {c.channel}
                        </div>
                      </td>
                      <td className="py-3 px-3 align-middle max-w-md">
                        <button
                          type="button"
                          onClick={() => onSelectComplaint(c)}
                          className="text-left group flex items-center gap-3.5 w-full"
                        >
                          <QueueThumbnail
                            src={c.photoUrl}
                            alt={`Thumbnail for ${c.summaryTitle}`}
                          />
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-900 group-hover:text-blue-700 leading-snug">
                              {c.summaryTitle}
                            </div>
                            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
                              <span>{c.category}</span>
                              <span aria-hidden="true">·</span>
                              <span>{c.locationText}</span>
                              <span aria-hidden="true">·</span>
                              <span>{c.ward}</span>
                              {c.duplicateOfId && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="text-blue-700 font-medium">
                                    Linked to {c.duplicateOfId}
                                  </span>
                                </>
                              )}
                            </div>
                          </div>
                        </button>
                      </td>
                      <td className="py-3 px-3 align-middle text-xs text-slate-700 whitespace-nowrap">
                        {c.department}
                      </td>
                      <td className="py-3 px-3 align-middle whitespace-nowrap">
                        <div className="flex flex-col gap-1">
                          <UrgencyLabel urgency={c.urgency} />
                          {c.safetyFlag && <SafetyMarker reason={c.safetyReason} />}
                        </div>
                      </td>
                      <td className="py-3 px-3 align-middle whitespace-nowrap">
                        <StatusLabel status={c.status} />
                      </td>
                      <td className="py-3 pl-3 pr-4 align-middle text-right whitespace-nowrap">
                        <div className="font-mono text-xs text-slate-800 tabular-nums">
                          {c.slaTargetHours}h SLA
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
                          {formatRelativeTime(c.createdAt)}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Tap List Rows with Photo Thumbnails */}
            <div className="md:hidden divide-y divide-slate-100">
              {filteredComplaints.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => onSelectComplaint(c)}
                  className="w-full text-left p-4 hover:bg-slate-50 active:bg-slate-100 transition-colors min-h-[76px] flex items-start gap-3"
                >
                  <QueueThumbnail
                    src={c.photoUrl}
                    alt={`Thumbnail for ${c.summaryTitle}`}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono font-semibold text-blue-700 tabular-nums">
                        {c.id}
                      </span>
                      <div className="flex items-center gap-2">
                        <UrgencyLabel urgency={c.urgency} />
                        <span className="text-slate-300" aria-hidden="true">·</span>
                        <StatusLabel status={c.status} />
                      </div>
                    </div>
                    <div className="mt-1 text-sm font-semibold text-slate-900 leading-snug">
                      {c.summaryTitle}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
                      <span>{c.locationText}</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatRelativeTime(c.createdAt)}</span>
                    </div>
                    {c.safetyFlag && (
                      <div className="mt-1.5">
                        <SafetyMarker reason={c.safetyReason} />
                      </div>
                    )}
                  </div>
                </button>
              ))}
            </div>
          </>
        )}
      </section>
    </div>
  );
}

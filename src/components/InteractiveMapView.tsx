import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  MapPin,
  ShieldAlert,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { Complaint, ComplaintCategory } from '../types/complaint';
import {
  ALL_CATEGORIES,
  formatRelativeTime,
  spreadOverlappingCoordinates,
} from '../utils/triageLogic';
import { EvidencePhoto, SafetyMarker, StatusLabel, UrgencyLabel } from './StatusVisuals';

interface InteractiveMapViewProps {
  complaints: Complaint[];
  onInspectComplaint: (complaint: Complaint) => void;
}

type MapModeFilter = 'All' | 'Unresolved' | 'Safety';

export function InteractiveMapView({
  complaints,
  onInspectComplaint,
}: InteractiveMapViewProps) {
  const [modeFilter, setModeFilter] = useState<MapModeFilter>('All');
  const [categoryFilter, setCategoryFilter] = useState<'All' | ComplaintCategory>('All');
  const [zoom, setZoom] = useState<1 | 1.35>(1);
  const [selectedId, setSelectedId] = useState<string | null>(
    complaints[0]?.id ?? null,
  );

  const visibleComplaints = useMemo(() => {
    return complaints.filter((c) => {
      if (modeFilter === 'Unresolved' && c.status === 'Resolved') return false;
      if (modeFilter === 'Safety' && !c.safetyFlag) return false;
      if (categoryFilter !== 'All' && c.category !== categoryFilter) return false;
      return true;
    });
  }, [complaints, modeFilter, categoryFilter]);

  const pinPositions = useMemo(
    () => spreadOverlappingCoordinates(visibleComplaints),
    [visibleComplaints],
  );

  const selectedComplaint =
    visibleComplaints.find((c) => c.id === selectedId) ??
    visibleComplaints[0] ??
    null;

  const getPinStyle = (c: Complaint, isSelected: boolean) => {
    const ring = isSelected ? 'ring-4 ring-blue-600/30 scale-110 z-20' : 'z-10 hover:scale-105';
    if (c.status === 'Resolved') {
      return `bg-emerald-700 text-white border-white ${ring}`;
    }
    if (c.safetyFlag || c.urgency === 'Critical') {
      return `bg-red-600 text-white border-white ${ring}`;
    }
    if (c.urgency === 'High') {
      return `bg-amber-600 text-white border-white ${ring}`;
    }
    return `bg-blue-700 text-white border-white ${ring}`;
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
            Interactive District Complaint Map
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Geospatial clustering across municipal wards, transit corridors, and safety hazard zones.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg"
            role="group"
            aria-label="Map complaint filter"
          >
            {(
              [
                { key: 'All', label: 'All Pins' },
                { key: 'Unresolved', label: 'Unresolved' },
                { key: 'Safety', label: 'Safety Hazards' },
              ] as Array<{ key: MapModeFilter; label: string }>
            ).map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setModeFilter(opt.key)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
                  modeFilter === opt.key
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <label className="sr-only" htmlFor="map-category-filter">
            Filter map by category
          </label>
          <select
            id="map-category-filter"
            value={categoryFilter}
            onChange={(e) =>
              setCategoryFilter(e.target.value as 'All' | ComplaintCategory)
            }
            className="min-h-[36px] rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600"
          >
            <option value="All">All Categories</option>
            {ALL_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col">
          <div className="px-4 py-2.5 border-b border-slate-200 flex items-center justify-between gap-4 text-xs text-slate-600">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <span className="w-2.5 h-2.5 rounded-full bg-red-600" aria-hidden="true" />
                Critical / Safety
              </span>
              <span className="inline-flex items-center gap-1.5 font-medium">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-600" aria-hidden="true" />
                High
              </span>
              <span className="inline-flex items-center gap-1.5 font-medium">
                <span className="w-2.5 h-2.5 rounded-full bg-blue-700" aria-hidden="true" />
                Medium / Low
              </span>
              <span className="inline-flex items-center gap-1.5 font-medium">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-700" aria-hidden="true" />
                Resolved
              </span>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => setZoom(1)}
                disabled={zoom === 1}
                aria-label="Zoom out map"
                className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded-md border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setZoom(1.35)}
                disabled={zoom === 1.35}
                aria-label="Zoom in map"
                className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded-md border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="relative h-[420px] sm:h-[480px] w-full overflow-auto bg-slate-100">
            <div
              className="relative w-full h-full min-h-[420px] transition-transform duration-200 origin-center"
              style={{ transform: `scale(${zoom})` }}
            >
              {/* Crisp municipal district vector map */}
              <svg
                viewBox="0 0 800 500"
                preserveAspectRatio="none"
                className="w-full h-full block select-none"
                aria-hidden="true"
              >
                <rect width="800" height="500" fill="#F1F5F9" />

                {/* Ward shading blocks */}
                <rect x="20" y="20" width="230" height="210" rx="8" fill="#F8FAFC" stroke="#E2E8F0" />
                <rect x="270" y="20" width="250" height="210" rx="8" fill="#F8FAFC" stroke="#E2E8F0" />
                <rect x="540" y="20" width="240" height="210" rx="8" fill="#F8FAFC" stroke="#E2E8F0" />
                <rect x="20" y="250" width="230" height="230" rx="8" fill="#EFF6FF" stroke="#DBEAFE" />
                <rect x="270" y="250" width="250" height="230" rx="8" fill="#F8FAFC" stroke="#E2E8F0" />
                <rect x="540" y="250" width="240" height="230" rx="8" fill="#F8FAFC" stroke="#E2E8F0" />

                {/* Oak Park green zone */}
                <rect x="460" y="65" width="140" height="90" rx="10" fill="#DCFCE7" stroke="#BBF7D0" />
                <text x="530" y="84" textAnchor="middle" fill="#166534" fontSize="11" fontWeight="600">
                  Oak Park Reserve
                </text>

                {/* West Canal Waterway */}
                <path
                  d="M 110 0 C 145 140, 85 320, 125 500"
                  stroke="#BAE6FD"
                  strokeWidth="24"
                  fill="none"
                />
                <text x="128" y="82" fill="#0369A1" fontSize="10.5" fontWeight="600">
                  West Canal
                </text>

                {/* Primary arterial roads */}
                <line x1="0" y1="210" x2="800" y2="210" stroke="#CBD5E1" strokeWidth="10" />
                <line x1="0" y1="210" x2="800" y2="210" stroke="#FFFFFF" strokeWidth="6" />
                <line x1="0" y1="335" x2="800" y2="335" stroke="#CBD5E1" strokeWidth="8" />
                <line x1="0" y1="335" x2="800" y2="335" stroke="#FFFFFF" strokeWidth="4" />

                <line x1="255" y1="0" x2="255" y2="500" stroke="#CBD5E1" strokeWidth="10" />
                <line x1="255" y1="0" x2="255" y2="500" stroke="#FFFFFF" strokeWidth="6" />
                <line x1="385" y1="0" x2="385" y2="500" stroke="#CBD5E1" strokeWidth="10" />
                <line x1="385" y1="0" x2="385" y2="500" stroke="#FFFFFF" strokeWidth="6" />
                <line x1="575" y1="0" x2="575" y2="500" stroke="#CBD5E1" strokeWidth="8" />
                <line x1="575" y1="0" x2="575" y2="500" stroke="#FFFFFF" strokeWidth="4" />

                {/* Hospital Circle roundabout */}
                <circle cx="448" cy="255" r="22" fill="#E2E8F0" stroke="#FFFFFF" strokeWidth="4" />

                {/* District & street labels placed cleanly in margin zones */}
                <text x="292" y="198" fill="#475569" fontSize="10.5" fontWeight="600">
                  Main St & 4th Ave
                </text>
                <text x="34" y="456" fill="#1E40AF" fontSize="12" fontWeight="700">
                  PU Campus · Ward 4
                </text>
                <text x="34" y="471" fill="#3B82F6" fontSize="10">
                  University Blvd Corridor
                </text>
                <text x="646" y="464" fill="#475569" fontSize="10.5" fontWeight="600">
                  Maple Ave · Ward 3
                </text>
                <text x="415" y="294" fill="#475569" fontSize="10" fontWeight="600">
                  Hospital Circle
                </text>
                <text x="36" y="42" fill="#64748B" fontSize="11" fontWeight="600">
                  Ward 5 · West
                </text>
                <text x="688" y="42" fill="#64748B" fontSize="11" fontWeight="600">
                  Ward 1 · North
                </text>
                <text x="285" y="42" fill="#64748B" fontSize="11" fontWeight="600">
                  Ward 2 · Central
                </text>
              </svg>

              {/* Complaint Pins */}
              {visibleComplaints.map((c) => {
                const isSelected = selectedComplaint?.id === c.id;
                const pos = pinPositions.get(c.id) ?? c.coordinates;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setSelectedId(c.id)}
                    aria-label={`${c.id}: ${c.summaryTitle} (${c.urgency})`}
                    aria-pressed={isSelected}
                    style={{
                      left: `${pos.x}%`,
                      top: `${pos.y}%`,
                    }}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 min-w-[32px] min-h-[32px] px-2 py-0.5 rounded-full border-2 shadow-md flex items-center justify-center gap-1 text-[10.5px] font-mono font-bold transition-transform ${getPinStyle(
                      c,
                      isSelected,
                    )}`}
                  >
                    {c.safetyFlag && c.status !== 'Resolved' ? (
                      <AlertTriangle className="w-3 h-3 shrink-0" aria-hidden="true" />
                    ) : (
                      <MapPin className="w-3 h-3 shrink-0" aria-hidden="true" />
                    )}
                    <span className="hidden sm:inline">
                      {c.id.replace('CR-2026-', '#')}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between">
          {selectedComplaint ? (
            <div className="space-y-4">
              <div>
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                  <span className="font-mono font-semibold text-slate-900 tabular-nums">
                    {selectedComplaint.id}
                  </span>
                  <span>{formatRelativeTime(selectedComplaint.createdAt)}</span>
                </div>
                <h2 className="mt-1 text-base font-bold text-slate-900 leading-snug">
                  {selectedComplaint.summaryTitle}
                </h2>
                <div className="mt-1.5 flex flex-wrap items-center gap-2">
                  <UrgencyLabel urgency={selectedComplaint.urgency} />
                  <span className="text-slate-300" aria-hidden="true">·</span>
                  <StatusLabel status={selectedComplaint.status} />
                  {selectedComplaint.safetyFlag && (
                    <>
                      <span className="text-slate-300" aria-hidden="true">·</span>
                      <SafetyMarker reason={selectedComplaint.safetyReason} />
                    </>
                  )}
                </div>
              </div>

              {selectedComplaint.photoUrl && (
                <EvidencePhoto
                  src={selectedComplaint.photoUrl}
                  alt={selectedComplaint.summaryTitle}
                  className="w-full h-40"
                />
              )}

              {selectedComplaint.safetyFlag && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-900 flex items-start gap-2">
                  <ShieldAlert className="w-4 h-4 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{selectedComplaint.safetyReason}</span>
                </div>
              )}

              <p className="text-xs text-slate-600 leading-relaxed">
                {selectedComplaint.description}
              </p>

              <div className="space-y-1.5 text-xs border-t border-slate-100 pt-3">
                <div className="flex items-start gap-1.5 text-slate-700">
                  <MapPin className="w-3.5 h-3.5 text-blue-700 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    {selectedComplaint.locationText} ({selectedComplaint.ward})
                  </span>
                </div>
                <div className="flex items-center gap-1.5 text-slate-700">
                  <Building2 className="w-3.5 h-3.5 text-slate-500 shrink-0" aria-hidden="true" />
                  <span>{selectedComplaint.department}</span>
                </div>
              </div>
            </div>
          ) : (
            <div className="py-10 text-center text-xs text-slate-500">
              No complaints match the selected map filters.
            </div>
          )}

          {selectedComplaint && (
            <button
              type="button"
              onClick={() => onInspectComplaint(selectedComplaint)}
              className="mt-5 w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold transition-colors"
            >
              Inspect & Update Ticket
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

import { useEffect, useMemo, useState } from 'react';
import { ClipboardList, LayoutGrid, MapPin, PlusCircle } from 'lucide-react';
import type {
  Complaint,
  ComplaintFilters,
  ComplaintStatus,
} from './types/complaint';
import { computeKpiMetrics, filterComplaints } from './utils/triageLogic';
import { TriageDashboardView } from './components/TriageDashboardView';
import { SubmitComplaintView } from './components/SubmitComplaintView';
import { InteractiveMapView } from './components/InteractiveMapView';
import { StatusTrackerView } from './components/StatusTrackerView';
import { ComplaintDetailDrawer } from './components/ComplaintDetailDrawer';

type ActiveTab = 'dashboard' | 'submit' | 'map' | 'track';

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [filters, setFilters] = useState<ComplaintFilters>({
    search: '',
    status: 'All',
    urgency: 'All',
    category: 'All',
    safetyOnly: false,
  });

  const [inspectedComplaintId, setInspectedComplaintId] = useState<string | null>(
    null,
  );
  const [trackedTicketId, setTrackedTicketId] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const viewParam = params.get('view');
    if (
      viewParam === 'submit' ||
      viewParam === 'map' ||
      viewParam === 'track' ||
      viewParam === 'dashboard'
    ) {
      setActiveTab(viewParam);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function fetchComplaints() {
      setLoading(true);
      setLoadError(null);
      try {
        const res = await fetch('/api/complaints');
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'Failed to load complaints.');
        }
        if (!cancelled) {
          setComplaints(data.complaints ?? []);
        }
      } catch (err) {
        if (!cancelled) {
          setLoadError(
            err instanceof Error
              ? err.message
              : 'Could not load complaint records.',
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }
    fetchComplaints();
    return () => {
      cancelled = true;
    };
  }, []);

  const metrics = useMemo(() => computeKpiMetrics(complaints), [complaints]);

  const filteredComplaints = useMemo(
    () => filterComplaints(complaints, filters),
    [complaints, filters],
  );

  const inspectedComplaint = useMemo(
    () => complaints.find((c) => c.id === inspectedComplaintId) ?? null,
    [complaints, inspectedComplaintId],
  );

  const handleUpdateComplaint = async (
    id: string,
    patch: { status?: ComplaintStatus; staffResponse?: string },
  ) => {
    const res = await fetch(`/api/complaints/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Failed to update ticket.');
    }
    const updated: Complaint = data.complaint;
    setComplaints((prev) =>
      prev.map((c) => (c.id === updated.id ? updated : c)),
    );
  };

  const handleComplaintCreated = (created: Complaint) => {
    setComplaints((prev) => [created, ...prev]);
  };

  const handleTrackTicket = (ticketId: string) => {
    setTrackedTicketId(ticketId);
    setActiveTab('track');
  };

  const navItems: Array<{ id: ActiveTab; label: string }> = [
    { id: 'dashboard', label: 'Dashboard' },
    { id: 'submit', label: 'Submit Complaint' },
    { id: 'map', label: 'Map View' },
    { id: 'track', label: 'Track Status' },
  ];

  return (
    <div className="min-h-screen bg-[#F6F8FB] text-slate-900 flex flex-col">
      {/* Desktop & Mobile Top Header (3-zone contract) */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200/90">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setActiveTab('dashboard')}
            className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 text-left"
          >
            CivicResolve AI
          </button>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-6 text-sm font-medium"
          >
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`py-1 whitespace-nowrap shrink-0 border-b-2 transition-colors ${
                    isActive
                      ? 'border-blue-700 text-slate-900 font-semibold'
                      : 'border-transparent text-slate-600 hover:text-slate-900 hover:border-slate-300'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('submit')}
              className="min-h-[38px] px-4 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Report Issue
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 pb-24 md:pb-10">
        {loadError && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            {loadError}
          </div>
        )}

        {activeTab === 'dashboard' && (
          <TriageDashboardView
            complaints={complaints}
            filteredComplaints={filteredComplaints}
            metrics={metrics}
            filters={filters}
            loading={loading}
            onFiltersChange={setFilters}
            onSelectComplaint={(c) => setInspectedComplaintId(c.id)}
            onOpenMap={() => setActiveTab('map')}
            onOpenTrack={() => setActiveTab('track')}
          />
        )}

        {activeTab === 'submit' && (
          <SubmitComplaintView
            onComplaintCreated={handleComplaintCreated}
            onTrackTicket={handleTrackTicket}
            onInspectExistingTicket={(id) => setInspectedComplaintId(id)}
          />
        )}

        {activeTab === 'map' && (
          <InteractiveMapView
            complaints={complaints}
            onInspectComplaint={(c) => setInspectedComplaintId(c.id)}
          />
        )}

        {activeTab === 'track' && (
          <StatusTrackerView
            complaints={complaints}
            initialTicketId={trackedTicketId}
          />
        )}
      </main>

      {/* Mobile Fixed Bottom Tab Bar (<= 15% mobile viewport cap: 64px / 844px = 7.5%) */}
      <nav
        aria-label="Mobile bottom navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-white/95 backdrop-blur-md border-t border-slate-200 grid grid-cols-4 items-center"
      >
        <button
          type="button"
          onClick={() => setActiveTab('dashboard')}
          className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
            activeTab === 'dashboard' ? 'text-blue-700 font-semibold' : 'text-slate-600'
          }`}
        >
          <LayoutGrid className="w-5 h-5" aria-hidden="true" />
          <span>Triage</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('map')}
          className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
            activeTab === 'map' ? 'text-blue-700 font-semibold' : 'text-slate-600'
          }`}
        >
          <MapPin className="w-5 h-5" aria-hidden="true" />
          <span>Map</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('submit')}
          className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
            activeTab === 'submit' ? 'text-blue-700 font-semibold' : 'text-slate-600'
          }`}
        >
          <PlusCircle className="w-5 h-5" aria-hidden="true" />
          <span>Submit</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('track')}
          className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
            activeTab === 'track' ? 'text-blue-700 font-semibold' : 'text-slate-600'
          }`}
        >
          <ClipboardList className="w-5 h-5" aria-hidden="true" />
          <span>Track</span>
        </button>
      </nav>

      <ComplaintDetailDrawer
        complaint={inspectedComplaint}
        onClose={() => setInspectedComplaintId(null)}
        onUpdateComplaint={handleUpdateComplaint}
        onSelectComplaintById={(id) => setInspectedComplaintId(id)}
      />
    </div>
  );
}

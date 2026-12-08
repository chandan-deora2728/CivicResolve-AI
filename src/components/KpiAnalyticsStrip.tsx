import type { ComplaintCategory, KpiMetrics } from '../types/complaint';
import { ALL_CATEGORIES } from '../utils/triageLogic';

interface KpiAnalyticsStripProps {
  metrics: KpiMetrics;
  activeCategory: 'All' | ComplaintCategory;
  onSelectCategory: (category: 'All' | ComplaintCategory) => void;
}

export function KpiAnalyticsStrip({
  metrics,
  activeCategory,
  onSelectCategory,
}: KpiAnalyticsStripProps) {
  const maxCategoryCount = Math.max(
    1,
    ...ALL_CATEGORIES.map((cat) => metrics.categoryCounts[cat] ?? 0),
  );

  const maxDeptTotal = Math.max(
    1,
    ...metrics.departmentWorkload.map((d) => d.open + d.resolved),
  );

  return (
    <section aria-label="Operations KPI Analytics" className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5">
          <div className="text-xs font-medium text-slate-500">Open Tickets</div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums font-mono tracking-tight">
              {metrics.openCount}
            </span>
            <span className="text-xs text-slate-500 tabular-nums">
              of {metrics.totalCount} total
            </span>
          </div>
          <div className="mt-2 text-xs text-slate-600">
            {metrics.resolvedCount} resolved ({metrics.slaCompliancePct}% within SLA)
          </div>
        </div>

        <div className="bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5">
          <div className="text-xs font-medium text-slate-500">
            Active Safety Hazards
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="text-2xl sm:text-3xl font-bold text-red-700 tabular-nums font-mono tracking-tight">
              {metrics.safetyFlagCount}
            </span>
            <span className="text-xs text-red-700 font-medium tabular-nums">
              {metrics.criticalCount} critical
            </span>
          </div>
          <div className="mt-2 text-xs text-slate-600">
            4-hour emergency dispatch target
          </div>
        </div>

        <div className="bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5">
          <div className="text-xs font-medium text-slate-500">
            Avg Resolution Time
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums font-mono tracking-tight">
              {metrics.avgResolutionHours}h
            </span>
            <span className="text-xs text-emerald-700 font-medium">
              On target
            </span>
          </div>
          <div className="mt-2 text-xs text-slate-600">
            Measured across verified closures
          </div>
        </div>

        <div className="bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5">
          <div className="text-xs font-medium text-slate-500">
            Duplicate Clustering
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums font-mono tracking-tight">
              {metrics.duplicateRatePct}%
            </span>
            <span className="text-xs text-slate-500 tabular-nums">
              {metrics.duplicateCount} linked
            </span>
          </div>
          <div className="mt-2 text-xs text-slate-600">
            Auto-merged repeat ward reports
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between gap-4 mb-3">
            <h2 className="text-sm font-semibold text-slate-900">
              Volume by Civic Category
            </h2>
            {activeCategory !== 'All' && (
              <button
                type="button"
                onClick={() => onSelectCategory('All')}
                className="text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap"
              >
                Clear filter
              </button>
            )}
          </div>
          <div className="space-y-2.5">
            {ALL_CATEGORIES.map((category) => {
              const count = metrics.categoryCounts[category] ?? 0;
              const widthPct = Math.round((count / maxCategoryCount) * 100);
              const isSelected = activeCategory === category;
              return (
                <button
                  key={category}
                  type="button"
                  onClick={() =>
                    onSelectCategory(isSelected ? 'All' : category)
                  }
                  className={`w-full text-left group rounded-lg px-2 py-1 -mx-2 transition-colors ${
                    isSelected ? 'bg-blue-50' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span
                      className={`font-medium ${
                        isSelected ? 'text-blue-800' : 'text-slate-700'
                      }`}
                    >
                      {category}
                    </span>
                    <span className="font-mono tabular-nums text-slate-600">
                      {count}
                    </span>
                  </div>
                  <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-200 ${
                        isSelected ? 'bg-blue-700' : 'bg-slate-800 group-hover:bg-blue-700'
                      }`}
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between gap-4 mb-3">
            <h2 className="text-sm font-semibold text-slate-900">
              Department Workload Distribution
            </h2>
            <span className="text-xs text-slate-500">
              Open vs. Resolved
            </span>
          </div>
          <div className="space-y-3">
            {metrics.departmentWorkload.slice(0, 6).map((item) => {
              const openPct = Math.round((item.open / maxDeptTotal) * 100);
              const resolvedPct = Math.round(
                (item.resolved / maxDeptTotal) * 100,
              );
              return (
                <div key={item.department}>
                  <div className="flex items-center justify-between text-xs mb-1 gap-2">
                    <span className="font-medium text-slate-700 truncate">
                      {item.department}
                    </span>
                    <span className="font-mono tabular-nums text-slate-600 shrink-0">
                      {item.open} open · {item.resolved} done
                    </span>
                  </div>
                  <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden flex">
                    {openPct > 0 && (
                      <div
                        className="h-full bg-blue-700"
                        style={{ width: `${openPct}%` }}
                      />
                    )}
                    {resolvedPct > 0 && (
                      <div
                        className="h-full bg-emerald-600"
                        style={{ width: `${resolvedPct}%` }}
                      />
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}

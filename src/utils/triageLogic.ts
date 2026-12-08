import type {
  Complaint,
  ComplaintCategory,
  ComplaintFilters,
  ComplaintStatus,
  DuplicateMatch,
  KpiMetrics,
  UrgencyLevel,
} from '../types/complaint.ts';

export const ALL_CATEGORIES: ComplaintCategory[] = [
  'Roads & Potholes',
  'Water & Drainage',
  'Streetlights & Power',
  'Waste & Sanitation',
  'Public Safety & Hazards',
  'Parks & Trees',
];

export const ALL_URGENCIES: UrgencyLevel[] = ['Critical', 'High', 'Medium', 'Low'];

export const ALL_STATUSES: ComplaintStatus[] = [
  'Submitted',
  'Triaged',
  'Dispatched',
  'Resolved',
];

export const CATEGORY_TO_DEPARTMENT: Record<ComplaintCategory, string> = {
  'Roads & Potholes': 'Public Works & Roads',
  'Water & Drainage': 'Water & Storm Drainage',
  'Streetlights & Power': 'Electrical & Street Lighting',
  'Waste & Sanitation': 'Solid Waste Management',
  'Public Safety & Hazards': 'Traffic & Public Safety',
  'Parks & Trees': 'Urban Forestry & Parks',
};

export const URGENCY_SLA_HOURS: Record<UrgencyLevel, number> = {
  Critical: 4,
  High: 12,
  Medium: 48,
  Low: 96,
};

const URGENCY_RANK: Record<UrgencyLevel, number> = {
  Critical: 0,
  High: 1,
  Medium: 2,
  Low: 3,
};

export function computeKpiMetrics(complaints: Complaint[]): KpiMetrics {
  const categoryCounts: Record<ComplaintCategory, number> = {
    'Roads & Potholes': 0,
    'Water & Drainage': 0,
    'Streetlights & Power': 0,
    'Waste & Sanitation': 0,
    'Public Safety & Hazards': 0,
    'Parks & Trees': 0,
  };

  const urgencyCounts: Record<UrgencyLevel, number> = {
    Critical: 0,
    High: 0,
    Medium: 0,
    Low: 0,
  };

  const deptMap = new Map<string, { open: number; resolved: number }>();

  let openCount = 0;
  let criticalCount = 0;
  let safetyFlagCount = 0;
  let resolvedCount = 0;
  let duplicateCount = 0;
  let totalResolutionHours = 0;
  let resolutionSamples = 0;
  let slaMetCount = 0;

  for (const c of complaints) {
    categoryCounts[c.category] = (categoryCounts[c.category] ?? 0) + 1;
    urgencyCounts[c.urgency] = (urgencyCounts[c.urgency] ?? 0) + 1;

    const deptStats = deptMap.get(c.department) ?? { open: 0, resolved: 0 };

    if (c.status === 'Resolved') {
      resolvedCount += 1;
      deptStats.resolved += 1;
      if (c.resolvedAt) {
        const diffMs =
          new Date(c.resolvedAt).getTime() - new Date(c.createdAt).getTime();
        if (Number.isFinite(diffMs) && diffMs >= 0) {
          const hours = diffMs / (1000 * 60 * 60);
          totalResolutionHours += hours;
          resolutionSamples += 1;
          if (hours <= c.slaTargetHours) {
            slaMetCount += 1;
          }
        }
      }
    } else {
      openCount += 1;
      deptStats.open += 1;
      if (c.urgency === 'Critical') {
        criticalCount += 1;
      }
      if (c.safetyFlag) {
        safetyFlagCount += 1;
      }
    }

    if (c.duplicateOfId) {
      duplicateCount += 1;
    }

    deptMap.set(c.department, deptStats);
  }

  const totalCount = complaints.length;
  const avgResolutionHours =
    resolutionSamples > 0
      ? Number((totalResolutionHours / resolutionSamples).toFixed(1))
      : 0;

  const duplicateRatePct =
    totalCount > 0 ? Math.round((duplicateCount / totalCount) * 100) : 0;

  const slaCompliancePct =
    resolutionSamples > 0
      ? Math.round((slaMetCount / resolutionSamples) * 100)
      : 100;

  const departmentWorkload = Array.from(deptMap.entries())
    .map(([department, counts]) => ({
      department,
      open: counts.open,
      resolved: counts.resolved,
    }))
    .sort((a, b) => b.open + b.resolved - (a.open + a.resolved));

  return {
    totalCount,
    openCount,
    criticalCount,
    safetyFlagCount,
    resolvedCount,
    avgResolutionHours,
    duplicateCount,
    duplicateRatePct,
    slaCompliancePct,
    categoryCounts,
    urgencyCounts,
    departmentWorkload,
  };
}

export function filterComplaints(
  complaints: Complaint[],
  filters: ComplaintFilters,
): Complaint[] {
  const query = filters.search.trim().toLowerCase();

  return complaints
    .filter((c) => {
      if (filters.status !== 'All' && c.status !== filters.status) {
        return false;
      }
      if (filters.urgency !== 'All' && c.urgency !== filters.urgency) {
        return false;
      }
      if (filters.category !== 'All' && c.category !== filters.category) {
        return false;
      }
      if (filters.safetyOnly && !c.safetyFlag) {
        return false;
      }
      if (query) {
        const haystack = [
          c.id,
          c.summaryTitle,
          c.description,
          c.locationText,
          c.landmark,
          c.ward,
          c.department,
          c.category,
          c.reporterName,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(query)) {
          return false;
        }
      }
      return true;
    })
    .sort((a, b) => {
      // Unresolved first, then safety hazards, then urgency rank, then newest
      const aResolved = a.status === 'Resolved' ? 1 : 0;
      const bResolved = b.status === 'Resolved' ? 1 : 0;
      if (aResolved !== bResolved) return aResolved - bResolved;

      if (a.safetyFlag !== b.safetyFlag) return a.safetyFlag ? -1 : 1;

      const rankDiff = URGENCY_RANK[a.urgency] - URGENCY_RANK[b.urgency];
      if (rankDiff !== 0) return rankDiff;

      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
}

function tokenizeKeywords(text: string): Set<string> {
  const stopWords = new Set([
    'the',
    'and',
    'near',
    'with',
    'from',
    'that',
    'this',
    'there',
    'here',
    'been',
    'have',
    'street',
    'road',
    'avenue',
    'sector',
    'ward',
    'please',
    'urgent',
    'issue',
  ]);
  const tokens = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 3 && !stopWords.has(t));
  return new Set(tokens);
}

export function findPotentialDuplicates(
  description: string,
  locationText: string,
  existingComplaints: Complaint[],
): DuplicateMatch {
  const activeComplaints = existingComplaints.filter(
    (c) => c.status !== 'Resolved',
  );
  if (!description.trim() || activeComplaints.length === 0) {
    return {
      isDuplicate: false,
      matchedComplaintId: null,
      similarityReason: null,
    };
  }

  const inputDescTokens = tokenizeKeywords(description);
  const inputLocTokens = tokenizeKeywords(locationText);

  let bestMatch: { id: string; score: number; reason: string } | null = null;

  for (const existing of activeComplaints) {
    const existingDescTokens = tokenizeKeywords(
      `${existing.summaryTitle} ${existing.description}`,
    );
    const existingLocTokens = tokenizeKeywords(
      `${existing.locationText} ${existing.landmark} ${existing.ward}`,
    );

    let descOverlap = 0;
    for (const token of inputDescTokens) {
      if (existingDescTokens.has(token)) descOverlap += 1;
    }

    let locOverlap = 0;
    for (const token of inputLocTokens) {
      if (existingLocTokens.has(token)) locOverlap += 1;
    }

    const descUnion = new Set([...inputDescTokens, ...existingDescTokens]).size;
    const jaccardDesc = descUnion > 0 ? descOverlap / descUnion : 0;

    // Require strong semantic + location overlap or high description overlap
    const combinedScore = jaccardDesc * 0.65 + (locOverlap > 0 ? Math.min(locOverlap * 0.2, 0.45) : 0);

    if (
      (locOverlap >= 1 && descOverlap >= 2 && combinedScore >= 0.32) ||
      jaccardDesc >= 0.45
    ) {
      if (!bestMatch || combinedScore > bestMatch.score) {
        bestMatch = {
          id: existing.id,
          score: combinedScore,
          reason:
            locOverlap >= 1
              ? `Matches active ticket ${existing.id} in ${existing.ward} (${existing.locationText}) with overlapping issue keywords.`
              : `High description overlap with active ticket ${existing.id} (${existing.summaryTitle}).`,
        };
      }
    }
  }

  if (bestMatch) {
    return {
      isDuplicate: true,
      matchedComplaintId: bestMatch.id,
      similarityReason: bestMatch.reason,
    };
  }

  return {
    isDuplicate: false,
    matchedComplaintId: null,
    similarityReason: null,
  };
}

export interface SubmissionValidationInput {
  description: string;
  locationText: string;
  reporterName: string;
  hasPhoto: boolean;
}

export interface SubmissionValidationErrors {
  description?: string;
  locationText?: string;
  reporterName?: string;
}

export function validateSubmission(
  input: SubmissionValidationInput,
): { valid: boolean; errors: SubmissionValidationErrors } {
  const errors: SubmissionValidationErrors = {};

  if (!input.description.trim() || input.description.trim().length < 10) {
    errors.description =
      'Please provide at least 10 characters describing the civic issue.';
  }

  if (!input.locationText.trim() || input.locationText.trim().length < 4) {
    errors.locationText =
      'Please enter a street address, intersection, or nearby landmark.';
  }

  if (!input.reporterName.trim()) {
    errors.reporterName = 'Please provide your name or initials for status updates.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function generateTicketId(existingComplaints: Complaint[]): string {
  let maxNum = 1040;
  for (const c of existingComplaints) {
    const match = /^CR-2026-(\d+)$/.exec(c.id);
    if (match) {
      const num = Number.parseInt(match[1], 10);
      if (num > maxNum) maxNum = num;
    }
  }
  return `CR-2026-${maxNum + 1}`;
}

export function formatRelativeTime(isoDate: string, nowMs = Date.now()): string {
  const diffMs = nowMs - new Date(isoDate).getTime();
  if (!Number.isFinite(diffMs) || diffMs < 0) return 'Just now';
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

export function normalizeDepartment(
  rawDepartment: string | undefined,
  category: ComplaintCategory,
): string {
  const canonical = Object.values(CATEGORY_TO_DEPARTMENT);
  if (!rawDepartment) return CATEGORY_TO_DEPARTMENT[category];
  const trimmed = rawDepartment.trim().toLowerCase();
  const exact = canonical.find((d) => d.toLowerCase() === trimmed);
  if (exact) return exact;
  if (trimmed.includes('electr') || trimmed.includes('light')) {
    return 'Electrical & Street Lighting';
  }
  if (trimmed.includes('road') || trimmed.includes('public works') || trimmed.includes('pothole')) {
    return 'Public Works & Roads';
  }
  if (trimmed.includes('water') || trimmed.includes('drain')) {
    return 'Water & Storm Drainage';
  }
  if (trimmed.includes('waste') || trimmed.includes('sanitation')) {
    return 'Solid Waste Management';
  }
  if (trimmed.includes('traffic') || trimmed.includes('safety')) {
    return 'Traffic & Public Safety';
  }
  if (trimmed.includes('park') || trimmed.includes('forest') || trimmed.includes('tree')) {
    return 'Urban Forestry & Parks';
  }
  return CATEGORY_TO_DEPARTMENT[category];
}

export function spreadOverlappingCoordinates(
  items: Complaint[],
): Map<string, { x: number; y: number }> {
  const placed: Array<{ id: string; x: number; y: number }> = [];
  const result = new Map<string, { x: number; y: number }>();

  for (const item of items) {
    let x = item.coordinates.x;
    let y = item.coordinates.y;

    let attempts = 0;
    while (
      attempts < 12 &&
      placed.some((p) => Math.hypot(p.x - x, p.y - y) < 7)
    ) {
      const angle = attempts * 1.15;
      const radius = 6.5 + Math.floor(attempts / 4) * 3.5;
      x = Math.min(92, Math.max(8, item.coordinates.x + Math.cos(angle) * radius));
      y = Math.min(90, Math.max(10, item.coordinates.y + Math.sin(angle) * radius));
      attempts += 1;
    }

    placed.push({ id: item.id, x, y });
    result.set(item.id, { x, y });
  }

  return result;
}

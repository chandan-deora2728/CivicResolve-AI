export type ComplaintCategory =
  | 'Roads & Potholes'
  | 'Water & Drainage'
  | 'Streetlights & Power'
  | 'Waste & Sanitation'
  | 'Public Safety & Hazards'
  | 'Parks & Trees';

export type UrgencyLevel = 'Critical' | 'High' | 'Medium' | 'Low';

export type ComplaintStatus =
  | 'Submitted'
  | 'Triaged'
  | 'Dispatched'
  | 'Resolved';

export type InputChannel = 'Text' | 'Voice' | 'Photo + Text';

export interface ExtractedLocation {
  address: string;
  landmark: string;
  ward: string;
  confidence: 'High' | 'Medium' | 'Low';
}

export interface DuplicateMatch {
  isDuplicate: boolean;
  matchedComplaintId: string | null;
  similarityReason: string | null;
}

export interface TimelineEvent {
  stage: ComplaintStatus;
  timestamp: string;
  actor: string;
  note: string;
}

export interface AiTriageResult {
  summaryTitle: string;
  category: ComplaintCategory;
  urgency: UrgencyLevel;
  safetyFlag: boolean;
  safetyReason: string | null;
  department: string;
  extractedLocation: ExtractedLocation;
  duplicateMatch: DuplicateMatch;
  suggestedResponse: string;
  slaTargetHours: number;
  aiConfidence: number;
}

export interface Complaint {
  id: string;
  summaryTitle: string;
  description: string;
  reporterName: string;
  reporterContact: string;
  channel: InputChannel;
  category: ComplaintCategory;
  urgency: UrgencyLevel;
  status: ComplaintStatus;
  safetyFlag: boolean;
  safetyReason: string | null;
  department: string;
  locationText: string;
  landmark: string;
  ward: string;
  coordinates: {
    x: number; // 0-100 percentage across city map width
    y: number; // 0-100 percentage across city map height
  };
  photoUrl: string | null;
  duplicateOfId: string | null;
  duplicateReason: string | null;
  suggestedResponse: string;
  staffResponse: string | null;
  slaTargetHours: number;
  createdAt: string;
  updatedAt: string;
  resolvedAt: string | null;
  timeline: TimelineEvent[];
}

export interface ComplaintFilters {
  search: string;
  status: 'All' | ComplaintStatus;
  urgency: 'All' | UrgencyLevel;
  category: 'All' | ComplaintCategory;
  safetyOnly: boolean;
}

export interface KpiMetrics {
  totalCount: number;
  openCount: number;
  criticalCount: number;
  safetyFlagCount: number;
  resolvedCount: number;
  avgResolutionHours: number;
  duplicateCount: number;
  duplicateRatePct: number;
  slaCompliancePct: number;
  categoryCounts: Record<ComplaintCategory, number>;
  urgencyCounts: Record<UrgencyLevel, number>;
  departmentWorkload: Array<{ department: string; open: number; resolved: number }>;
}

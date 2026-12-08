import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeKpiMetrics,
  filterComplaints,
  findPotentialDuplicates,
  generateTicketId,
  normalizeDepartment,
  spreadOverlappingCoordinates,
  validateSubmission,
} from './triageLogic';
import type { Complaint } from '../types/complaint';

const SAMPLE_COMPLAINTS: Complaint[] = [
  {
    id: 'CR-2026-1041',
    summaryTitle: 'Exposed streetlight wiring at Main & 4th',
    description: 'Leaning streetlight pole with live hanging electrical conduit near Main St crossing.',
    reporterName: 'Aarav Patel',
    reporterContact: 'aarav.p@example.com',
    channel: 'Photo + Text',
    category: 'Streetlights & Power',
    urgency: 'Critical',
    status: 'Dispatched',
    safetyFlag: true,
    safetyReason: 'Exposed electrical cables near pedestrian crosswalk',
    department: 'Electrical & Street Lighting',
    locationText: 'Main St & 4th Ave',
    landmark: 'City Pizza Corner',
    ward: 'Ward 2 · Central',
    coordinates: { x: 46, y: 38 },
    photoUrl: null,
    duplicateOfId: null,
    duplicateReason: null,
    suggestedResponse: 'Emergency electrical crew dispatched.',
    staffResponse: 'Crew #E-4 dispatched with barricade.',
    slaTargetHours: 4,
    createdAt: '2026-12-08T01:00:00.000Z',
    updatedAt: '2026-12-08T01:20:00.000Z',
    resolvedAt: null,
    timeline: [],
  },
  {
    id: 'CR-2026-1042',
    summaryTitle: 'Deep bus lane pothole on University Blvd',
    description: 'Large water-filled pothole in bus lane causing vehicles to swerve.',
    reporterName: 'Meera Nair',
    reporterContact: 'meera.n@example.com',
    channel: 'Text',
    category: 'Roads & Potholes',
    urgency: 'High',
    status: 'Triaged',
    safetyFlag: false,
    safetyReason: null,
    department: 'Public Works & Roads',
    locationText: '420 University Blvd',
    landmark: 'PU Gate 2 Bus Stop',
    ward: 'Ward 4 · Campus',
    coordinates: { x: 28, y: 55 },
    photoUrl: null,
    duplicateOfId: null,
    duplicateReason: null,
    suggestedResponse: 'Road repair team scheduled.',
    staffResponse: null,
    slaTargetHours: 12,
    createdAt: '2026-12-08T02:00:00.000Z',
    updatedAt: '2026-12-08T02:05:00.000Z',
    resolvedAt: null,
    timeline: [],
  },
  {
    id: 'CR-2026-1043',
    summaryTitle: 'Overflowing waste bins near Oak Park',
    description: 'Bins overflowing and debris bags left along brick wall.',
    reporterName: 'Kabir Shah',
    reporterContact: 'kabir.s@example.com',
    channel: 'Voice',
    category: 'Waste & Sanitation',
    urgency: 'Medium',
    status: 'Resolved',
    safetyFlag: false,
    safetyReason: null,
    department: 'Solid Waste Management',
    locationText: '18 Oak Park Lane',
    landmark: 'North Playground Wall',
    ward: 'Ward 1 · North',
    coordinates: { x: 64, y: 24 },
    photoUrl: null,
    duplicateOfId: 'CR-2026-1039',
    duplicateReason: 'Clustered with existing waste report in Ward 1.',
    suggestedResponse: 'Sanitation truck cleared the bins.',
    staffResponse: 'Cleared and sanitized at 06:00.',
    slaTargetHours: 48,
    createdAt: '2026-12-07T18:00:00.000Z',
    updatedAt: '2026-12-08T00:00:00.000Z',
    resolvedAt: '2026-12-08T00:00:00.000Z',
    timeline: [],
  },
];

test('computeKpiMetrics accurately tallies open, critical, safety, and resolution SLA', () => {
  const metrics = computeKpiMetrics(SAMPLE_COMPLAINTS);
  assert.equal(metrics.totalCount, 3);
  assert.equal(metrics.openCount, 2);
  assert.equal(metrics.criticalCount, 1);
  assert.equal(metrics.safetyFlagCount, 1);
  assert.equal(metrics.resolvedCount, 1);
  assert.equal(metrics.avgResolutionHours, 6);
  assert.equal(metrics.duplicateCount, 1);
  assert.equal(metrics.duplicateRatePct, 33);
  assert.equal(metrics.slaCompliancePct, 100);
});

test('filterComplaints filters by safetyOnly, status, and search query and sorts by safety/urgency', () => {
  const all = filterComplaints(SAMPLE_COMPLAINTS, {
    search: '',
    status: 'All',
    urgency: 'All',
    category: 'All',
    safetyOnly: false,
  });
  assert.equal(all[0].id, 'CR-2026-1041');
  assert.equal(all[2].status, 'Resolved');

  const safety = filterComplaints(SAMPLE_COMPLAINTS, {
    search: '',
    status: 'All',
    urgency: 'All',
    category: 'All',
    safetyOnly: true,
  });
  assert.equal(safety.length, 1);
  assert.equal(safety[0].id, 'CR-2026-1041');

  const searchPothole = filterComplaints(SAMPLE_COMPLAINTS, {
    search: 'University',
    status: 'All',
    urgency: 'All',
    category: 'All',
    safetyOnly: false,
  });
  assert.equal(searchPothole.length, 1);
  assert.equal(searchPothole[0].id, 'CR-2026-1042');
});

test('findPotentialDuplicates detects matching active complaint in same location', () => {
  const dup = findPotentialDuplicates(
    'Huge pothole filled with water in bus lane near University Blvd stop',
    'University Blvd Gate 2',
    SAMPLE_COMPLAINTS,
  );
  assert.equal(dup.isDuplicate, true);
  assert.equal(dup.matchedComplaintId, 'CR-2026-1042');

  const unique = findPotentialDuplicates(
    'Fallen oak branch blocking bicycle path near Riverside Bridge',
    'Riverside Bridge East',
    SAMPLE_COMPLAINTS,
  );
  assert.equal(unique.isDuplicate, false);
  assert.equal(unique.matchedComplaintId, null);
});

test('validateSubmission rejects incomplete fields and accepts valid input', () => {
  const invalid = validateSubmission({
    description: 'short',
    locationText: 'ab',
    reporterName: '',
    hasPhoto: false,
  });
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.description);
  assert.ok(invalid.errors.locationText);
  assert.ok(invalid.errors.reporterName);

  const valid = validateSubmission({
    description: 'Streetlight pole leaning at 45 degrees with exposed wires',
    locationText: 'Main St & 4th Ave',
    reporterName: 'Rohan Sharma',
    hasPhoto: true,
  });
  assert.equal(valid.valid, true);
});

test('generateTicketId increments past highest existing ID', () => {
  assert.equal(generateTicketId(SAMPLE_COMPLAINTS), 'CR-2026-1044');
  assert.equal(generateTicketId([]), 'CR-2026-1041');
});

test('normalizeDepartment maps AI department variations to canonical names', () => {
  assert.equal(
    normalizeDepartment('Electrical & Streetlight Maintenance', 'Streetlights & Power'),
    'Electrical & Street Lighting',
  );
  assert.equal(
    normalizeDepartment(undefined, 'Water & Drainage'),
    'Water & Storm Drainage',
  );
});

test('spreadOverlappingCoordinates separates colocated pins cleanly', () => {
  const colocated: Complaint[] = [
    { ...SAMPLE_COMPLAINTS[0], id: 'CR-1', coordinates: { x: 30, y: 50 } },
    { ...SAMPLE_COMPLAINTS[1], id: 'CR-2', coordinates: { x: 30, y: 51 } },
    { ...SAMPLE_COMPLAINTS[2], id: 'CR-3', coordinates: { x: 31, y: 50 } },
  ];
  const spread = spreadOverlappingCoordinates(colocated);
  const p1 = spread.get('CR-1')!;
  const p2 = spread.get('CR-2')!;
  const p3 = spread.get('CR-3')!;
  assert.ok(Math.hypot(p1.x - p2.x, p1.y - p2.y) >= 6);
  assert.ok(Math.hypot(p1.x - p3.x, p1.y - p3.y) >= 6);
  assert.ok(Math.hypot(p2.x - p3.x, p2.y - p3.y) >= 6);
});

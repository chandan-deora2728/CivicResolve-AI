import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { SEED_COMPLAINTS } from './src/data/seedComplaints.ts';
import {
  ALL_CATEGORIES,
  ALL_URGENCIES,
  CATEGORY_TO_DEPARTMENT,
  URGENCY_SLA_HOURS,
  findPotentialDuplicates,
  generateTicketId,
  normalizeDepartment,
} from './src/utils/triageLogic.ts';
import type {
  AiTriageResult,
  Complaint,
  ComplaintCategory,
  ComplaintStatus,
  InputChannel,
  UrgencyLevel,
} from './src/types/complaint.ts';

const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = path.resolve(process.cwd(), '.data');
const DATA_FILE = path.join(DATA_DIR, 'complaints.json');

function ensureStore(): Complaint[] {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(DATA_FILE)) {
      fs.writeFileSync(DATA_FILE, JSON.stringify(SEED_COMPLAINTS, null, 2), 'utf-8');
      return structuredClone(SEED_COMPLAINTS);
    }
    const raw = fs.readFileSync(DATA_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed as Complaint[];
    }
    fs.writeFileSync(DATA_FILE, JSON.stringify(SEED_COMPLAINTS, null, 2), 'utf-8');
  } catch {
    // Fall back to in-memory store if filesystem is read-only
  }
  return structuredClone(SEED_COMPLAINTS);
}

function saveStore(complaints: Complaint[]): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(DATA_FILE, JSON.stringify(complaints, null, 2), 'utf-8');
  } catch {
    // Ignore write failure on read-only filesystems
  }
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '12mb' }));

  let complaints: Complaint[] = ensureStore();

  // List all complaints
  app.get('/api/complaints', (_req, res) => {
    res.json({ complaints });
  });

  // Lookup single complaint by ID
  app.get('/api/complaints/:id', (req, res) => {
    const found = complaints.find(
      (c) => c.id.toLowerCase() === req.params.id.trim().toLowerCase(),
    );
    if (!found) {
      res.status(404).json({ error: `Ticket ${req.params.id} not found.` });
      return;
    }
    res.json({ complaint: found });
  });

  // AI-powered classification using Gemini (@google/genai)
  app.post('/api/triage', async (req, res) => {
    const { description, locationHint, photoBase64, photoMimeType } = req.body as {
      description?: string;
      locationHint?: string;
      photoBase64?: string;
      photoMimeType?: string;
    };

    if ((!description || !description.trim()) && !photoBase64) {
      res.status(400).json({
        error: 'Please enter a complaint description or attach a photo for AI triage.',
      });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'Gemini AI service is not configured on this server. Set GEMINI_API_KEY in Secrets to enable live AI classification, or complete the fields manually below.',
      });
      return;
    }

    const activeSnapshot = complaints
      .filter((c) => c.status !== 'Resolved')
      .slice(0, 20)
      .map((c) => ({
        id: c.id,
        summaryTitle: c.summaryTitle,
        category: c.category,
        locationText: c.locationText,
        landmark: c.landmark,
        ward: c.ward,
      }));

    const localDupHint = findPotentialDuplicates(
      description ?? '',
      locationHint ?? '',
      complaints,
    );

    const promptText = [
      'Analyze this citizen civic complaint and output a structured municipal triage classification.',
      `Citizen Description: ${description?.trim() || 'No text description provided (inspect attached photo).'}`,
      `Citizen Location Hint: ${locationHint?.trim() || 'Not specified'}`,
      `Allowed Categories: ${ALL_CATEGORIES.join(' | ')}`,
      `Allowed Urgencies: ${ALL_URGENCIES.join(' | ')}`,
      `Active Unresolved Complaints in City System (check for semantic + location duplicates): ${JSON.stringify(activeSnapshot)}`,
      localDupHint.isDuplicate
        ? `Pre-check heuristic flagged potential similarity with ${localDupHint.matchedComplaintId}. Confirm or reject based on actual semantic meaning.`
        : 'Verify whether this matches any active ticket above.',
      'Guidelines:',
      '- Set safetyFlag=true ONLY if there is an immediate public safety risk (live/downed wires, open manhole, deep roadway collapse, gas/fire, broken hospital/school crossing signal, severe flooding).',
      '- Extract street/intersection, landmark, and Ward (e.g., Ward 1 · North, Ward 2 · Central, Ward 3 · Riverside, Ward 4 · Campus, Ward 5 · West) from text/photo.',
      '- Draft a polite, concrete, municipal-grade suggestedResponse mentioning the routed department and realistic SLA.',
    ].join('\n');

    const parts: Array<
      | { text: string }
      | { inlineData: { mimeType: string; data: string } }
    > = [{ text: promptText }];

    if (photoBase64 && photoMimeType) {
      const cleanBase64 = photoBase64.includes(',')
        ? photoBase64.split(',')[1]
        : photoBase64;
      parts.unshift({
        inlineData: {
          mimeType: photoMimeType,
          data: cleanBase64,
        },
      });
    }

    let lastError: unknown = null;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const response = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: { parts },
          config: {
            systemInstruction:
              'You are CivicResolve AI, a municipal 311 operations triage classifier. Be concise, accurate, safety-first, and strictly adhere to the JSON schema.',
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                summaryTitle: {
                  type: Type.STRING,
                  description: 'Concise 5 to 9 word formal ticket headline.',
                },
                category: {
                  type: Type.STRING,
                  description:
                    'Exact match from allowed categories: Roads & Potholes, Water & Drainage, Streetlights & Power, Waste & Sanitation, Public Safety & Hazards, Parks & Trees.',
                },
                urgency: {
                  type: Type.STRING,
                  description: 'Exact match: Critical, High, Medium, or Low.',
                },
                safetyFlag: {
                  type: Type.BOOLEAN,
                  description: 'True if immediate life/safety hazard exists.',
                },
                safetyReason: {
                  type: Type.STRING,
                  description:
                    'Short explanation of hazard if safetyFlag is true, otherwise empty string.',
                },
                department: {
                  type: Type.STRING,
                  description: 'Assigned municipal department name.',
                },
                extractedLocation: {
                  type: Type.OBJECT,
                  properties: {
                    address: { type: Type.STRING },
                    landmark: { type: Type.STRING },
                    ward: { type: Type.STRING },
                    confidence: {
                      type: Type.STRING,
                      description: 'High, Medium, or Low.',
                    },
                  },
                  required: ['address', 'landmark', 'ward', 'confidence'],
                },
                duplicateMatch: {
                  type: Type.OBJECT,
                  properties: {
                    isDuplicate: { type: Type.BOOLEAN },
                    matchedComplaintId: {
                      type: Type.STRING,
                      description: 'Existing complaint ID or empty string.',
                    },
                    similarityReason: {
                      type: Type.STRING,
                      description: 'Explanation if duplicate, else empty string.',
                    },
                  },
                  required: [
                    'isDuplicate',
                    'matchedComplaintId',
                    'similarityReason',
                  ],
                },
                suggestedResponse: {
                  type: Type.STRING,
                  description:
                    'Actionable 2-sentence citizen acknowledgement from city operations.',
                },
                aiConfidence: {
                  type: Type.NUMBER,
                  description: 'Confidence score between 0.5 and 0.99.',
                },
              },
              required: [
                'summaryTitle',
                'category',
                'urgency',
                'safetyFlag',
                'safetyReason',
                'department',
                'extractedLocation',
                'duplicateMatch',
                'suggestedResponse',
                'aiConfidence',
              ],
            },
          },
        });

        const rawJson = (response.text ?? '').trim();
        if (!rawJson) {
          throw new Error('Empty response returned from Gemini API.');
        }

        const parsed = JSON.parse(rawJson);

        const validCategory: ComplaintCategory = ALL_CATEGORIES.includes(
          parsed.category,
        )
          ? parsed.category
          : 'Public Safety & Hazards';

        const validUrgency: UrgencyLevel = ALL_URGENCIES.includes(parsed.urgency)
          ? parsed.urgency
          : 'Medium';

        const result: AiTriageResult = {
          summaryTitle: parsed.summaryTitle || 'Citizen Civic Issue Report',
          category: validCategory,
          urgency: validUrgency,
          safetyFlag: Boolean(parsed.safetyFlag),
          safetyReason: parsed.safetyFlag
            ? parsed.safetyReason || 'Potential public safety hazard identified.'
            : null,
          department: normalizeDepartment(parsed.department, validCategory),
          extractedLocation: {
            address:
              parsed.extractedLocation?.address ||
              locationHint?.trim() ||
              'Location pending verification',
            landmark: parsed.extractedLocation?.landmark || 'Nearby street zone',
            ward: parsed.extractedLocation?.ward || 'Ward 2 · Central',
            confidence: ['High', 'Medium', 'Low'].includes(
              parsed.extractedLocation?.confidence,
            )
              ? parsed.extractedLocation.confidence
              : 'Medium',
          },
          duplicateMatch: {
            isDuplicate: Boolean(
              parsed.duplicateMatch?.isDuplicate &&
                parsed.duplicateMatch?.matchedComplaintId,
            ),
            matchedComplaintId:
              parsed.duplicateMatch?.isDuplicate &&
              parsed.duplicateMatch?.matchedComplaintId
                ? parsed.duplicateMatch.matchedComplaintId
                : null,
            similarityReason:
              parsed.duplicateMatch?.isDuplicate &&
              parsed.duplicateMatch?.similarityReason
                ? parsed.duplicateMatch.similarityReason
                : null,
          },
          suggestedResponse:
            parsed.suggestedResponse ||
            `Thank you for your report. It has been routed to ${CATEGORY_TO_DEPARTMENT[validCategory]}.`,
          slaTargetHours: URGENCY_SLA_HOURS[validUrgency],
          aiConfidence:
            typeof parsed.aiConfidence === 'number'
              ? Math.min(0.99, Math.max(0.5, parsed.aiConfidence))
              : 0.91,
        };

        res.json({ triage: result });
        return;
      } catch (err) {
        lastError = err;
        if (attempt === 0) {
          await new Promise((r) => setTimeout(r, 400));
        }
      }
    }

    const message =
      lastError instanceof Error
        ? lastError.message
        : 'Failed to classify complaint with Gemini AI.';
    res.status(502).json({ error: message });
  });

  // Create a new complaint
  app.post('/api/complaints', (req, res) => {
    const body = req.body as {
      summaryTitle?: string;
      description?: string;
      reporterName?: string;
      reporterContact?: string;
      channel?: InputChannel;
      category?: ComplaintCategory;
      urgency?: UrgencyLevel;
      safetyFlag?: boolean;
      safetyReason?: string | null;
      department?: string;
      locationText?: string;
      landmark?: string;
      ward?: string;
      coordinates?: { x: number; y: number };
      photoUrl?: string | null;
      duplicateOfId?: string | null;
      duplicateReason?: string | null;
      suggestedResponse?: string;
      aiTriaged?: boolean;
    };

    if (!body.description?.trim() || !body.locationText?.trim() || !body.reporterName?.trim()) {
      res.status(400).json({
        error: 'Description, location, and reporter name are required.',
      });
      return;
    }

    const now = new Date().toISOString();
    const category: ComplaintCategory = ALL_CATEGORIES.includes(
      body.category as ComplaintCategory,
    )
      ? (body.category as ComplaintCategory)
      : 'Roads & Potholes';
    const urgency: UrgencyLevel = ALL_URGENCIES.includes(
      body.urgency as UrgencyLevel,
    )
      ? (body.urgency as UrgencyLevel)
      : 'Medium';

    const newId = generateTicketId(complaints);
    const isAiTriaged = Boolean(body.aiTriaged);

    const timeline: Complaint['timeline'] = [
      {
        stage: 'Submitted',
        timestamp: now,
        actor: `${body.reporterName.trim()} (${body.channel || 'Text'})`,
        note: 'Complaint submitted via CivicResolve portal.',
      },
    ];

    if (isAiTriaged) {
      timeline.push({
        stage: 'Triaged',
        timestamp: now,
        actor: 'CivicResolve AI',
        note: `Classified as ${category} (${urgency})${
          body.safetyFlag ? ' with Safety Hazard Flag' : ''
        }. Routed to ${body.department || CATEGORY_TO_DEPARTMENT[category]}.`,
      });
    }

    const newComplaint: Complaint = {
      id: newId,
      summaryTitle:
        body.summaryTitle?.trim() ||
        body.description.trim().slice(0, 64) + (body.description.trim().length > 64 ? '...' : ''),
      description: body.description.trim(),
      reporterName: body.reporterName.trim(),
      reporterContact: body.reporterContact?.trim() || 'citizen@civicmail.org',
      channel: body.channel || (body.photoUrl ? 'Photo + Text' : 'Text'),
      category,
      urgency,
      status: isAiTriaged ? 'Triaged' : 'Submitted',
      safetyFlag: Boolean(body.safetyFlag),
      safetyReason: body.safetyFlag ? body.safetyReason || 'Flagged for safety review.' : null,
      department: body.department || CATEGORY_TO_DEPARTMENT[category],
      locationText: body.locationText.trim(),
      landmark: body.landmark?.trim() || 'Neighborhood Zone',
      ward: body.ward?.trim() || 'Ward 2 · Central',
      coordinates: body.coordinates ?? {
        x: 24 + ((complaints.length * 17) % 58),
        y: 22 + ((complaints.length * 19) % 56),
      },
      photoUrl: body.photoUrl || null,
      duplicateOfId: body.duplicateOfId || null,
      duplicateReason: body.duplicateReason || null,
      suggestedResponse:
        body.suggestedResponse ||
        `Thank you for contacting city operations. Your ticket has been assigned to ${
          body.department || CATEGORY_TO_DEPARTMENT[category]
        }.`,
      staffResponse: null,
      slaTargetHours: URGENCY_SLA_HOURS[urgency],
      createdAt: now,
      updatedAt: now,
      resolvedAt: null,
      timeline,
    };

    complaints = [newComplaint, ...complaints];
    saveStore(complaints);

    res.status(201).json({ complaint: newComplaint });
  });

  // Update complaint status / staff response / routing
  app.patch('/api/complaints/:id', (req, res) => {
    const idx = complaints.findIndex(
      (c) => c.id.toLowerCase() === req.params.id.trim().toLowerCase(),
    );
    if (idx === -1) {
      res.status(404).json({ error: `Ticket ${req.params.id} not found.` });
      return;
    }

    const existing = complaints[idx];
    const { status, staffResponse, urgency, department, safetyFlag } = req.body as {
      status?: ComplaintStatus;
      staffResponse?: string;
      urgency?: UrgencyLevel;
      department?: string;
      safetyFlag?: boolean;
    };

    const now = new Date().toISOString();
    const nextStatus = status ?? existing.status;
    const nextTimeline = [...existing.timeline];

    if (status && status !== existing.status) {
      nextTimeline.push({
        stage: status,
        timestamp: now,
        actor: 'Operations Staff',
        note:
          staffResponse?.trim() ||
          `Ticket status updated from ${existing.status} to ${status}.`,
      });
    } else if (
      typeof staffResponse === 'string' &&
      staffResponse.trim() &&
      staffResponse.trim() !== existing.staffResponse
    ) {
      nextTimeline.push({
        stage: nextStatus,
        timestamp: now,
        actor: 'Operations Staff',
        note: `Official staff update sent: "${staffResponse.trim().slice(0, 90)}"`,
      });
    }

    const updated: Complaint = {
      ...existing,
      status: nextStatus,
      staffResponse:
        typeof staffResponse === 'string'
          ? staffResponse.trim() || existing.staffResponse
          : existing.staffResponse,
      urgency: urgency ?? existing.urgency,
      department: department ?? existing.department,
      safetyFlag: typeof safetyFlag === 'boolean' ? safetyFlag : existing.safetyFlag,
      slaTargetHours: urgency
        ? URGENCY_SLA_HOURS[urgency]
        : existing.slaTargetHours,
      updatedAt: now,
      resolvedAt:
        nextStatus === 'Resolved'
          ? existing.resolvedAt ?? now
          : null,
      timeline: nextTimeline,
    };

    complaints[idx] = updated;
    saveStore(complaints);
    res.json({ complaint: updated });
  });

  // Reset demo data if needed
  app.post('/api/complaints/reset', (_req, res) => {
    complaints = structuredClone(SEED_COMPLAINTS);
    saveStore(complaints);
    res.json({ complaints });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CivicResolve AI server listening on http://localhost:${PORT}`);
  });
}

startServer();

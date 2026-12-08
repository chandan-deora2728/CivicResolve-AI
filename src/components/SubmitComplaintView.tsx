import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Building2,
  Camera,
  CheckCircle2,
  Link2,
  MapPin,
  Mic,
  MicOff,
  ShieldAlert,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type {
  AiTriageResult,
  Complaint,
  ComplaintCategory,
  InputChannel,
  UrgencyLevel,
} from '../types/complaint';
import {
  ALL_CATEGORIES,
  ALL_URGENCIES,
  CATEGORY_TO_DEPARTMENT,
  validateSubmission,
  type SubmissionValidationErrors,
} from '../utils/triageLogic';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}
interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}
interface SpeechRecognitionEventLike extends Event {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}
interface SpeechRecognitionInstance extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: Event & { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}
type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

interface WindowWithSpeech extends Window {
  SpeechRecognition?: SpeechRecognitionConstructor;
  webkitSpeechRecognition?: SpeechRecognitionConstructor;
}

interface ZonePreset {
  label: string;
  ward: string;
  x: number;
  y: number;
}

const ZONE_PRESETS: ZonePreset[] = [
  { label: 'Main St & 4th Ave', ward: 'Ward 2 · Central', x: 48, y: 42 },
  { label: 'University Blvd · PU Gate 2', ward: 'Ward 4 · Campus', x: 28, y: 55 },
  { label: 'Maple Ave & 9th St', ward: 'Ward 3 · Riverside', x: 72, y: 63 },
  { label: 'Oak Park Lane', ward: 'Ward 1 · North', x: 64, y: 24 },
  { label: 'West Canal Trail', ward: 'Ward 5 · West', x: 18, y: 31 },
  { label: 'Hospital Circle', ward: 'Ward 2 · Central', x: 56, y: 51 },
];

const QUICK_SCENARIOS = [
  {
    label: 'Sparking junction box',
    description:
      'Electrical junction box at the base of streetlamp #112 near PU Gate 2 is buzzing and emitting sparks after rain. Pedestrians are walking past within two feet.',
    location: 'University Blvd & Gate 2 Crosswalk',
    ward: 'Ward 4 · Campus',
    x: 30,
    y: 53,
  },
  {
    label: 'Blocked storm drain',
    description:
      'Heavy waterlogging outside Maple Elementary School because two storm grates are packed shut with construction silt. Water is spilling over the sidewalk.',
    location: 'Maple Ave & 9th St',
    ward: 'Ward 3 · Riverside',
    x: 70,
    y: 61,
  },
  {
    label: 'Fallen tree limb',
    description:
      'Large tree branch snapped across the cycle lane along West Canal Trail near Footbridge 3, forcing cyclists onto the pedestrian walkway.',
    location: 'West Canal Trail near Footbridge 3',
    ward: 'Ward 5 · West',
    x: 20,
    y: 33,
  },
];

interface SubmitComplaintViewProps {
  onComplaintCreated: (complaint: Complaint) => void;
  onTrackTicket: (ticketId: string) => void;
  onInspectExistingTicket: (ticketId: string) => void;
}

export function SubmitComplaintView({
  onComplaintCreated,
  onTrackTicket,
  onInspectExistingTicket,
}: SubmitComplaintViewProps) {
  const [description, setDescription] = useState('');
  const [locationText, setLocationText] = useState('');
  const [ward, setWard] = useState('Ward 2 · Central');
  const [coordinates, setCoordinates] = useState<{ x: number; y: number }>({
    x: 48,
    y: 44,
  });
  const [reporterName, setReporterName] = useState('');
  const [reporterContact, setReporterContact] = useState('');

  // Voice-to-text state
  const [usedVoice, setUsedVoice] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [voiceMessage, setVoiceMessage] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  // Photo state
  const [photoDataUrl, setPhotoDataUrl] = useState<string | null>(null);
  const [photoMimeType, setPhotoMimeType] = useState<string | null>(null);
  const [photoName, setPhotoName] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // AI triage state
  const [analyzing, setAnalyzing] = useState(false);
  const [triageResult, setTriageResult] = useState<AiTriageResult | null>(null);
  const [triageError, setTriageError] = useState<string | null>(null);

  // Manual override / fallback values (sync when AI finishes)
  const [category, setCategory] = useState<ComplaintCategory>('Roads & Potholes');
  const [urgency, setUrgency] = useState<UrgencyLevel>('Medium');

  // Submit & validation state
  const [validationErrors, setValidationErrors] =
    useState<SubmissionValidationErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [createdComplaint, setCreatedComplaint] = useState<Complaint | null>(
    null,
  );

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
    };
  }, []);

  const toggleVoiceInput = () => {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      setInterimTranscript('');
      return;
    }

    const win = window as WindowWithSpeech;
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechRec) {
      setVoiceMessage(
        'Browser speech recognition is unavailable in this environment. Please type your report or use a Chromium-based browser with microphone access.',
      );
      return;
    }

    try {
      const recognition = new SpeechRec();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = 'en-US';

      recognition.onresult = (event: SpeechRecognitionEventLike) => {
        let finalChunk = '';
        let interimChunk = '';

        for (let i = event.resultIndex; i < event.results.length; i++) {
          const result = event.results[i];
          const text = result[0]?.transcript ?? '';
          if (result.isFinal) {
            finalChunk += `${text} `;
          } else {
            interimChunk += text;
          }
        }

        if (finalChunk.trim()) {
          setUsedVoice(true);
          setDescription((prev) =>
            prev.trim() ? `${prev.trim()} ${finalChunk.trim()}` : finalChunk.trim(),
          );
        }
        setInterimTranscript(interimChunk);
      };

      recognition.onerror = (event) => {
        setIsListening(false);
        setInterimTranscript('');
        setVoiceMessage(
          event.error === 'not-allowed'
            ? 'Microphone permission was denied. Enable mic access or type your complaint directly.'
            : `Voice capture stopped (${event.error || 'audio error'}).`,
        );
      };

      recognition.onend = () => {
        setIsListening(false);
        setInterimTranscript('');
      };

      recognitionRef.current = recognition;
      setVoiceMessage('Listening... speak clearly to transcribe your complaint.');
      setIsListening(true);
      recognition.start();
    } catch {
      setIsListening(false);
      setVoiceMessage(
        'Unable to start browser voice recognition. Please type your report below.',
      );
    }
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setSubmitError('Please select a valid image file (JPG, PNG, or WebP).');
      return;
    }
    if (file.size > 6 * 1024 * 1024) {
      setSubmitError('Photo must be smaller than 6 MB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPhotoDataUrl(reader.result);
        setPhotoMimeType(file.type);
        setPhotoName(file.name);
        setSubmitError(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleClearPhoto = () => {
    setPhotoDataUrl(null);
    setPhotoMimeType(null);
    setPhotoName(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleRunAiTriage = async () => {
    if (!description.trim() && !photoDataUrl) {
      setValidationErrors({
        description: 'Enter a description or upload a photo before running AI triage.',
      });
      return;
    }

    setAnalyzing(true);
    setTriageError(null);
    setValidationErrors({});

    try {
      const res = await fetch('/api/triage', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          description,
          locationHint: locationText || ward,
          photoBase64: photoDataUrl,
          photoMimeType,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'AI classification request failed.');
      }
      const triage: AiTriageResult = data.triage;
      setTriageResult(triage);
      setCategory(triage.category);
      setUrgency(triage.urgency);
      if (!locationText.trim() && triage.extractedLocation.address) {
        setLocationText(triage.extractedLocation.address);
      }
      if (triage.extractedLocation.ward) {
        setWard(triage.extractedLocation.ward);
      }
    } catch (err) {
      setTriageError(
        err instanceof Error ? err.message : 'Unable to reach AI triage service.',
      );
    } finally {
      setAnalyzing(false);
    }
  };

  const handleSubmitComplaint = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    const validation = validateSubmission({
      description,
      locationText,
      reporterName,
      hasPhoto: Boolean(photoDataUrl),
    });

    if (!validation.valid) {
      setValidationErrors(validation.errors);
      return;
    }

    setValidationErrors({});
    setSubmitting(true);

    const channel: InputChannel = photoDataUrl
      ? 'Photo + Text'
      : usedVoice
      ? 'Voice'
      : 'Text';

    try {
      const res = await fetch('/api/complaints', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          summaryTitle: triageResult?.summaryTitle,
          description,
          reporterName,
          reporterContact,
          channel,
          category,
          urgency,
          safetyFlag: triageResult?.safetyFlag ?? urgency === 'Critical',
          safetyReason: triageResult?.safetyReason ?? null,
          department:
            triageResult?.department ?? CATEGORY_TO_DEPARTMENT[category],
          locationText,
          landmark: triageResult?.extractedLocation.landmark || locationText,
          ward,
          coordinates,
          photoUrl: photoDataUrl,
          duplicateOfId: triageResult?.duplicateMatch.matchedComplaintId ?? null,
          duplicateReason: triageResult?.duplicateMatch.similarityReason ?? null,
          suggestedResponse: triageResult?.suggestedResponse,
          aiTriaged: Boolean(triageResult),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to submit complaint.');
      }

      const saved: Complaint = data.complaint;
      onComplaintCreated(saved);
      setCreatedComplaint(saved);
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'Unable to submit complaint.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetForm = () => {
    setDescription('');
    setLocationText('');
    setReporterName('');
    setReporterContact('');
    setUsedVoice(false);
    handleClearPhoto();
    setTriageResult(null);
    setTriageError(null);
    setValidationErrors({});
    setSubmitError(null);
    setCreatedComplaint(null);
  };

  if (createdComplaint) {
    return (
      <div className="max-w-2xl mx-auto bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-5">
        <div className="flex items-start gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5 text-emerald-700" aria-hidden="true" />
          </div>
          <div>
            <div className="text-xs font-medium text-emerald-800">
              Official Complaint Registered
            </div>
            <h1 className="text-xl font-bold text-slate-900 mt-0.5">
              Ticket {createdComplaint.id}
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Routed to <strong className="text-slate-900">{createdComplaint.department}</strong> with a{' '}
              <span className="font-mono font-semibold">{createdComplaint.slaTargetHours}h</span> target SLA.
            </p>
          </div>
        </div>

        <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2 text-sm">
          <div className="font-semibold text-slate-900">
            {createdComplaint.summaryTitle}
          </div>
          <div className="text-xs text-slate-600 flex flex-wrap gap-x-2 gap-y-1">
            <span>{createdComplaint.category}</span>
            <span aria-hidden="true">·</span>
            <span>{createdComplaint.urgency} Urgency</span>
            <span aria-hidden="true">·</span>
            <span>{createdComplaint.locationText}</span>
          </div>
          {createdComplaint.suggestedResponse && (
            <p className="text-xs text-slate-700 pt-2 border-t border-slate-200 leading-relaxed">
              {createdComplaint.suggestedResponse}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => onTrackTicket(createdComplaint.id)}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold transition-colors"
          >
            Track Ticket Status
          </button>
          <button
            type="button"
            onClick={handleResetForm}
            className="min-h-[44px] px-5 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-sm font-semibold transition-colors"
          >
            Submit Another Report
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
          Report a Civic Issue
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Describe the problem via text, browser voice dictation, or photo evidence for instant AI triage and department routing.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleSubmitComplaint}
          noValidate
          className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5"
        >
          <div>
            <div className="text-xs font-medium text-slate-500 mb-2">
              Quick Sample Scenarios
            </div>
            <div className="flex flex-wrap gap-2">
              {QUICK_SCENARIOS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    setDescription(preset.description);
                    setLocationText(preset.location);
                    setWard(preset.ward);
                    setCoordinates({ x: preset.x, y: preset.y });
                    setValidationErrors({});
                  }}
                  className="min-h-[34px] px-3 py-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-medium text-slate-700 transition-colors"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label
                htmlFor="complaint-description"
                className="text-sm font-semibold text-slate-900"
              >
                Issue Description
              </label>
              <button
                type="button"
                onClick={toggleVoiceInput}
                className={`min-h-[36px] px-3 py-1 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                  isListening
                    ? 'bg-red-50 border-red-300 text-red-700'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                {isListening ? (
                  <>
                    <MicOff className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Stop Dictation</span>
                  </>
                ) : (
                  <>
                    <Mic className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Voice Dictation</span>
                  </>
                )}
              </button>
            </div>
            <textarea
              id="complaint-description"
              rows={4}
              value={description}
              onChange={(e) => {
                setDescription(e.target.value);
                if (validationErrors.description) {
                  setValidationErrors((prev) => ({
                    ...prev,
                    description: undefined,
                  }));
                }
              }}
              placeholder="Describe what happened, visible hazards, and nearby landmarks..."
              className={`w-full rounded-xl border px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 ${
                validationErrors.description
                  ? 'border-red-400 bg-red-50/30'
                  : 'border-slate-300 bg-white'
              }`}
            />
            {interimTranscript && (
              <div className="mt-1.5 text-xs text-blue-700">
                Transcribing: {interimTranscript}
              </div>
            )}
            {voiceMessage && (
              <div className="mt-1.5 text-xs text-slate-600">{voiceMessage}</div>
            )}
            {validationErrors.description && (
              <p className="mt-1.5 text-xs text-red-700 font-medium">
                {validationErrors.description}
              </p>
            )}
          </div>

          <div>
            <span className="block text-sm font-semibold text-slate-900 mb-1.5">
              Photo Evidence (Optional)
            </span>
            {photoDataUrl ? (
              <div className="relative rounded-xl border border-slate-200 overflow-hidden bg-slate-50">
                <img
                  src={photoDataUrl}
                  alt="Uploaded civic issue preview"
                  className="w-full h-48 object-cover"
                />
                <div className="px-3 py-2 bg-white border-t border-slate-200 flex items-center justify-between gap-2 text-xs">
                  <span className="text-slate-600 truncate">{photoName}</span>
                  <button
                    type="button"
                    onClick={handleClearPhoto}
                    className="inline-flex items-center gap-1 text-red-700 font-medium hover:text-red-800 whitespace-nowrap"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Remove</span>
                  </button>
                </div>
              </div>
            ) : (
              <label className="flex flex-col items-center justify-center border border-dashed border-slate-300 rounded-xl p-5 bg-slate-50 hover:bg-slate-100/70 cursor-pointer transition-colors">
                <Camera className="w-6 h-6 text-slate-500 mb-1.5" aria-hidden="true" />
                <span className="text-xs font-semibold text-slate-800">
                  Upload or capture issue photo
                </span>
                <span className="text-[11px] text-slate-500 mt-0.5">
                  JPG, PNG, or WebP up to 6 MB
                </span>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoUpload}
                  className="sr-only"
                />
              </label>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="complaint-location"
                className="block text-sm font-semibold text-slate-900 mb-1.5"
              >
                Street Address or Landmark
              </label>
              <input
                id="complaint-location"
                type="text"
                value={locationText}
                onChange={(e) => {
                  setLocationText(e.target.value);
                  if (validationErrors.locationText) {
                    setValidationErrors((prev) => ({
                      ...prev,
                      locationText: undefined,
                    }));
                  }
                }}
                placeholder="e.g. Main St & 4th Ave"
                className={`w-full min-h-[42px] rounded-xl border px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 ${
                  validationErrors.locationText
                    ? 'border-red-400 bg-red-50/30'
                    : 'border-slate-300 bg-white'
                }`}
              />
              {validationErrors.locationText && (
                <p className="mt-1.5 text-xs text-red-700 font-medium">
                  {validationErrors.locationText}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="complaint-ward"
                className="block text-sm font-semibold text-slate-900 mb-1.5"
              >
                District Zone / Ward
              </label>
              <select
                id="complaint-ward"
                value={ward}
                onChange={(e) => {
                  const chosen = e.target.value;
                  setWard(chosen);
                  const preset = ZONE_PRESETS.find((z) => z.ward === chosen);
                  if (preset) {
                    setCoordinates({ x: preset.x, y: preset.y });
                  }
                }}
                className="w-full min-h-[42px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                <option value="Ward 1 · North">Ward 1 · North</option>
                <option value="Ward 2 · Central">Ward 2 · Central</option>
                <option value="Ward 3 · Riverside">Ward 3 · Riverside</option>
                <option value="Ward 4 · Campus">Ward 4 · Campus</option>
                <option value="Ward 5 · West">Ward 5 · West</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="reporter-name"
                className="block text-sm font-semibold text-slate-900 mb-1.5"
              >
                Your Name
              </label>
              <input
                id="reporter-name"
                type="text"
                value={reporterName}
                onChange={(e) => {
                  setReporterName(e.target.value);
                  if (validationErrors.reporterName) {
                    setValidationErrors((prev) => ({
                      ...prev,
                      reporterName: undefined,
                    }));
                  }
                }}
                placeholder="e.g. Riya Sharma"
                className={`w-full min-h-[42px] rounded-xl border px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 ${
                  validationErrors.reporterName
                    ? 'border-red-400 bg-red-50/30'
                    : 'border-slate-300 bg-white'
                }`}
              />
              {validationErrors.reporterName && (
                <p className="mt-1.5 text-xs text-red-700 font-medium">
                  {validationErrors.reporterName}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="reporter-contact"
                className="block text-sm font-semibold text-slate-900 mb-1.5"
              >
                Email or Phone (Optional)
              </label>
              <input
                id="reporter-contact"
                type="text"
                value={reporterContact}
                onChange={(e) => setReporterContact(e.target.value)}
                placeholder="riya@example.com"
                className="w-full min-h-[42px] rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
            <div>
              <label
                htmlFor="manual-category"
                className="block text-xs font-medium text-slate-600 mb-1"
              >
                Category {triageResult ? '(AI Suggested)' : '(Auto-filled on AI Triage)'}
              </label>
              <select
                id="manual-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as ComplaintCategory)}
                className="w-full min-h-[38px] rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                {ALL_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                htmlFor="manual-urgency"
                className="block text-xs font-medium text-slate-600 mb-1"
              >
                Urgency {triageResult ? '(AI Suggested)' : '(Auto-filled on AI Triage)'}
              </label>
              <select
                id="manual-urgency"
                value={urgency}
                onChange={(e) => setUrgency(e.target.value as UrgencyLevel)}
                className="w-full min-h-[38px] rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                {ALL_URGENCIES.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {submitError && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{submitError}</span>
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <button
              type="button"
              onClick={handleRunAiTriage}
              disabled={analyzing}
              className="min-h-[44px] px-4 py-2.5 rounded-xl border border-blue-200 bg-blue-50 hover:bg-blue-100 disabled:opacity-60 text-blue-800 text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
            >
              <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{analyzing ? 'Analyzing with AI...' : 'Analyze with AI'}</span>
            </button>

            <button
              type="submit"
              disabled={submitting}
              className="flex-1 min-h-[44px] px-5 py-2.5 rounded-xl bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white text-sm font-semibold transition-colors"
            >
              {submitting ? 'Submitting Ticket...' : 'Submit Official Complaint'}
            </button>
          </div>
        </form>

        <div className="lg:col-span-5 space-y-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-slate-900">
                AI Triage Assessment
              </h2>
              {triageResult && (
                <span className="font-mono text-xs text-slate-500 tabular-nums">
                  {Math.round(triageResult.aiConfidence * 100)}% confidence
                </span>
              )}
            </div>

            {triageError && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900 flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <div className="font-semibold">AI Triage Notice</div>
                  <p className="mt-0.5 text-amber-800">{triageError}</p>
                </div>
              </div>
            )}

            {analyzing ? (
              <div className="space-y-3 animate-pulse py-2">
                <div className="h-4 bg-slate-200 rounded w-3/4" />
                <div className="h-16 bg-slate-100 rounded-xl" />
                <div className="h-12 bg-slate-100 rounded-xl" />
              </div>
            ) : triageResult ? (
              <div className="space-y-4">
                <div>
                  <div className="text-xs text-slate-500">Generated Ticket Headline</div>
                  <div className="mt-0.5 text-sm font-bold text-slate-900">
                    {triageResult.summaryTitle}
                  </div>
                </div>

                {triageResult.safetyFlag && (
                  <div className="rounded-xl border border-red-200 bg-red-50 p-3 flex items-start gap-2.5 text-xs text-red-900">
                    <ShieldAlert className="w-4 h-4 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
                    <div>
                      <div className="font-semibold">Safety Hazard Detected</div>
                      <p className="mt-0.5 text-red-800">
                        {triageResult.safetyReason}
                      </p>
                    </div>
                  </div>
                )}

                {triageResult.duplicateMatch.isDuplicate &&
                  triageResult.duplicateMatch.matchedComplaintId && (
                    <div className="rounded-xl border border-blue-200 bg-blue-50 p-3 text-xs text-blue-950 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 font-semibold">
                          <Link2 className="w-3.5 h-3.5 text-blue-700" aria-hidden="true" />
                          Potential Duplicate: {triageResult.duplicateMatch.matchedComplaintId}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            onInspectExistingTicket(
                              triageResult.duplicateMatch.matchedComplaintId!,
                            )
                          }
                          className="font-semibold text-blue-700 hover:underline"
                        >
                          Inspect
                        </button>
                      </div>
                      <p className="text-blue-800">
                        {triageResult.duplicateMatch.similarityReason}
                      </p>
                    </div>
                  )}

                <div className="grid grid-cols-2 gap-3 text-xs border-y border-slate-100 py-3">
                  <div>
                    <div className="text-slate-500">Category</div>
                    <div className="mt-0.5 font-semibold text-slate-900">
                      {triageResult.category}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Urgency & SLA</div>
                    <div className="mt-0.5 font-semibold text-slate-900 font-mono tabular-nums">
                      {triageResult.urgency} ({triageResult.slaTargetHours}h)
                    </div>
                  </div>
                  <div className="col-span-2">
                    <div className="text-slate-500">Department Routing</div>
                    <div className="mt-0.5 font-semibold text-slate-900 inline-flex items-center gap-1.5">
                      <Building2 className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                      <span>{triageResult.department}</span>
                    </div>
                  </div>
                  <div className="col-span-2">
                    <div className="text-slate-500">Extracted Location</div>
                    <div className="mt-0.5 text-slate-800 inline-flex items-start gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-blue-700 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>
                        {triageResult.extractedLocation.address} ·{' '}
                        {triageResult.extractedLocation.landmark} (
                        {triageResult.extractedLocation.ward})
                      </span>
                    </div>
                  </div>
                </div>

                <div>
                  <div className="text-xs font-medium text-slate-500 mb-1">
                    Suggested Staff Response Draft
                  </div>
                  <p className="text-xs text-slate-700 leading-relaxed bg-slate-50 border border-slate-200 rounded-xl p-3">
                    {triageResult.suggestedResponse}
                  </p>
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-500 leading-relaxed">
                Click <strong>Analyze with AI</strong> to classify your text, voice transcript, or photo into category, urgency, safety hazard flags, duplicate clusters, extracted location, and department routing before submitting.
              </p>
            )}
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-slate-900">
                Pin Exact Location on District Grid
              </h2>
              <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                ({Math.round(coordinates.x)}, {Math.round(coordinates.y)})
              </span>
            </div>

            <div
              role="application"
              aria-label="Interactive location picker map"
              onClick={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const x = Math.min(94, Math.max(6, ((e.clientX - rect.left) / rect.width) * 100));
                const y = Math.min(92, Math.max(8, ((e.clientY - rect.top) / rect.height) * 100));
                setCoordinates({ x: Math.round(x), y: Math.round(y) });
              }}
              className="relative h-44 w-full rounded-xl border border-slate-200 bg-slate-50 overflow-hidden cursor-crosshair"
            >
              <svg
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                className="w-full h-full pointer-events-none"
                aria-hidden="true"
              >
                <rect width="100" height="100" fill="#F8FAFC" />
                <path d="M0 30 H100 M0 60 H100 M32 0 V100 M65 0 V100" stroke="#E2E8F0" strokeWidth="1.2" />
                <path d="M12 0 Q18 50 10 100" stroke="#BFDBFE" strokeWidth="4" fill="none" />
                <rect x="58" y="12" width="18" height="16" rx="2" fill="#DCFCE7" />
                <rect x="20" y="46" width="18" height="16" rx="2" fill="#EFF6FF" />
              </svg>
              <div
                className="absolute -translate-x-1/2 -translate-y-full pointer-events-none"
                style={{ left: `${coordinates.x}%`, top: `${coordinates.y}%` }}
              >
                <div className="w-6 h-6 rounded-full bg-blue-700 border-2 border-white shadow flex items-center justify-center">
                  <MapPin className="w-3.5 h-3.5 text-white" aria-hidden="true" />
                </div>
              </div>
            </div>
            <p className="text-[11px] text-slate-500">
              Click anywhere on the grid to place your issue pin, or select a District Ward above.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

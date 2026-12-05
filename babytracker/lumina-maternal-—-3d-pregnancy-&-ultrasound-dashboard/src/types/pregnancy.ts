export type DashboardSection =
  | 'overview'
  | 'upload'
  | 'visualizer'
  | 'analysis'
  | 'reports';

export interface PregnancyProfile {
  id: number;
  motherName: string;
  gestationalWeeks: number;
  gestationalDays: number;
  dueDate: string; // YYYY-MM-DD
  updatedAt: string;
}

export interface BiometricMeasurements {
  scanDate: string | null; // YYYY-MM-DD
  gestationalAgeWeeks: number | null;
  gestationalAgeDays: number | null;
  bpdMm: number | null;
  hcMm: number | null;
  acMm: number | null;
  flMm: number | null;
  crlMm: number | null;
  efwGrams: number | null;
  efwSource: 'extracted' | 'calculated_hadlock' | null;
  fhrBpm: number | null;
  placentalPosition: string | null;
  amnioticFluid: string | null;
  rawNotes: string | null;
}

export interface MeasurementExplanationItem {
  term: string;
  valueDisplay: string;
  meaning: string;
}

export interface TerminologyItem {
  term: string;
  explanation: string;
}

export interface ReportAIExplanation {
  summary: string;
  gestationalAgeContext: string;
  weightContext: string;
  growthInformation: string;
  measurementsExplained: MeasurementExplanationItem[];
  terminology: TerminologyItem[];
  doctorDiscussionNote: string;
  generatedAt: string;
}

export interface UltrasoundReport {
  id: string;
  reportName: string;
  originalFileName: string;
  mimeType: 'application/pdf' | 'image/jpeg' | 'image/png' | 'image/webp' | 'text/plain';
  fileSizeBytes: number;
  uploadDate: string;
  measurements: BiometricMeasurements;
  aiExplanation: ReportAIExplanation | null;
  fileUrl: string;
}

export interface ExtractionDraftResponse {
  draftToken: string;
  originalFileName: string;
  mimeType: 'application/pdf' | 'image/jpeg' | 'image/png' | 'image/webp' | 'text/plain';
  fileSizeBytes: number;
  measurements: BiometricMeasurements;
  extractionNotes: string;
}

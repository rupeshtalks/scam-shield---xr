export type AnalysisSignal = {
  key: string;
  name: string;
  severity: string;
  weight: number;
  explanation: string;
  matches: string[];
};

export type AnalysisResult = {
  inputType: "message" | "url" | "qr";
  content: string;
  riskScore: number;
  riskLevel: string;
  category: string;
  confidence: number;
  signals: AnalysisSignal[];
  suspiciousEntities: {
    urls: string[];
    phoneNumbers: string[];
    emailAddresses: string[];
    phrases: string[];
  };
  explanation: string;
  recommendedAction: string;
  analysisMethod: string;
};

const isStringArray = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every(item => typeof item === "string");

export function isAnalysisResult(value: unknown): value is AnalysisResult {
  if (!value || typeof value !== "object") return false;
  const result = value as Record<string, unknown>;
  const entities = result.suspiciousEntities;
  const signals = result.signals;
  if (typeof result.content !== "string" || result.content.trim().length < 3) return false;
  if (typeof result.riskScore !== "number" || !Number.isFinite(result.riskScore)) return false;
  if (typeof result.riskLevel !== "string" || typeof result.category !== "string") return false;
  if (typeof result.confidence !== "number" || !Number.isFinite(result.confidence)) return false;
  if (typeof result.explanation !== "string" || typeof result.recommendedAction !== "string" || typeof result.analysisMethod !== "string") return false;
  if (!Array.isArray(signals) || !signals.every(signal => {
    if (!signal || typeof signal !== "object") return false;
    const item = signal as Record<string, unknown>;
    return typeof item.key === "string" && typeof item.name === "string" && typeof item.severity === "string" && typeof item.weight === "number" && typeof item.explanation === "string" && isStringArray(item.matches);
  })) return false;
  if (!entities || typeof entities !== "object") return false;
  const entityMap = entities as Record<string, unknown>;
  return isStringArray(entityMap.urls) && isStringArray(entityMap.phoneNumbers) && isStringArray(entityMap.emailAddresses) && isStringArray(entityMap.phrases);
}

export function requireAnalysisResult(value: unknown): AnalysisResult {
  if (!isAnalysisResult(value)) throw new Error("The analysis response was incomplete. Please try again.");
  return value;
}

export function scamLikelihoodPercent(result: Pick<AnalysisResult, "riskScore">): number {
  return Math.round(Math.min(100, Math.max(0, result.riskScore)));
}

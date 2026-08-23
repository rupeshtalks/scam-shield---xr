import { trpc } from "@/lib/trpc";
import { useState } from "react";
import { Link } from "wouter";
import { AlertTriangle, ArrowRight, CheckCircle2, Clock3, FileSearch, Link2, Loader2, MessageSquareText, QrCode, ShieldCheck, Sparkles, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { requireAnalysisResult, scamLikelihoodPercent, type AnalysisResult } from "@/lib/analysis";

const scamDemo = "[DEMO] Your account requires immediate verification. Your KYC may expire today. Please verify your account using the provided link.";
const safeDemo = "Your monthly account statement is ready in the official banking app. No action is required.";

function RiskBadge({ level }: { level: string }) {
  const tone = level === "CRITICAL" ? "risk-critical" : level === "HIGH" ? "risk-high" : level === "MEDIUM" ? "risk-medium" : "risk-low";
  return <span className={`risk-badge ${tone}`}>{level}</span>;
}

function HighlightedContent({ result }: { result: AnalysisResult }) {
  const matches = (result.signals ?? []).flatMap((signal: any) => (signal.matches ?? []).map((match: string) => ({ match, label: signal.name }))).filter((item: any) => item.match);
  const ranges: Array<{ start: number; end: number; match: string; label: string }> = [];
  for (const item of matches) {
    const start = result.content.toLowerCase().indexOf(item.match.toLowerCase());
    if (start >= 0 && !ranges.some(range => start < range.end && start + item.match.length > range.start)) ranges.push({ start, end: start + item.match.length, ...item });
  }
  ranges.sort((a, b) => a.start - b.start);
  const parts: React.ReactNode[] = [];
  let cursor = 0;
  ranges.forEach((range, index) => {
    if (range.start > cursor) parts.push(<span key={`text-${index}`}>{result.content.slice(cursor, range.start)}</span>);
    parts.push(<mark key={`mark-${index}`} className="xr-highlight" title={range.label}>{result.content.slice(range.start, range.end)}<b>{range.label}</b></mark>);
    cursor = range.end;
  });
  if (cursor < result.content.length) parts.push(<span key="text-end">{result.content.slice(cursor)}</span>);
  return <div className="content-preview"><div className="content-preview-head"><span>Original content</span><span>Contextual XR labels</span></div><p>{parts.length ? parts : result.content}</p></div>;
}

function ResultPanel({ result }: { result: AnalysisResult | null }) {
  if (!result) return null;
  return <section className="result-panel mt-6" aria-live="polite">
    <div className="result-topline"><div><p className="eyebrow">Analysis complete</p><h2>{result.riskScore}<span>/100</span></h2><p className="risk-percent">Scam likelihood <strong>{scamLikelihoodPercent(result)}%</strong></p></div><div className="result-meta"><RiskBadge level={result.riskLevel} /><p>{result.category}</p><small>{result.confidence}% confidence · {result.analysisMethod === "RULE_ENGINE" ? "Local rule engine" : "AI + rules"}</small></div></div>
    <div className="risk-meter"><span style={{ width: `${result.riskScore}%` }} /></div>
    <HighlightedContent result={result} />
    <div className="result-grid"><div><p className="eyebrow">Why it was flagged</p><p className="result-copy">{result.explanation}</p><div className="signal-list">{result.signals.length ? result.signals.map((signal: any) => <div className="signal-row" key={signal.key}><div className="signal-icon"><AlertTriangle size={16} /></div><div><strong>{signal.name}</strong><span>{signal.severity} · +{signal.weight} points</span><p>{signal.explanation}</p></div></div>) : <div className="safe-note"><CheckCircle2 size={18} /><span>No strong scam signals matched this content.</span></div>}</div></div><aside className="action-card"><p className="eyebrow">Recommended next step</p><p>{result.recommendedAction}</p><div className="entity-block"><strong>Context found</strong><span>{result.suspiciousEntities.urls.length} URL · {result.suspiciousEntities.phoneNumbers.length} phone · {result.suspiciousEntities.emailAddresses.length} email</span></div></aside></div>
  </section>;
}

export default function Dashboard() {
  const [message, setMessage] = useState("");
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const safeMessage = typeof message === "string" ? message : "";
  const stats = trpc.analysis.stats.useQuery();
  const utils = trpc.useUtils();
  const analyze = trpc.analysis.message.useMutation({ onSuccess: result => { try { setResult(requireAnalysisResult(result)); void utils.analysis.stats.invalidate(); void utils.analysis.history.invalidate(); } catch (error) { toast.error(error instanceof Error ? error.message : "The analysis response was incomplete. Please try again."); } }, onError: error => toast.error(error.message || "Unable to analyze message") });
  const submitMessage = (candidate: unknown) => {
    const normalized = typeof candidate === "string" ? candidate : "";
    if (normalized.trim().length < 3) {
      toast.error("Please enter at least 3 characters.");
      return;
    }
    setResult(null);
    analyze.mutate({ content: normalized });
  };
  const runDemo = (content: string) => {
    setMessage(content);
    submitMessage(content);
  };
  const statCards = [
    { label: "Messages analyzed", value: stats.isLoading ? "…" : stats.data?.analyzed ?? 0, icon: FileSearch, detail: "Across your saved scans" },
    { label: "Threats detected", value: stats.isLoading ? "…" : stats.data?.threats ?? 0, icon: AlertTriangle, detail: "High confidence risk" },
    { label: "High risk", value: stats.isLoading ? "…" : stats.data?.highRisk ?? 0, icon: Zap, detail: "75+ score" },
    { label: "Safe messages", value: stats.isLoading ? "…" : stats.data?.safe ?? 0, icon: ShieldCheck, detail: "Below 25 score" },
  ];
  return <div className="dashboard-page"><div className="page-heading"><div><p className="eyebrow">Security overview</p><h1>Good to see you.</h1><p className="muted">A calm second opinion before you click, scan, pay, or share.</p></div><div className="status-pill"><span /> Protection active</div></div>{stats.isError && <div className="inline-error" role="alert">Unable to load your saved statistics. <button onClick={() => stats.refetch()}>Retry</button></div>}<div className="stat-grid">{statCards.map(card => <div className="stat-card" key={card.label}><div className="stat-icon"><card.icon size={18} /></div><p>{card.label}</p><strong>{card.value}</strong><small>{card.detail}</small></div>)}</div><section className="live-card"><div className="section-heading"><div><div className="live-label"><span className="pulse-dot" /> Live detection</div><h2>Test the shield with a message</h2><p>Run a real local analysis. Every completed scan is saved to your history.</p></div><span className="demo-chip">DEMO / PROTOTYPE</span></div><div className="demo-actions"><Button type="button" onClick={() => runDemo(safeDemo)} variant="outline" disabled={analyze.isPending}><CheckCircle2 size={16} /> {analyze.isPending ? "Scanning..." : "Send safe test"}</Button><Button type="button" onClick={() => runDemo(scamDemo)} className="primary-cta" disabled={analyze.isPending}><AlertTriangle size={16} /> {analyze.isPending ? "Scanning..." : "Send scam test"}</Button><Button type="button" onClick={() => { setMessage(""); setResult(null); }} variant="ghost">Clear</Button>{analyze.isPending && <span className="scan-status" role="status">Scanning this message...</span>}</div><label htmlFor="message-input" className="sr-only">Message to analyze</label><Textarea id="message-input" value={safeMessage} onChange={event => setMessage(event.target.value)} onKeyDown={event => { if ((event.metaKey || event.ctrlKey) && event.key === "Enter") { event.preventDefault(); if (!analyze.isPending) submitMessage(safeMessage); } }} placeholder="Paste a suspicious message here..." className="analysis-textarea" /><div className="composer-footer"><span>{safeMessage.length}/10,000 characters</span><Button type="button" onClick={() => submitMessage(safeMessage)} disabled={analyze.isPending || safeMessage.trim().length < 3} className="primary-cta">{analyze.isPending ? <><Loader2 size={16} className="spin" /> Analyzing...</> : <><Sparkles size={16} /> Analyze message</>}</Button></div><ResultPanel result={result} /></section><div className="quick-grid"><Link href="/scanner/message" className="quick-card"><MessageSquareText size={20} /><div><strong>Message scanner</strong><span>Highlight suspicious language</span></div><ArrowRight size={16} /></Link><Link href="/scanner/url" className="quick-card"><Link2 size={20} /><div><strong>URL analyzer</strong><span>Inspect a destination safely</span></div><ArrowRight size={16} /></Link><Link href="/scanner/qr" className="quick-card"><QrCode size={20} /><div><strong>QR scanner</strong><span>Review QR content before opening</span></div><ArrowRight size={16} /></Link><Link href="/history" className="quick-card"><Clock3 size={20} /><div><strong>Detection history</strong><span>Review your recent assessments</span></div><ArrowRight size={16} /></Link></div></div>;
}

export { ResultPanel, RiskBadge };

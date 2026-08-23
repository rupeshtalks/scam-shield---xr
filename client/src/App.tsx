import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Route, Switch } from "wouter";
import { ShieldCheck, SlidersHorizontal, Sparkles } from "lucide-react";
import { trpc } from "./lib/trpc";
import ErrorBoundary from "./components/ErrorBoundary";
import DashboardLayout from "./components/DashboardLayout";
import { ThemeProvider } from "./contexts/ThemeContext";
import Home from "./pages/Home";
import Dashboard from "./pages/Dashboard";
import Scanner from "./pages/Scanner";
import History from "./pages/History";
import NotFound from "./pages/NotFound";

function Settings() {
  const aiStatus = trpc.analysis.status.useQuery();
  const aiReady = aiStatus.data?.aiEnabled === true;
  return <div className="settings-page"><div className="page-heading"><div><p className="eyebrow">Control center</p><h1>Settings</h1><p className="muted">Understand how this prototype protects your analysis.</p></div></div>{aiStatus.isError && <div className="inline-error" role="alert">Gemini readiness is unavailable. The local rule engine remains active. <button onClick={() => aiStatus.refetch()}>Retry</button></div>}<div className="settings-grid"><section className="settings-card"><div className="settings-icon"><ShieldCheck size={18} /></div><div><p className="eyebrow">Protection status</p><h2>Active</h2><p>ScamShield XR is ready to assess messages, links, and QR-derived content.</p></div><span className="setting-state on">ON</span></section><section className="settings-card"><div className="settings-icon"><Sparkles size={18} /></div><div><p className="eyebrow">AI provider</p><h2>{aiStatus.isError ? "Status unavailable" : aiReady ? "Gemini enabled" : "Optional"}</h2><p>{aiStatus.isError ? "The local rule engine remains available while the AI readiness check is retried." : aiReady ? `Enrichment via ${aiStatus.data?.model ?? "Gemini"}; the rule score remains authoritative.` : "When Gemini is disabled or unavailable, every scan uses the transparent local rule engine."}</p></div><span className="setting-state">{aiStatus.isLoading ? "CHECKING" : aiStatus.isError ? "RETRY" : aiReady ? "READY" : "LOCAL"}</span></section><section className="settings-card"><div className="settings-icon"><SlidersHorizontal size={18} /></div><div><p className="eyebrow">Detection engine</p><h2>Rule-based</h2><p>Weighted signals explain why a score changes. No automatic URLs or transactions.</p></div><span className="setting-state on">READY</span></section></div></div>;
}

function Protected({ children }: { children: React.ReactNode }) { return <DashboardLayout>{children}</DashboardLayout>; }
function Router() { return <Switch><Route path="/" component={Home} /><Route path="/dashboard"><Protected><Dashboard /></Protected></Route><Route path="/scanner/message"><Protected><Scanner mode="message" /></Protected></Route><Route path="/scanner/url"><Protected><Scanner mode="url" /></Protected></Route><Route path="/scanner/qr"><Protected><Scanner mode="qr" /></Protected></Route><Route path="/history"><Protected><History /></Protected></Route><Route path="/settings"><Protected><Settings /></Protected></Route><Route path="/404" component={NotFound} /><Route component={NotFound} /></Switch>; }

export default function App() { return <ErrorBoundary><ThemeProvider defaultTheme="dark"><TooltipProvider><Toaster /><Router /></TooltipProvider></ThemeProvider></ErrorBoundary>; }

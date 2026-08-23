import { trpc } from "@/lib/trpc";
import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  FileUp,
  Link2,
  Loader2,
  MessageSquareText,
  QrCode,
  ShieldAlert,
  Upload,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { ResultPanel } from "./Dashboard";
import jsQR from "jsqr";
import { requireAnalysisResult, type AnalysisResult } from "@/lib/analysis";

type Mode = "message" | "url" | "qr";

export default function Scanner({ mode = "message" }: { mode?: Mode }) {
  const [content, setContent] = useState("");
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const safeContent = typeof content === "string" ? content : "";
  const [cameraError, setCameraError] = useState("");
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const utils = trpc.useUtils();
  const refreshSavedData = () => {
    void utils.analysis.stats.invalidate();
    void utils.analysis.history.invalidate();
  };
  const analyzeMessage = trpc.analysis.message.useMutation({
    onSuccess: result => {
      try { setResult(requireAnalysisResult(result)); refreshSavedData(); } catch (error) { toast.error(error instanceof Error ? error.message : "The analysis response was incomplete. Please try again."); }
    },
    onError: error => toast.error(error.message),
  });
  const analyzeUrl = trpc.analysis.url.useMutation({
    onSuccess: result => {
      try { setResult(requireAnalysisResult(result)); refreshSavedData(); } catch (error) { toast.error(error instanceof Error ? error.message : "The analysis response was incomplete. Please try again."); }
    },
    onError: error => toast.error("INVALID URL — " + error.message),
  });
  const analyzeQr = trpc.analysis.qr.useMutation({
    onSuccess: result => {
      try { setResult(requireAnalysisResult(result)); refreshSavedData(); } catch (error) { toast.error(error instanceof Error ? error.message : "The analysis response was incomplete. Please try again."); }
    },
    onError: error => toast.error(error.message),
  });
  const pending = analyzeMessage.isPending || analyzeUrl.isPending || analyzeQr.isPending;
  const titles = {
    message: ["Message scanner", "Paste the content exactly as you received it."],
    url: ["URL analyzer", "Inspect a destination without opening it."],
    qr: ["QR scanner", "Scan or paste QR-derived content before you act."],
  } as const;

  useEffect(() => {
    if (!cameraStream || !videoRef.current) return;
    const video = videoRef.current;
    video.srcObject = cameraStream;
    void video.play().catch(() => {
      setCameraError("CAMERA PREVIEW UNAVAILABLE — Upload a QR image instead.");
      cameraStream.getTracks().forEach(track => track.stop());
      setCameraStream(null);
    });
    return () => {
      cameraStream.getTracks().forEach(track => track.stop());
      if (video.srcObject === cameraStream) video.srcObject = null;
    };
  }, [cameraStream]);

  const analyze = () => {
    if (safeContent.trim().length < 3) return toast.error("Please enter at least 3 characters.");
    setResult(null);
    if (mode === "url") analyzeUrl.mutate({ content: safeContent });
    else if (mode === "qr") analyzeQr.mutate({ content: safeContent });
    else analyzeMessage.mutate({ content: safeContent });
  };

  const readFile = (file: File) => {
    const reader = new FileReader();
    reader.onerror = () => setCameraError("We could not read that image. Try another QR image or paste its content below.");
    reader.onload = () => {
      const image = new Image();
      image.onerror = () => setCameraError("We could not decode that image. Try a clearer QR image.");
      image.onload = () => {
        const canvas = document.createElement("canvas");
        canvas.width = image.width;
        canvas.height = image.height;
        const context = canvas.getContext("2d");
        if (!context) return setCameraError("Image decoding is unavailable in this browser.");
        context.drawImage(image, 0, 0);
        const data = context.getImageData(0, 0, image.width, image.height);
        const decoded = jsQR(data.data, data.width, data.height);
        if (!decoded) {
          setCameraError("We could not find a QR code. Try a clearer image or paste its content below.");
        } else {
          setContent(decoded.data);
          setCameraError("");
          toast.success("QR content extracted. Review it before analyzing.");
        }
      };
      image.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const startCamera = async () => {
    setCameraError("");
    if (cameraStream) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
      setCameraStream(stream);
    } catch {
      setCameraError("CAMERA ACCESS UNAVAILABLE — Upload a QR image instead.");
    }
  };

  const stopCamera = () => {
    cameraStream?.getTracks().forEach(track => track.stop());
    setCameraStream(null);
  };

  return (
    <div className="scanner-page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">Safe inspection</p>
          <h1>{titles[mode][0]}</h1>
          <p className="muted">{titles[mode][1]} Your input stays untrusted and submitted URLs are never opened.</p>
        </div>
        <div className="analysis-method"><ShieldAlert size={16} /> Local pattern analysis</div>
      </div>
      <div className="scanner-layout">
        <section className="scanner-card">
          <div className="scanner-tabs">
            {(["message", "url", "qr"] as Mode[]).map(item => (
              <a key={item} href={`/scanner/${item}`} className={mode === item ? "active" : ""}>
                {item === "message" ? <MessageSquareText size={16} /> : item === "url" ? <Link2 size={16} /> : <QrCode size={16} />}
                {item === "message" ? "Message" : item === "url" ? "URL" : "QR"}
              </a>
            ))}
          </div>
          {mode === "qr" && (
            <div className="qr-tools">
              <div className="camera-panel">
                {cameraStream ? (
                  <>
                    <video ref={videoRef} className="camera-video" muted playsInline aria-label="Live QR camera preview" />
                    <Button type="button" variant="outline" onClick={stopCamera}><Camera size={16} /> Stop camera</Button>
                  </>
                ) : (
                  <>
                    <div className="camera-placeholder"><Camera size={28} /><p>Camera stays on this device</p><span>Nothing is uploaded automatically.</span></div>
                    <Button type="button" variant="outline" onClick={startCamera}><Camera size={16} /> Open camera</Button>
                  </>
                )}
              </div>
              <div className="upload-panel">
                <input ref={fileRef} type="file" accept="image/*" className="hidden" aria-label="Upload QR image" onChange={event => event.target.files?.[0] && readFile(event.target.files[0])} />
                <Button type="button" variant="outline" onClick={() => fileRef.current?.click()}><Upload size={16} /> Upload QR image</Button>
                <p>Decode locally in your browser.</p>
              </div>
            </div>
          )}
          {cameraError && <div className="inline-error" role="alert"><AlertCircle size={16} /> {cameraError}</div>}
          <label htmlFor="scanner-content">{mode === "url" ? "Enter URL" : mode === "qr" ? "QR content (review before analysis)" : "Message content"}</label>
          {mode === "url" ? (
            <Input id="scanner-content" value={safeContent} onChange={event => setContent(event.target.value)} onKeyDown={event => { if (event.key === "Enter") { event.preventDefault(); analyze(); } }} placeholder="https://example.com" className="scanner-input" />
          ) : (
            <Textarea id="scanner-content" value={safeContent} onChange={event => setContent(event.target.value)} onKeyDown={event => { if ((event.metaKey || event.ctrlKey) && event.key === "Enter") { event.preventDefault(); analyze(); } }} placeholder={mode === "qr" ? "Decoded QR text or URL appears here..." : "Paste a suspicious message here..."} className="scanner-textarea" />
          )}
          {mode === "message" && (
            <div className="upload-row">
              <input type="file" accept=".txt,text/plain" aria-label="Upload message text file" onChange={event => {
                const file = event.target.files?.[0];
                if (!file) return;
                const reader = new FileReader();
                reader.onload = () => setContent(String(reader.result));
                reader.onerror = () => toast.error("We could not read that text file.");
                reader.readAsText(file);
              }} />
              <span><FileUp size={14} /> Optional .txt upload</span>
            </div>
          )}
          <div className="scanner-footer">
            <span>We never automatically navigate to submitted links.</span>
            <Button onClick={analyze} disabled={pending || safeContent.trim().length < 3} className="primary-cta">
              {pending ? <><Loader2 size={16} className="spin" /> Analyzing...</> : <>Analyze {mode === "url" ? "URL" : mode === "qr" ? "QR content" : "message"}</>}
            </Button>
          </div>
        </section>
        <aside className="scanner-info">
          <div className="info-icon"><CheckCircle2 size={20} /></div>
          <h3>Transparent by design</h3>
          <p>Every assessment shows the matched signal, its severity, and the points it added. No black-box verdicts.</p>
          <div className="info-list"><span>✓ No URLs opened</span><span>✓ No payments performed</span><span>✓ No passwords or codes stored</span></div>
        </aside>
      </div>
      <ResultPanel result={result} />
    </div>
  );
}

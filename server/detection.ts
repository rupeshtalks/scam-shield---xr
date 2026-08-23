export type InputType = "message" | "url" | "qr";
export type RiskLevel = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";

export type DetectionSignal = {
  key: string;
  name: string;
  severity: "LOW" | "MEDIUM" | "HIGH";
  weight: number;
  explanation: string;
  matches: string[];
};

export type DetectionResult = {
  inputType: InputType;
  content: string;
  riskScore: number;
  riskLevel: RiskLevel;
  category: string;
  confidence: number;
  signals: DetectionSignal[];
  suspiciousEntities: {
    urls: string[];
    phoneNumbers: string[];
    emailAddresses: string[];
    phrases: string[];
  };
  explanation: string;
  recommendedAction: string;
  analysisMethod: "RULE_ENGINE" | "AI_PLUS_RULES";
};

type Rule = Omit<DetectionSignal, "matches"> & { patterns: RegExp[] };

const rules: Rule[] = [
  { key: "urgent_language", name: "Urgent language", severity: "HIGH", weight: 15, patterns: [/immediately|urgent|act now|today|within \d+ hours|last warning|blocked today/i], explanation: "Pressure to act quickly can prevent a careful verification step." },
  { key: "credential_request", name: "Credential request", severity: "HIGH", weight: 25, patterns: [/password|passcode|login details|user(name)? and password|verify your account/i], explanation: "Legitimate organizations rarely ask for login secrets through unsolicited messages." },
  { key: "otp_request", name: "OTP request", severity: "HIGH", weight: 25, patterns: [/otp|one[- ]time password|verification code|share the code|send the code/i], explanation: "Sharing a one-time code can allow an attacker to approve a login or transaction." },
  { key: "payment_request", name: "Payment request", severity: "HIGH", weight: 25, patterns: [/upi|pay now|send (?:money|payment)|bank transfer|collect request|refund fee|processing fee|card details/i], explanation: "Unexpected payment instructions are a common social-engineering pattern." },
  { key: "impersonation", name: "Impersonation or account claim", severity: "MEDIUM", weight: 20, patterns: [/your bank|bank account|customer support|official notice|kyc|tax department|courier|delivery partner|hr team/i], explanation: "The message invokes a trusted brand, service, or authority without independent verification." },
  { key: "threat_language", name: "Threat or consequence", severity: "HIGH", weight: 20, patterns: [/will be blocked|account will close|legal action|penalty|suspended|arrest|fine/i], explanation: "Threats and negative consequences are used to make recipients bypass normal caution." },
  { key: "prize_scam", name: "Prize or reward bait", severity: "MEDIUM", weight: 20, patterns: [/congratulations|winner|won a prize|cashback|lottery|reward/i], explanation: "Unexpected rewards often lead to requests for payment, identity data, or links." },
  { key: "delivery_scam", name: "Delivery scam language", severity: "MEDIUM", weight: 15, patterns: [/parcel|package|delivery failed|customs|reschedule delivery/i], explanation: "Delivery-themed lures commonly use small fees or links to capture payment details." },
  { key: "job_scam", name: "Job scam language", severity: "MEDIUM", weight: 15, patterns: [/work from home|part[- ]time job|selected for a job|registration fee|earn \$?\d+/i], explanation: "Unexpected job offers paired with fees or sensitive-data requests deserve verification." },
  { key: "apk_link", name: "APK or risky attachment", severity: "HIGH", weight: 30, patterns: [/\.apk\b|install this app|download the application|attachment/i], explanation: "Untrusted app packages or attachments can install malware or steal information." },
  { key: "shortened_url", name: "Shortened URL", severity: "HIGH", weight: 20, patterns: [/(?:bit\.ly|tinyurl\.com|t\.co|goo\.gl|rb\.gy)\//i], explanation: "Short links hide the destination and make independent verification harder." },
];

const urlsIn = (text: string) => text.match(/https?:\/\/[^\s<]+/gi)?.map(url => url.replace(/[),.;]+$/, "")) ?? [];
const phonesIn = (text: string) => text.match(/(?:\+?\d[\d\s().-]{8,}\d)/g)?.map(value => value.trim()) ?? [];
const emailsIn = (text: string) => text.match(/[\w.+-]+@[\w-]+\.[\w.-]+/gi) ?? [];

function level(score: number): RiskLevel {
  if (score >= 75) return "CRITICAL";
  if (score >= 50) return "HIGH";
  if (score >= 25) return "MEDIUM";
  return "LOW";
}

function category(signals: DetectionSignal[], inputType: InputType) {
  if (signals.some(s => ["payment_request", "impersonation"].includes(s.key))) return "Phishing / Financial Scam";
  if (signals.some(s => s.key === "apk_link")) return "Malware / Unsafe Download";
  if (signals.some(s => ["delivery_scam", "job_scam", "prize_scam"].includes(s.key))) return "Social Engineering Scam";
  if (inputType === "url") return "Suspicious Link Assessment";
  return "General Message Risk";
}

export function analyzeContent(content: string, inputType: InputType = "message"): DetectionResult {
  if (typeof content !== "string") throw new Error("Message content is required.");
  const normalized = content.trim();
  if (normalized.length < 3) throw new Error("Please enter at least 3 characters.");
  if (normalized.length > 10000) throw new Error("Content is too long.");
  const urls = urlsIn(normalized);
  const urlSignals: DetectionSignal[] = [];
  if (urls.length) {
    const suspicious = urls.some(raw => {
      try {
        const url = new URL(raw);
        return url.protocol !== "https:" || /^\d{1,3}(?:\.\d{1,3}){3}$/.test(url.hostname) || /\.apk$|bit\.ly|tinyurl|t\.co|verify|login|secure|wallet/i.test(url.href) || url.hostname.split(".").length > 3;
      } catch { return true; }
    });
    if (suspicious) urlSignals.push({ key: "suspicious_url", name: "Suspicious URL", severity: "HIGH", weight: 25, explanation: "The destination uses patterns that can conceal or imitate a trusted service.", matches: urls });
  }
  const signals = [...urlSignals, ...rules.flatMap(rule => {
    const matches = rule.patterns.flatMap(pattern => {
      const match = normalized.match(pattern);
      return match ? Array.from(match).filter((value): value is string => typeof value === "string") : [];
    }).map(value => value.trim()).filter(Boolean);
    return matches.length ? [{ ...rule, matches }] : [];
  })];
  const unique = signals.filter((signal, index, all) => all.findIndex(other => other.key === signal.key) === index);
  const score = Math.min(100, unique.reduce((sum, signal) => sum + signal.weight, 0));
  const riskLevel = level(score);
  const confidence = Math.min(98, Math.max(55, 58 + unique.length * 7 + (urls.length ? 5 : 0)));
  const phrases = unique.flatMap(signal => signal.matches).slice(0, 12);
  const explanation = unique.length
    ? `This ${inputType === "url" ? "URL" : "content"} combines ${unique.slice(0, 3).map(signal => signal.name.toLowerCase()).join(", ")}${unique.length > 3 ? " and other signals" : ""}. These patterns are commonly associated with social engineering, phishing, or unsafe links.`
    : "No strong scam indicators were found by the local rules. Still verify unexpected requests through an independent, trusted channel before taking action.";
  const recommendedAction = score >= 50
    ? "Do not click, reply, install anything, or share codes or payment details. Verify the sender using a trusted channel and report the message if appropriate."
    : "Pause before acting, confirm the sender and destination independently, and avoid sharing sensitive information from an unsolicited request.";
  return {
    inputType,
    content: normalized,
    riskScore: score,
    riskLevel,
    category: category(unique, inputType),
    confidence,
    signals: unique.map(signal => ({ key: signal.key, name: signal.name, severity: signal.severity, weight: signal.weight, explanation: signal.explanation, matches: signal.matches })),
    suspiciousEntities: { urls, phoneNumbers: phonesIn(normalized), emailAddresses: emailsIn(normalized), phrases },
    explanation,
    recommendedAction,
    analysisMethod: "RULE_ENGINE",
  };
}

export function analyzeUrl(content: string) {
  try {
    if (typeof content !== "string" || content.trim().length === 0) throw new Error("Invalid URL");
    const parsed = new URL(content.trim());
    if (!/^https?:$/.test(parsed.protocol)) throw new Error("Unsupported protocol");
    const result = analyzeContent(parsed.toString(), "url");
    const urlSignals: DetectionSignal[] = [...result.signals];
    if (parsed.protocol !== "https:") urlSignals.push({ key: "no_https", name: "No HTTPS", severity: "MEDIUM", weight: 15, explanation: "The URL does not use encrypted HTTPS transport.", matches: [parsed.protocol] });
    if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(parsed.hostname)) urlSignals.push({ key: "ip_host", name: "IP-based destination", severity: "HIGH", weight: 20, explanation: "An IP address destination is harder to attribute to a trusted organization.", matches: [parsed.hostname] });
    const score = Math.min(100, urlSignals.reduce((sum, signal) => sum + signal.weight, 0));
    return { ...result, riskScore: score, riskLevel: level(score), signals: urlSignals, category: "Suspicious Link Assessment", analysisMethod: "RULE_ENGINE" as const };
  } catch { throw new Error("Invalid URL"); }
}

import { z } from "zod";
import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { protectedProcedure, publicProcedure, router } from "./_core/trpc";
import { analyzeContent, analyzeUrl, InputType } from "./detection";
import { clearAnalyses, getAnalysisStats, listAnalyses, saveAnalysis } from "./db";
import { enrichWithGemini } from "./gemini";
import { ENV } from "./_core/env";

const safeText = (value: unknown) => typeof value === "string" ? value : "";
const contentInput = z.object({ content: z.preprocess(safeText, z.string().trim().min(3, "Please enter at least 3 characters.").max(10000, "Content is too long.")) });
const urlInput = z.object({ content: z.preprocess(safeText, z.string().trim().min(1, "Please enter a URL.").max(2048, "URL is too long.")) });
const testMessages = [
  { id: "safe-bank", label: "Safe banking notification", type: "message", content: "Your monthly account statement is ready in the official banking app. No action is required." },
  { id: "kyc-scam", label: "Fake KYC scam", type: "message", content: "[DEMO] Your account requires immediate verification. Your KYC may expire today. Please verify your account using the provided link." },
  { id: "delivery-scam", label: "Fake delivery scam", type: "message", content: "Your parcel delivery failed. Pay a small rescheduling fee at https://bit.ly/delivery-check to receive your package." },
  { id: "prize-scam", label: "Fake prize scam", type: "message", content: "Congratulations, you won a cashback reward! Pay the processing fee now to claim your prize." },
  { id: "job-scam", label: "Fake job scam", type: "message", content: "You have been selected for a work from home job. Send the registration fee to start earning today." },
  { id: "otp-scam", label: "OTP scam", type: "message", content: "Customer support: share the OTP you just received so we can keep your account active." },
  { id: "upi-scam", label: "UPI payment scam", type: "message", content: "Your refund is waiting. Approve this UPI collect request and send payment immediately." },
  { id: "support-scam", label: "Fake customer support", type: "message", content: "Official bank support here. Verify your account by sending your password and card details." },
  { id: "apk-scam", label: "Suspicious APK link", type: "message", content: "Install this APK immediately to prevent your account from being blocked: http://198.51.100.10/update.apk" },
  { id: "safe-appointment", label: "Safe appointment reminder", type: "message", content: "Reminder: your appointment is tomorrow at 10:30 AM. View details in the clinic's official app." },
] as const;

function persisted(userId: number, inputType: InputType, result: ReturnType<typeof analyzeContent>) {
  return saveAnalysis({ userId, inputType, content: result.content, preview: result.content.slice(0, 240), riskScore: result.riskScore, riskLevel: result.riskLevel, category: result.category, confidence: result.confidence, signalsJson: JSON.stringify(result.signals), entitiesJson: JSON.stringify(result.suspiciousEntities), explanation: result.explanation, recommendedAction: result.recommendedAction, analysisMethod: result.analysisMethod });
}

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => { const cookieOptions = getSessionCookieOptions(ctx.req); ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 }); return { success: true } as const; }),
  }),
  demo: router({
    testMessages: publicProcedure.query(() => testMessages),
  }),
  analysis: router({
    status: protectedProcedure.query(() => ({ aiEnabled: ENV.geminiEnabled, model: ENV.geminiModel })),
    stats: protectedProcedure.query(({ ctx }) => getAnalysisStats(ctx.user.id)),
    history: protectedProcedure.input(z.object({ search: z.string().optional(), riskLevel: z.string().optional(), inputType: z.string().optional(), sort: z.enum(["newest", "oldest"]).optional() }).optional()).query(({ ctx, input }) => listAnalyses(ctx.user.id, input)),
    clearHistory: protectedProcedure.mutation(({ ctx }) => clearAnalyses(ctx.user.id)),
    message: protectedProcedure.input(contentInput).mutation(async ({ ctx, input }) => { const result = await enrichWithGemini(analyzeContent(input.content, "message")); await persisted(ctx.user.id, "message", result); return result; }),
    url: protectedProcedure.input(urlInput).mutation(async ({ ctx, input }) => { const result = await enrichWithGemini(analyzeUrl(input.content)); await persisted(ctx.user.id, "url", result); return result; }),
    qr: protectedProcedure.input(contentInput).mutation(async ({ ctx, input }) => { const result = await enrichWithGemini(analyzeContent(input.content, "qr")); await persisted(ctx.user.id, "qr", result); return result; }),
  }),
});

export type AppRouter = typeof appRouter;

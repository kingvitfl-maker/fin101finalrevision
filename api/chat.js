// FIN101 Context-Aware AI Study Tutor Chat — POST /api/chat
// Multi-provider failover: Groq -> OpenRouter -> TokenRouter -> Groq Llama 3.3 fallback
// Dual rate limiting: 10 questions per chapter/section per IP (24h) + 6 req/min burst guard
import { getClientIp, readAnalyticsState } from "./_store.js";

const CHAPTER_LIMIT = 10;
const CHAPTER_WINDOW_MS = 24 * 60 * 60 * 1000;
const BURST_LIMIT = 6;
const BURST_WINDOW_MS = 60 * 1000;

const chapterHits = new Map(); // key: `${ip}::${sectionKey}` -> { count, resetAt }
const burstHits = new Map();   // key: ip -> { count, resetAt }

function corsHeaders() {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Cache-Control": "no-store",
  };
}

function checkBurstLimit(ip) {
  const now = Date.now();
  const e = burstHits.get(ip) || { count: 0, resetAt: now + BURST_WINDOW_MS };
  if (now > e.resetAt) {
    e.count = 0;
    e.resetAt = now + BURST_WINDOW_MS;
  }
  e.count += 1;
  burstHits.set(ip, e);
  if (burstHits.size > 600) {
    for (const [k, v] of burstHits) {
      if (now > v.resetAt) burstHits.delete(k);
    }
  }
  return e.count > BURST_LIMIT;
}

function getChapterQuota(ip, sectionKey) {
  const now = Date.now();
  const key = `${ip}::${sectionKey}`;
  const e = chapterHits.get(key) || { count: 0, resetAt: now + CHAPTER_WINDOW_MS };
  if (now > e.resetAt) {
    e.count = 0;
    e.resetAt = now + CHAPTER_WINDOW_MS;
  }
  chapterHits.set(key, e);
  if (chapterHits.size > 2000) {
    for (const [k, v] of chapterHits) {
      if (now > v.resetAt) chapterHits.delete(k);
    }
  }
  return e;
}

async function callProvider({ name, url, apiKey, model, extraHeaders, messages, timeoutMs = 18000 }) {
  if (!apiKey) throw new Error(`${name}: missing key`);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: "POST",
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
        ...(extraHeaders || {}),
      },
      body: JSON.stringify({
        model,
        temperature: 0.35,
        max_tokens: 750,
        messages,
      }),
    });
    if (!res.ok) throw new Error(`${name} HTTP ${res.status}`);
    const data = await res.json();
    const raw = data?.choices?.[0]?.message?.content || "";
    const cleaned = raw.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
    if (!cleaned) throw new Error(`${name}: empty response`);
    return cleaned;
  } finally {
    clearTimeout(timer);
  }
}

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: corsHeaders() });
}

export async function POST(request) {
  const headers = corsHeaders();
  try {
    const ip = getClientIp(request);

    const analytics = await readAnalyticsState().catch(() => null);
    if (analytics?.blockedIps?.[ip]) {
      return Response.json(
        { error: "Access restricted by administrator." },
        { status: 403, headers }
      );
    }

    if (checkBurstLimit(ip)) {
      return Response.json(
        { error: "You're asking too fast — please wait a few seconds before your next question." },
        { status: 429, headers }
      );
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body.question !== "string") {
      return Response.json({ error: "Missing question." }, { status: 400, headers });
    }

    const sectionKey = String(body.sectionKey || "general").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 32) || "general";
    const pageTitle = String(body.pageTitle || "FIN101 Fundamentals of Microeconomics").slice(0, 180);
    const pageContext = String(body.pageContext || "").slice(0, 3600);
    const question = body.question.trim().slice(0, 800);

    if (question.length < 2) {
      return Response.json({ error: "Please type your question first." }, { status: 400, headers });
    }

    const quota = getChapterQuota(ip, sectionKey);
    if (quota.count >= CHAPTER_LIMIT) {
      return Response.json(
        {
          error: `You reached the ${CHAPTER_LIMIT}-question limit for this section to keep the free AI fast for everyone. Switch to another chapter or try again later.`,
          remaining: 0,
          limit: CHAPTER_LIMIT,
        },
        { status: 429, headers }
      );
    }

    const rawHistory = Array.isArray(body.history) ? body.history.slice(-4) : [];
    const safeHistory = rawHistory
      .filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
      .map((m) => ({ role: m.role, content: m.content.slice(0, 900) }));

    const systemPrompt = `You are a warm, brilliant, patient FIN101 Fundamentals of Microeconomics Tutor (Dr. Maha Asfour & Dr. Rania Anis course; Perfect Competition is excluded from the final).
The student is currently viewing: "${pageTitle}".

CURRENT PAGE CONTENT (use this as your primary reference):
${pageContext || "General FIN101 Microeconomics study hub."}

TUTORING RULES:
- Directly explain whatever part of THIS page/chapter the student is confused about!
- Language: If the student writes in Arabic (or asks in Egyptian Arabic), explain warmly in clear Egyptian Arabic while keeping the official English exam terms in parentheses (e.g., Demand Curve, Equilibrium Price P*, Midpoint PED). If the student writes in English, reply in crisp, clear English.
- FORMATTING (VERY IMPORTANT):
  * NEVER use Markdown pipe tables (no "| ... |" and no "|---|---|" lines!) and NEVER use "---" divider lines.
  * Write like a friendly human tutor in a narrow chat window: short bold section headings + clean bullet points or numbered points (1., 2., 3.).
  * Keep each bullet short, scannable, and easy to read on mobile & desktop, with 1 quick real-world or numerical example when helpful.
- Write ALL math in clean plain text using Unicode symbols (×, ÷, Δ, →, ⇒, −, |PED| > 1). NEVER use raw LaTeX syntax like \\frac, \\text, \\[, \\], or $...$.
- Stay strictly focused on FIN101 Microeconomics.`;

    const messages = [
      { role: "system", content: systemPrompt },
      ...safeHistory,
      { role: "user", content: question },
    ];

    const providers = [
      {
        name: "groq",
        url: "https://api.groq.com/openai/v1/chat/completions",
        apiKey: process.env.GROQ_API_KEY,
        model: process.env.GROQ_MODEL || "openai/gpt-oss-120b",
      },
      {
        name: "openrouter",
        url: "https://openrouter.ai/api/v1/chat/completions",
        apiKey: process.env.OPENROUTER_API_KEY,
        model: process.env.OPENROUTER_MODEL || "z-ai/glm-5.3-flash:free",
        extraHeaders: {
          "HTTP-Referer": "https://fin101finalrevision.vercel.app",
          "X-Title": "FIN101 Microeconomics Study Hub",
        },
      },
      {
        name: "tokenrouter",
        url: "https://api.tokenrouter.com/v1/chat/completions",
        apiKey: process.env.TOKENROUTER_API_KEY,
        model: process.env.TOKENROUTER_MODEL || "deepseek/deepseek-v4.1-flash-1214-free",
      },
      {
        name: "groq-fallback",
        url: "https://api.groq.com/openai/v1/chat/completions",
        apiKey: process.env.GROQ_API_KEY,
        model: "llama-3.3-70b-versatile",
      },
    ];

    for (const p of providers) {
      if (!p.apiKey) continue;
      try {
        const reply = await callProvider({ ...p, messages });
        quota.count += 1;
        const remaining = Math.max(0, CHAPTER_LIMIT - quota.count);
        return Response.json(
          {
            reply,
            remaining,
            limit: CHAPTER_LIMIT,
            sectionKey,
            provider: p.name.replace("-fallback", ""),
          },
          { status: 200, headers }
        );
      } catch {
        // Cascade silently to next provider
      }
    }

    return Response.json(
      { error: "All AI providers are busy right now — please try again in a few seconds." },
      { status: 503, headers }
    );
  } catch {
    return Response.json(
      { error: "Unable to answer right now. Please try again." },
      { status: 500, headers }
    );
  }
}

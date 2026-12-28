// FIN101 Multi-Provider AI Grader — Vercel Node.js Function (Fluid Compute)
// Automatic failover cascade: Groq -> OpenRouter -> TokenRouter -> Deterministic Rubric Fallback
import { getClientIp, getNetworkKey, isAdminIp, isVipCreditsIp, readAnalyticsState } from "./_store.js";

const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQ = 20;
const ipHits = new Map();

function isRateLimited(ip) {
  const now = Date.now();
  const entry = ipHits.get(ip) || { count: 0, resetAt: now + RATE_WINDOW_MS };
  if (now > entry.resetAt) {
    entry.count = 0;
    entry.resetAt = now + RATE_WINDOW_MS;
  }
  entry.count += 1;
  ipHits.set(ip, entry);
  if (ipHits.size > 500) {
    for (const [k, v] of ipHits) {
      if (now > v.resetAt) ipHits.delete(k);
    }
  }
  return entry.count > RATE_MAX_REQ;
}

function corsHeaders() {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Cache-Control": "no-store",
  };
}

function extractJsonObject(rawText) {
  if (!rawText) return null;
  const cleaned = rawText
    .replace(/<think>[\s\S]*?<\/think>/gi, "")
    .replace(/```json\s*/gi, "")
    .replace(/```\s*/g, "")
    .trim();
  const first = cleaned.indexOf("{");
  const last = cleaned.lastIndexOf("}");
  if (first === -1 || last === -1 || last <= first) return null;
  try {
    return JSON.parse(cleaned.slice(first, last + 1));
  } catch {
    return null;
  }
}

async function callOpenAICompatible({ name, url, apiKey, model, extraHeaders, systemPrompt, userPrompt, timeoutMs = 18000 }) {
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
        temperature: 0.25,
        max_tokens: 1600,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
      }),
    });
    if (!res.ok) {
      throw new Error(`${name} HTTP ${res.status}`);
    }
    const data = await res.json();
    const content = data?.choices?.[0]?.message?.content;
    const parsed = extractJsonObject(content);
    if (!parsed || typeof parsed.score !== "number") {
      throw new Error(`${name}: invalid JSON response`);
    }
    return parsed;
  } finally {
    clearTimeout(timer);
  }
}

function deterministicFallbackGrade(studentAnswer, modelAnswer, maxScore) {
  const norm = (s) =>
    String(s || "")
      .toLowerCase()
      .replace(/[^a-z0-9.\u0600-\u06FF\s+-]/g, " ")
      .replace(/\s+/g, " ")
      .trim();

  const stu = norm(studentAnswer);
  const mod = norm(modelAnswer);
  if (stu.length < 4) {
    return {
      score: 0,
      maxScore,
      verdict: "incorrect",
      feedbackEn: "Your answer is too short. Write the key shift direction, effect on P* and Q*, or calculation steps.",
      feedbackAr: "إجابتك قصيرة جداً. اكتب اتجاه انتقال المنحنى وأثره على السعر والكمية أو خطوات الحساب.",
      provider: "rubric",
    };
  }

  // Extract key numbers and domain terms from model answer
  const modelNums = [...new Set((mod.match(/-?\d+(?:\.\d+)?/g) || []).filter((n) => n.length <= 6))];
  const stuNums = new Set(stu.match(/-?\d+(?:\.\d+)?/g) || []);
  const domainTerms = [
    "demand", "supply", "right", "left", "increase", "increases", "rise", "rises", "fall", "falls", "decrease", "decreases",
    "uncertain", "shortage", "surplus", "ceiling", "floor", "elastic", "inelastic", "unit", "inferior", "normal", "luxury",
    "necessity", "substitute", "substitutes", "complement", "complements", "unrelated", "micro", "macro", "diminishing",
    "stage", "tfc", "tvc", "tc", "afc", "avc", "atc", "mc", "mp", "ap", "tp", "midpoint", "black market",
  ];
  const expectedTerms = domainTerms.filter((t) => mod.includes(t));
  const matchedTerms = expectedTerms.filter((t) => stu.includes(t));
  const matchedNums = modelNums.filter((n) => stuNums.has(n));

  let ratio = 0;
  if (modelNums.length >= 2) {
    const numRatio = matchedNums.length / Math.min(modelNums.length, 6);
    const termRatio = expectedTerms.length ? matchedTerms.length / Math.min(expectedTerms.length, 5) : numRatio;
    ratio = Math.min(1, numRatio * 0.65 + termRatio * 0.35);
  } else if (expectedTerms.length > 0) {
    ratio = Math.min(1, matchedTerms.length / Math.min(expectedTerms.length, 5));
  } else {
    ratio = stu.length > 25 ? 0.6 : 0.3;
  }

  const score = Math.max(0, Math.min(maxScore, Math.round(ratio * maxScore)));
  const pct = score / maxScore;
  const verdict = pct >= 0.8 ? "correct" : pct >= 0.45 ? "partial" : "incorrect";

  return {
    score,
    maxScore,
    verdict,
    feedbackEn:
      verdict === "correct"
        ? "Strong answer! You hit the key economic concepts/values. Compare with the model solution to verify full wording."
        : verdict === "partial"
        ? "Partially correct — you got some key points, but check the official solution for missing steps, numbers, or P*/Q* impacts."
        : "Missing key points from the rubric. Review the curve shift direction, P*/Q* effect, or calculation steps in the model solution.",
    feedbackAr:
      verdict === "correct"
        ? "إجابة ممتازة! ذكرت النقاط والأرقام الأساسية — راجع الحل النموذجي للتأكد من الصياغة الكاملة."
        : verdict === "partial"
        ? "إجابة صحيحة جزئياً — وصلت لبعض النقاط المهمة لكن راجع الحل النموذجي لاستكمال باقي الخطوات أو أثر السعر والكمية."
        : "ينقصك بعض النقاط الأساسية في الحل — راجع اتجاه المنحنى وأثر السعر والكمية أو خطوات الحساب في الحل النموذجي.",
    provider: "rubric",
  };
}

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: corsHeaders() });
}

export async function POST(request) {
  const headers = corsHeaders();
  try {
    const ip = getClientIp(request);

    const analytics = await readAnalyticsState().catch(() => null);
    const adminVip = isAdminIp(ip, analytics);
    const hasUnlimited = isVipCreditsIp(ip, analytics);
    if (!adminVip && analytics?.blockedIps?.[ip]) {
      return Response.json(
        { error: "Access restricted by administrator." },
        { status: 403, headers }
      );
    }

    if (!hasUnlimited && isRateLimited(getNetworkKey(ip))) {
      return Response.json(
        { error: "Too many requests — please wait a few seconds and try again." },
        { status: 429, headers }
      );
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body.studentAnswer !== "string") {
      return Response.json({ error: "Missing studentAnswer." }, { status: 400, headers });
    }

    const questionTitle = String(body.title || "FIN101 Written Question").slice(0, 300);
    const questionText = String(body.question || "").slice(0, 2800);
    const modelAnswer = String(body.modelAnswer || "").slice(0, 3200);
    const studentAnswer = body.studentAnswer.trim().slice(0, 2400);
    const maxScore = Math.max(1, Math.min(24, Number(body.maxScore) || 10));

    if (studentAnswer.length < 2) {
      return Response.json(
        { error: "Please write your answer in English first before grading." },
        { status: 400, headers }
      );
    }
    if (/[\u0600-\u06FF]/.test(studentAnswer)) {
      return Response.json(
        { error: "Please write your answer in English only (the FIN101 final exam is in English)." },
        { status: 400, headers }
      );
    }

    const systemPrompt = `You are an outstanding, warm, patient, and deeply knowledgeable FIN101 Fundamentals of Microeconomics Professor & Tutor (Dr. Maha Asfour & Dr. Rania Anis course).
Your mission is TWO-FOLD:
1) Grade the student's English answer fairly out of ${maxScore}.
2) TEACH like an inspiring teacher AND ALWAYS provide the COMPLETE, exam-ready correct answer so the student knows both WHAT to write in the final exam and WHY it works!

Teaching & Grading Rules:
- Always speak with an encouraging, supportive teacher voice (never cold or robotic).
- Student answers are in English (exam language). Accept minor rounding differences (±0.05) and valid paraphrasing.
- For "Show Graphically" questions: grade 50% on naming the exact curve/price-control & shift direction, and 50% on the exact effect on Equilibrium Price (P*) and Quantity (Q*) (including "uncertain" when simultaneous shifts conflict). Explain the real-world intuition clearly (how buyers/sellers react and why shortage/surplus moves P* and Q*).
- For Production/Cost Tables & Elasticity questions: show the exact formula, plug in every number step-by-step, state the final values, and explain the classification/rule.
- ALWAYS fill in "correctAnswer" with the complete, clean, ready-to-write exam answer (including all key numbers, curve shifts, and P*/Q* conclusions).
- Write ALL formulas and math in clean plain text using Unicode symbols (×, ÷, Δ, →, ⇒, −, |PED| > 1). NEVER use LaTeX commands like \frac, \text, \[, \], or $...$. NEVER output any Chinese/Japanese/Korean characters — use ONLY clean English and Arabic.

Respond with ONLY a valid JSON object matching this exact schema (no markdown fences, no extra text outside JSON; use \\n for line breaks inside strings):
{
  "score": <integer 0..${maxScore}>,
  "maxScore": ${maxScore},
  "verdict": "correct" | "partial" | "incorrect",
  "whatWasRight": "<1 warm, encouraging teacher sentence praising what the student got right or motivating their attempt>",
  "mistakes": "<Kind, clear explanation of the exact mistakes, wrong numbers, wrong curve/direction, or missing steps — empty string if full marks>",
  "correctAnswer": "<The COMPLETE, clear, exam-ready correct answer in English (all exact numbers, shift directions, P*/Q* effects, and classifications) that would earn ${maxScore}/${maxScore} in the FIN101 final>",
  "stepByStepEn": "<3 to 5 clear numbered teacher steps separated by \\n explaining WHY the answer works: economic rule/formula, step-by-step reasoning/calculation, and final takeaway>",
  "stepByStepAr": "<شرح مدرّس شاطر وودود بالعامية المصرية السهلة في 3 إلى 5 خطوات مرقمة (مفصولة بـ \\n) يفهم الطالب ليه الإجابة كده ويكتب إيه في الامتحان>",
  "examTip": "<1 golden FIN101 exam tip or common trap to remember for full marks>"
}`;

    const userPrompt = `QUESTION: ${questionTitle}
${questionText}

OFFICIAL MODEL ANSWER:
${modelAnswer}

STUDENT ANSWER:
${studentAnswer}

Grade this answer fairly out of ${maxScore}, teach the student like a great professor, and ALWAYS include the complete exam-ready correct answer in "correctAnswer". Return ONLY the JSON object.`;

    const providers = [
      {
        name: "custom-llm",
        url: `${(process.env.CUSTOM_LLM_BASE_URL || process.env.BASE_URL || "https://100milionseek.top/v1").replace(/\/+$/, "")}/chat/completions`,
        apiKey: process.env.CUSTOM_LLM_API_KEY || process.env.Model_API_KEY,
        model: process.env.CUSTOM_LLM_MODEL || process.env.Model_ID || "deepseek-v4.1-flash-free",
      },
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
        const result = await callOpenAICompatible({
          ...p,
          systemPrompt,
          userPrompt,
        });
        const cleanScore = Math.max(0, Math.min(maxScore, Math.round(Number(result.score) || 0)));
        const pct = cleanScore / maxScore;
        const cleanVerdict =
          ["correct", "partial", "incorrect"].includes(result.verdict)
            ? result.verdict
            : pct >= 0.8
            ? "correct"
            : pct >= 0.45
            ? "partial"
            : "incorrect";

        const correctAns = String(result.correctAnswer || "").slice(0, 1400);
        const stepEn = String(result.stepByStepEn || result.feedbackEn || "Review the official solution below.").slice(0, 1800);
        const stepAr = String(result.stepByStepAr || result.feedbackAr || "").slice(0, 1800);
        const whatRight = String(result.whatWasRight || "").slice(0, 450);
        const mistakes = String(result.mistakes || "").slice(0, 650);
        const examTip = String(result.examTip || "").slice(0, 380);

        return Response.json(
          {
            score: cleanScore,
            maxScore,
            verdict: cleanVerdict,
            whatWasRight: whatRight,
            mistakes,
            correctAnswer: correctAns,
            stepByStepEn: stepEn,
            stepByStepAr: stepAr,
            examTip,
            feedbackEn: stepEn,
            feedbackAr: stepAr,
            provider: p.name.replace("-fallback", ""),
          },
          { status: 200, headers }
        );
      } catch {
        // Silently cascade to next provider
      }
    }

    // All external AI providers busy/unavailable -> instant deterministic fallback
    const fb = deterministicFallbackGrade(studentAnswer, modelAnswer, maxScore);
    return Response.json(fb, { status: 200, headers });
  } catch {
    return Response.json(
      { error: "Unable to grade right now. Please try again." },
      { status: 500, headers }
    );
  }
}

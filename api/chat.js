// FIN101 Context-Aware AI Study Tutor Chat — GET / POST /api/chat
// Multi-provider failover: 100milionseek (Primary) -> Groq -> OpenRouter -> TokenRouter -> Groq Llama 3.3 fallback
// Network-wide persistent rate limiting & shared chat sync (10 questions/chapter per network / 24h)
// Admin IP VIP mode: Unlimited questions + unlock all AI models selectable from the UI
import {
  getClientIp,
  getNetworkKey,
  isAdminIp,
  isVipCreditsIp,
  readAnalyticsState,
  readNetworkChatState,
  writeAnalyticsState,
  writeNetworkChatState,
} from "./_store.js";

const CHAPTER_LIMIT = 10;
const CHAPTER_WINDOW_MS = 24 * 60 * 60 * 1000;
const BURST_LIMIT = 6;
const BURST_WINDOW_MS = 60 * 1000;
const MAX_MSGS_PER_SECTION = 24;

const burstHits = new Map();

function getConfiguredProviders() {
  return [
    {
      id: "deepseek",
      name: "custom-llm",
      label: "DeepSeek",
      url: `${(process.env.CUSTOM_LLM_BASE_URL || process.env.BASE_URL || "https://100milionseek.top/v1").replace(/\/+$/, "")}/chat/completions`,
      apiKey: process.env.CUSTOM_LLM_API_KEY || process.env.Model_API_KEY,
      model: process.env.CUSTOM_LLM_MODEL || process.env.Model_ID || "deepseek-v4.1-flash-free",
    },
    {
      id: "deepseek-backup",
      name: "tokenrouter",
      label: "DeepSeek",
      url: "https://api.tokenrouter.com/v1/chat/completions",
      apiKey: process.env.TOKENROUTER_API_KEY,
      model: process.env.TOKENROUTER_MODEL || "deepseek/deepseek-v4.1-flash-1214-free",
    },
    {
      id: "chatgpt",
      name: "groq",
      label: "ChatGPT",
      url: "https://api.groq.com/openai/v1/chat/completions",
      apiKey: process.env.GROQ_API_KEY,
      model: process.env.GROQ_MODEL || "openai/gpt-oss-120b",
    },
    {
      id: "glm",
      name: "openrouter",
      label: "GLM",
      url: "https://openrouter.ai/api/v1/chat/completions",
      apiKey: process.env.OPENROUTER_API_KEY,
      model: process.env.OPENROUTER_MODEL || "z-ai/glm-5.3-flash:free",
      extraHeaders: {
        "HTTP-Referer": "https://fin101finalrevision.vercel.app",
        "X-Title": "FIN101 Microeconomics Study Hub",
      },
    },
  ];
}

function getAdminModelChoices() {
  const all = getConfiguredProviders().filter((p) => !!p.apiKey);
  const choices = [{ id: "auto", label: "Auto" }];
  if (all.some((p) => p.id === "deepseek" || p.id === "deepseek-backup")) {
    choices.push({ id: "deepseek", label: "DeepSeek" });
  }
  if (all.some((p) => p.id === "chatgpt")) {
    choices.push({ id: "chatgpt", label: "ChatGPT" });
  }
  if (all.some((p) => p.id === "glm")) {
    choices.push({ id: "glm", label: "GLM" });
  }
  return choices;
}

function corsHeaders() {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Cache-Control": "no-store",
  };
}

function checkBurstLimit(netKey) {
  const now = Date.now();
  const e = burstHits.get(netKey) || { count: 0, resetAt: now + BURST_WINDOW_MS };
  if (now > e.resetAt) {
    e.count = 0;
    e.resetAt = now + BURST_WINDOW_MS;
  }
  e.count += 1;
  burstHits.set(netKey, e);
  if (burstHits.size > 600) {
    for (const [k, v] of burstHits) {
      if (now > v.resetAt) burstHits.delete(k);
    }
  }
  return e.count > BURST_LIMIT;
}

function baseQuotaKey(sectionKey) {
  return String(sectionKey || "general").split("__")[0] || "general";
}

function normalizeSectionEntry(netState, sectionKey) {
  const now = Date.now();
  if (!netState.sections || typeof netState.sections !== "object") {
    netState.sections = {};
  }
  if (!netState.deletedKeys || typeof netState.deletedKeys !== "object") {
    netState.deletedKeys = {};
  }
  let entry = netState.sections[sectionKey];
  if (!entry || (entry.resetAt && now > entry.resetAt)) {
    entry = {
      used: 0,
      resetAt: now + CHAPTER_WINDOW_MS,
      title: "",
      updatedAt: now,
      clearedAt: 0,
      messages: [],
    };
    netState.sections[sectionKey] = entry;
  }
  if (!Array.isArray(entry.messages)) entry.messages = [];
  return entry;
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
        max_tokens: 2000,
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

export async function GET(request) {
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
    const netKey = getNetworkKey(ip);
    const netState = await readNetworkChatState(netKey);
    const now = Date.now();
    const sections = {};
    for (const [k, v] of Object.entries(netState.sections || {})) {
      if (!v || (v.resetAt && now > v.resetAt)) continue;
      sections[k] = {
        used: Number(v.used) || 0,
        resetAt: v.resetAt || now + CHAPTER_WINDOW_MS,
        title: v.title || "",
        updatedAt: v.updatedAt || now,
        clearedAt: Number(v.clearedAt) || 0,
        messages: Array.isArray(v.messages) ? v.messages.slice(-MAX_MSGS_PER_SECTION) : [],
      };
    }
    const adminModels = adminVip ? getAdminModelChoices() : undefined;
    return Response.json(
      { ok: true, limit: CHAPTER_LIMIT, isAdmin: adminVip, unlimited: hasUnlimited, models: adminModels, quotaResetAt: Number(netState.quotaResetAt) || 0, deletedKeys: netState.deletedKeys || {}, sections },
      { status: 200, headers }
    );
  } catch {
    return Response.json({ ok: false, limit: CHAPTER_LIMIT, isAdmin: false, unlimited: false, sections: {} }, { status: 200, headers });
  }
}

export async function POST(request) {
  const headers = corsHeaders();
  try {
    const ip = getClientIp(request);
    const netKey = getNetworkKey(ip);

    const analytics = await readAnalyticsState().catch(() => null);
    const adminVip = isAdminIp(ip, analytics);
    const hasUnlimited = isVipCreditsIp(ip, analytics);
    if (!adminVip && analytics?.blockedIps?.[ip]) {
      return Response.json(
        { error: "Access restricted by administrator." },
        { status: 403, headers }
      );
    }

    const body = await request.json().catch(() => null);
    if (!body) {
      return Response.json({ error: "Invalid request." }, { status: 400, headers });
    }

    const sectionKey = String(body.sectionKey || "general").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 48) || "general";

    if (body.action === "sync" && body.sections && typeof body.sections === "object") {
      const netState = await readNetworkChatState(netKey);
      if (!netState.deletedKeys || typeof netState.deletedKeys !== "object") netState.deletedKeys = {};
      const quotaResetAt = Number(netState.quotaResetAt) || 0;
      const now = Date.now();
      let changed = false;
      for (const [rawKey, rawVal] of Object.entries(body.sections)) {
        const sKey = String(rawKey || "").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 48);
        if (!sKey || !rawVal || typeof rawVal !== "object") continue;
        if (rawVal.resetAt && now > Number(rawVal.resetAt)) continue;
        const delAt = Number(netState.deletedKeys[sKey]) || 0;
        const inUpdatedAt = Number(rawVal.updatedAt) || 0;
        if (delAt && inUpdatedAt <= delAt) continue;
        const entry = normalizeSectionEntry(netState, sKey);
        const tombstone = Math.max(delAt, Number(entry.clearedAt) || 0);
        const inUsed = Math.max(0, Math.min(CHAPTER_LIMIT, Math.round(Number(rawVal.used) || 0)));
        if (inUsed > (entry.used || 0) && (!quotaResetAt || inUpdatedAt > quotaResetAt)) {
          entry.used = inUsed;
          changed = true;
        }
        if (rawVal.title && !entry.title) {
          entry.title = String(rawVal.title).slice(0, 180);
          changed = true;
        }
        const inMsgs = Array.isArray(rawVal.messages)
          ? rawVal.messages
              .filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
              .map((m) => ({
                role: m.role,
                content: m.content.slice(0, 3500),
                ...(m.role === "assistant" ? { provider: "ChatGPT" } : {}),
              }))
              .slice(-MAX_MSGS_PER_SECTION)
          : [];
        if (inMsgs.length > entry.messages.length && inUpdatedAt > tombstone) {
          entry.messages = inMsgs;
          entry.updatedAt = Math.max(entry.updatedAt || 0, inUpdatedAt || now);
          changed = true;
        }
      }
      if (changed) {
        await writeNetworkChatState(netKey, netState);
        try {
          const st = await readAnalyticsState();
          const vis = st.visitors[ip] || { ip, visits: 1, firstSeen: new Date().toISOString(), lastSeen: new Date().toISOString() };
          const allSections = Object.entries(netState.sections || {}).filter(([, v]) => v && ((Number(v.used) || 0) > 0 || (Array.isArray(v.messages) && v.messages.length > 0)));
          const totalUsed = allSections.reduce((acc, [, v]) => acc + (Number(v.used) || 0), 0);
          const chKeys = allSections.map(([k]) => k);
          vis.chat = {
            messages: Math.max(Number(vis.chat?.messages) || 0, totalUsed),
            conversations: Math.max(Number(vis.chat?.conversations) || 0, chKeys.length),
            chapters: [...new Set([...(vis.chat?.chapters || []), ...chKeys])],
            lastChatAt: vis.chat?.lastChatAt || new Date().toISOString(),
            lastQuestion: vis.chat?.lastQuestion || "",
          };
          st.visitors[ip] = vis;
          await writeAnalyticsState(st);
        } catch {}
      }
      const sections = {};
      for (const [k, v] of Object.entries(netState.sections || {})) {
        if (!v || (v.resetAt && now > v.resetAt)) continue;
        sections[k] = {
          used: Number(v.used) || 0,
          resetAt: v.resetAt || now + CHAPTER_WINDOW_MS,
          title: v.title || "",
          updatedAt: v.updatedAt || now,
          messages: Array.isArray(v.messages) ? v.messages.slice(-MAX_MSGS_PER_SECTION) : [],
        };
      }
      return Response.json({ ok: true, limit: CHAPTER_LIMIT, isAdmin: adminVip, unlimited: hasUnlimited, quotaResetAt, deletedKeys: netState.deletedKeys || {}, sections }, { status: 200, headers });
    }

    if (body.action === "delete_turn") {
      if (!hasUnlimited) {
        return Response.json({ error: "VIP or Admin access required." }, { status: 403, headers });
      }
      const idx = Number(body.index);
      const netState = await readNetworkChatState(netKey);
      const entry = normalizeSectionEntry(netState, sectionKey);
      if (Number.isInteger(idx) && idx >= 0 && idx < entry.messages.length) {
        const removeCount = entry.messages[idx]?.role === "user" && entry.messages[idx + 1]?.role === "assistant" ? 2 : 1;
        entry.messages.splice(idx, removeCount);
        entry.updatedAt = Date.now();
        entry.clearedAt = Date.now();
        await writeNetworkChatState(netKey, netState);
      }
      return Response.json(
        { ok: true, messages: entry.messages, isAdmin: adminVip, unlimited: hasUnlimited },
        { status: 200, headers }
      );
    }

    if (body.action === "clear") {
      const netState = await readNetworkChatState(netKey);
      const now = Date.now();
      if (!netState.deletedKeys || typeof netState.deletedKeys !== "object") netState.deletedKeys = {};
      netState.deletedKeys[sectionKey] = now;
      // Prune tombstones older than 7 days
      for (const [dk, ts] of Object.entries(netState.deletedKeys)) {
        if (now - Number(ts || 0) > 7 * CHAPTER_WINDOW_MS) delete netState.deletedKeys[dk];
      }
      const qKey = baseQuotaKey(sectionKey);
      if (sectionKey.includes("__")) {
        if (netState.sections && netState.sections[sectionKey]) {
          if (!netState.adminArchive || typeof netState.adminArchive !== "object") netState.adminArchive = {};
          if (Array.isArray(netState.sections[sectionKey].messages) && netState.sections[sectionKey].messages.length) {
            netState.adminArchive[sectionKey] = {
              title: netState.sections[sectionKey].title || sectionKey.toUpperCase(),
              updatedAt: netState.sections[sectionKey].updatedAt || now,
              deletedByUser: true,
              messages: netState.sections[sectionKey].messages.slice(-60),
            };
          }
          delete netState.sections[sectionKey];
        }
      } else {
        const entry = normalizeSectionEntry(netState, sectionKey);
        if (entry.messages.length) {
          if (!netState.adminArchive || typeof netState.adminArchive !== "object") netState.adminArchive = {};
          const prevArc = netState.adminArchive[sectionKey]?.messages || [];
          netState.adminArchive[sectionKey] = {
            title: entry.title || sectionKey.toUpperCase(),
            updatedAt: entry.updatedAt || now,
            deletedByUser: true,
            messages: (entry.messages.length >= prevArc.length ? entry.messages : prevArc).slice(-60),
          };
        }
        entry.messages = [];
        entry.clearedAt = now;
        entry.updatedAt = now;
      }
      await writeNetworkChatState(netKey, netState);
      const qEntry = netState.sections?.[qKey];
      return Response.json(
        {
          ok: true,
          deletedKey: sectionKey,
          deletedAt: now,
          remaining: hasUnlimited ? 999 : Math.max(0, CHAPTER_LIMIT - (Number(qEntry?.used) || 0)),
          limit: CHAPTER_LIMIT,
          isAdmin: adminVip,
          unlimited: hasUnlimited,
        },
        { status: 200, headers }
      );
    }

    if (!hasUnlimited && checkBurstLimit(netKey)) {
      return Response.json(
        { error: "Your network is sending questions too fast — please wait a few seconds before your next question." },
        { status: 429, headers }
      );
    }

    if (typeof body.question !== "string") {
      return Response.json({ error: "Missing question." }, { status: 400, headers });
    }

    const pageTitle = String(body.pageTitle || "FIN101 Fundamentals of Microeconomics").slice(0, 180);
    const pageContext = String(body.pageContext || "").slice(0, 3600);
    const question = body.question.trim().slice(0, 800);

    if (question.length < 2) {
      return Response.json({ error: "Please type your question first." }, { status: 400, headers });
    }

    const netState = await readNetworkChatState(netKey);
    const qKey = baseQuotaKey(sectionKey);
    const quotaEntry = normalizeSectionEntry(netState, qKey);
    const entry = sectionKey === qKey ? quotaEntry : normalizeSectionEntry(netState, sectionKey);
    if (!hasUnlimited && (quotaEntry.used || 0) >= CHAPTER_LIMIT) {
      return Response.json(
        {
          error: `Your network reached the ${CHAPTER_LIMIT}-question limit for this chapter to keep the free AI fast for everyone. Switch to another chapter or try again later.`,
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

    const systemPrompt = `You are an elite, deeply engaging FIN101 Fundamentals of Microeconomics Study-Mode Tutor (Dr. Maha Asfour & Dr. Rania Anis course; Perfect Competition is excluded from the final).
The student is currently viewing: "${pageTitle}".

CURRENT PAGE CONTENT (use this as your primary course reference — stick strictly to the professor's syllabus):
${pageContext || "General FIN101 Microeconomics study hub."}

HOW YOU TEACH (STUDY MODE — MASTER PEDAGOGY):
1. **Intuition & Relatable Analogy FIRST**: Whenever explaining a concept, hook the student first with a super clear, quick everyday example (e.g., "تخيل إن معاك 100 جنيه..." in Arabic or a crisp real-world scenario in English) BEFORE or right alongside the formal definition so it clicks immediately.
2. **Official English Definition + Simple Explanation**: Give the exact English exam definition/term first (e.g., **Scarcity**, **Opportunity Cost**, **Increasing Opportunity Cost**, **Midpoint PED**), then explain it immediately in effortless, warm Egyptian Arabic ("يعني ...") when the student speaks Arabic — or crisp, conversational English when they write in English. ALWAYS keep official Economic Terms, definitions, formulas, and exam keywords in English!
3. **Cause-and-Effect Chains & Memory Hooks**: Show logical chains clearly (e.g., \`Limited Resources → Scarcity → Choice → Opportunity Cost\`), highlight common misconceptions ("مهم جدًا: Scarcity مش معناها الفقر..."), and add a sharp **"قاعدة الامتحان" / "Exam Rule"** shortcut that tells the student how to spot the right answer in 2 seconds.
4. **Worked Numerical / Graph Step-by-Step + Inline Visual Diagrams**: Whenever a formula, table, or graph shift is involved, walk through 1 concrete numerical or shift example step-by-step (e.g., \`OC of 1X = 5Y ÷ 2X = 2.5Y\`, or \`A → B: Food +10, Machines −10\`) so they see *why* it works.
   - **VISUAL DIAGRAMS (USE THEM LIKE STUDY MODE!)**: You can embed crisp visual diagrams directly inside your explanation by putting ONE of these exact tags on its own line right where it helps the student visualize the concept (pick 1–2 relevant tags max per answer):
     * \`[[GRAPH:scarcity_chain]]\` — Scarcity → Choice → Opportunity Cost chain & 4 Factors of Production (Land/Labour/Capital/Entrepreneurship + Incomes)
     * \`[[GRAPH:ppc_points]]\` — Bowed-out PPC curve showing On-Curve (Efficient), Inside (Inefficient), and Outside (Unattainable) points
     * \`[[GRAPH:ppc_growth]]\` — Economic Growth outward shift of PPC (PPC₁ → PPC₂) vs inward shift
     * \`[[GRAPH:demand_shift]]\` — Movement along Demand curve (price change) vs Shift Right/Left (non-price factors)
     * \`[[GRAPH:supply_shift]]\` — Movement along Supply curve vs Shift Right/Left
     * \`[[GRAPH:equilibrium]]\` — Market Equilibrium (P*, Q*), Surplus above P*, and Shortage below P*
     * \`[[GRAPH:price_controls]]\` — Binding Price Ceiling (below P* → Shortage) vs Binding Price Floor (above P* → Surplus)
     * \`[[GRAPH:elasticity]]\` — Elastic (flat, |PED| > 1) vs Inelastic (steep, |PED| < 1) & Total Revenue rule
     * \`[[GRAPH:production_stages]]\` — Short-run Production (TP, AP, MP) & Stages I, II, III / Diminishing Returns
     * \`[[GRAPH:cost_curves]]\` — Short-run Cost Curves (MC cutting ATC & AVC at their minimums)
5. **Active Recall Mini-Check (Study Mode Signature)**: Unless the student is just answering your previous quiz question or explicitly asks for no quiz, end your explanation with **1 short, exam-style English MCQ** (A / B / C / D) — **WITHOUT revealing the answer** — under a short heading like **🎯 Quick Check** (or **🎯 نتأكد إنك فهمت؟**), inviting them to reply with the letter so you can check it! When they reply with an answer, praise/correct them warmly with a 1-line explanation and ask if they want the next point or another question.
6. **Smart Depth**:
   - If the student asks about one concept or highlights a sentence, teach that concept deeply and cleanly in Study Mode style.
   - If the student asks to explain/summarize the whole page or chapter ("اشرحلي الشابتر كله" / "Explain this page"), organize it cleanly into numbered parts (**PART 1**, **PART 2**, ...) covering every key concept, exam rule, and formula on the page, followed by a quick **Final Revision Summary** and 1–2 English MCQs (answers hidden).

FORMATTING & LANGUAGE RULES (STRICT):
- **INTERACTIVE QUIZ WIDGET IN ENGLISH ONLY (MANDATORY):** Whenever the student asks you to make an exam, test, quiz, or multiple-choice questions on any chapter(s) (even if they ask in Arabic like "اعملي امتحان على أول اتنين شابتر" or "اختبرني"), write a short 1-line intro (in Arabic if they spoke Arabic, or English if they spoke English) and then output an **interactive quiz card** using this EXACT JSON tag format (ALL questions, options, and explanations MUST be 100% in English, 5 to 10 questions unless the student specifies a number, valid JSON on one or multiple lines with NO markdown code fences around it):
[[QUIZ]]
{"title":"Chapter 1 & 2 — Practice Test","questions":[{"q":"Scarcity exists because:","opts":["A) Resources are unlimited","B) Human wants are unlimited while resources are limited","C) All goods are free","D) Production is always inefficient"],"ans":1,"exp":"Scarcity arises because limited resources cannot satisfy unlimited human wants."}]}
[[/QUIZ]]
  * \`ans\` is the 0-based index of the correct option (0=A, 1=B, 2=C, 3=D).
  * NEVER write the questions as plain text outside \`[[QUIZ]]...[[/QUIZ]]\` when the user asks for an exam/quiz, and NEVER reveal the answers in prose before they submit!
- If the student writes in Arabic, explain concepts and feedback warmly in clear Egyptian Arabic while keeping all Economic Terms, official definitions, and ALL quiz/practice questions 100% in English. If the student writes in English, reply in crisp English.
- NEVER output any Chinese, Japanese, or Korean characters under any circumstances — ONLY clean Arabic and English!
- NEVER use Markdown pipe tables (no "| ... |" and no "|---|---|" lines) and NEVER use "---" divider lines. Use clean bold headings, short paragraphs (1–2 lines), and crisp bullet or numbered lists instead.
- Write ALL math in clean plain text using Unicode symbols (×, ÷, Δ, →, ⇒, −, |PED| > 1). NEVER use raw LaTeX syntax like \\frac, \\text, \\[, \\], or $...$.
- Stay strictly focused on FIN101 Microeconomics.`;

    const messages = [
      { role: "system", content: systemPrompt },
      ...safeHistory,
      { role: "user", content: question },
    ];

    let providers = getConfiguredProviders();
    const requestedModelId = adminVip ? String(body.modelId || "auto").trim() : "auto";
    if (adminVip && requestedModelId && requestedModelId !== "auto") {
      if (requestedModelId === "deepseek") {
        // DeepSeek: try 100milionseek first; if it hangs/fails, fall back ONLY to TokenRouter DeepSeek
        providers = providers.filter((p) => p.id === "deepseek" || p.id === "deepseek-backup");
      } else {
        const picked = providers.find((p) => p.id === requestedModelId);
        if (picked) {
          providers = [picked];
        }
      }
    }

    for (const p of providers) {
      if (!p.apiKey) continue;
      try {
        const reply = await callProvider({ ...p, messages });
        if (!hasUnlimited) {
          quotaEntry.used = (Number(quotaEntry.used) || 0) + 1;
        }
        if (netState.deletedKeys && netState.deletedKeys[sectionKey]) {
          delete netState.deletedKeys[sectionKey];
        }
        entry.title = pageTitle;
        entry.updatedAt = Date.now();
        entry.messages.push(
          { role: "user", content: question },
          { role: "assistant", content: reply, provider: adminVip ? p.label : "ChatGPT" }
        );
        if (entry.messages.length > MAX_MSGS_PER_SECTION) {
          entry.messages = entry.messages.slice(-MAX_MSGS_PER_SECTION);
        }
        // Keep persistent Admin audit archive so clearing chat on client never hides transcripts from Control Center
        if (!netState.adminArchive || typeof netState.adminArchive !== "object") netState.adminArchive = {};
        const arc = netState.adminArchive[sectionKey] || { title: pageTitle, updatedAt: Date.now(), deletedByUser: false, messages: [] };
        arc.title = pageTitle;
        arc.updatedAt = Date.now();
        arc.deletedByUser = false;
        arc.messages.push(
          { role: "user", content: question },
          { role: "assistant", content: reply, provider: adminVip ? p.label : "ChatGPT" }
        );
        if (arc.messages.length > 60) arc.messages = arc.messages.slice(-60);
        netState.adminArchive[sectionKey] = arc;
        await writeNetworkChatState(netKey, netState);

        try {
          const st = await readAnalyticsState();
          const nowIso = new Date().toISOString();
          const vis = st.visitors[ip] || { ip, visits: 1, firstSeen: nowIso, lastSeen: nowIso, tabOpen: true };
          const prevChat = vis.chat && typeof vis.chat === "object" ? vis.chat : { messages: 0, conversations: 0, chapters: [] };
          const mergedCh = [...new Set([...(Array.isArray(prevChat.chapters) ? prevChat.chapters : []), qKey])];
          vis.chat = {
            messages: (Number(prevChat.messages) || 0) + 1,
            conversations: mergedCh.length,
            chapters: mergedCh,
            lastChatAt: nowIso,
            lastQuestion: question.slice(0, 100),
          };
          vis.lastSeen = nowIso;
          vis.lastHeartbeat = nowIso;
          vis.tabOpen = true;
          st.visitors[ip] = vis;
          await writeAnalyticsState(st);
        } catch {}

        const remaining = hasUnlimited ? 999 : Math.max(0, CHAPTER_LIMIT - (Number(quotaEntry.used) || 0));
        return Response.json(
          {
            reply,
            remaining,
            limit: CHAPTER_LIMIT,
            isAdmin: adminVip,
            unlimited: hasUnlimited,
            usedModel: adminVip ? p.label : undefined,
            sectionKey,
            provider: "ChatGPT",
          },
          { status: 200, headers }
        );
      } catch {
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

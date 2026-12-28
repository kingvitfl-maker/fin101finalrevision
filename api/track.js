// FIN101 Visitor Tracker, Live Presence, Time-on-Site & IP Block Enforcer — POST /api/track
import {
  corsHeaders,
  getClientIp,
  parseUserAgent,
  readAnalyticsState,
  writeAnalyticsState,
} from "./_store.js";

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: corsHeaders("POST, OPTIONS") });
}

function sanitizeScores(raw) {
  if (!raw || typeof raw !== "object") return null;
  const num = (v, max) => Math.max(0, Math.min(max, Math.round(Number(v) || 0)));
  const mcqOk = num(raw.mcqOk, 52);
  const mcqAns = num(raw.mcqAns, 52);
  const tfOk = num(raw.tfOk, 44);
  const tfAns = num(raw.tfAns, 44);
  const aiScore = num(raw.aiScore, 170);
  const aiGraded = num(raw.aiGraded, 17);
  const mockOk = num(raw.mockOk, 16);
  const mockGraded = !!raw.mockGraded;
  return {
    mcqOk,
    mcqAns,
    tfOk,
    tfAns,
    objOk: mcqOk + tfOk,
    objAns: mcqAns + tfAns,
    aiScore,
    aiGraded,
    mockOk,
    mockGraded,
  };
}

function sanitizeChapters(arr) {
  if (!Array.isArray(arr)) return [];
  const valid = new Set(["ch1", "ch2", "ch3", "ch4", "ch5", "ch6"]);
  return [...new Set(arr.map((x) => String(x || "").toLowerCase()).filter((x) => valid.has(x)))];
}

export async function POST(request) {
  const headers = corsHeaders("POST, OPTIONS");
  try {
    const ip = getClientIp(request);
    let body = {};
    try {
      const text = await request.text();
      if (text) body = JSON.parse(text);
    } catch {
      body = {};
    }

    const eventType = String(body?.event || (body?.scoreOnly ? "score" : "visit")).slice(0, 20);
    const isVisit = eventType === "visit";
    const isPageview = eventType === "pageview" || isVisit;
    const isLeave = eventType === "leave";
    const page = String(body?.page || "/").slice(0, 80);
    const currentView = String(body?.currentView || "").slice(0, 64);
    const durationDelta = Math.max(0, Math.min(180, Math.round(Number(body?.durationSec) || 0)));
    const incomingScores = sanitizeScores(body?.scores);
    const incomingChVisited = sanitizeChapters(body?.chaptersVisited);
    const incomingPages = Array.isArray(body?.pagesVisited)
      ? body.pagesVisited.map((x) => String(x || "").trim().slice(0, 48)).filter(Boolean).slice(0, 40)
      : [];
    const incomingChCompleted = Number.isFinite(Number(body?.chaptersCompleted))
      ? Math.max(0, Math.min(6, Math.round(Number(body.chaptersCompleted))))
      : null;

    const country = request.headers.get("x-vercel-ip-country") || "";
    const cityRaw = request.headers.get("x-vercel-ip-city") || "";
    let city = cityRaw;
    try {
      city = decodeURIComponent(cityRaw);
    } catch {
      city = cityRaw;
    }
    const ua = parseUserAgent(request.headers.get("user-agent"));

    const state = await readAnalyticsState();
    const blocked = state.blockedIps && state.blockedIps[ip];

    if (blocked) {
      return Response.json(
        {
          ok: false,
          blocked: true,
          ip,
          reason: blocked.reason || "Access restricted by administrator.",
        },
        { status: 403, headers }
      );
    }

    const now = new Date().toISOString();
    const existing = state.visitors[ip] || {};
    if (isVisit) {
      state.totalVisits = (Number(state.totalVisits) || 0) + 1;
    }

    const mergedChVisited = [...new Set([...sanitizeChapters(existing.chaptersVisited), ...incomingChVisited])];
    const existingPages = Array.isArray(existing.pagesVisited) ? existing.pagesVisited : [];
    const mergedPages = [...new Set([...existingPages, ...incomingPages, ...(currentView ? [currentView] : [])])].slice(0, 40);
    const mergedChCompleted =
      incomingChCompleted !== null
        ? Math.max(Number(existing.chaptersCompleted) || 0, incomingChCompleted)
        : (Number(existing.chaptersCompleted) || 0);

    const tabOpen = isLeave ? false : (body?.tabOpen === false ? false : true);

    state.visitors[ip] = {
      ...existing,
      ip,
      visits: isVisit
        ? (Number(existing.visits) || 0) + 1
        : Math.max(1, Number(existing.visits) || 1),
      pageViews: (Number(existing.pageViews) || Number(existing.visits) || 0) + (isPageview ? 1 : 0),
      pagesVisited: mergedPages,
      firstSeen: existing.firstSeen || now,
      lastSeen: now,
      lastHeartbeat: isLeave ? (existing.lastHeartbeat || now) : now,
      lastLeftAt: isLeave ? now : (existing.lastLeftAt || null),
      tabOpen,
      totalSeconds: (Number(existing.totalSeconds) || 0) + durationDelta,
      country: country || existing.country || "",
      city: city || existing.city || "",
      ua: ua || existing.ua || "Unknown",
      lastPage: page || existing.lastPage || "/",
      currentView: currentView || existing.currentView || "",
      chaptersVisited: mergedChVisited,
      chaptersCompleted: mergedChCompleted,
      scores: incomingScores || existing.scores || null,
      chat: existing.chat || null,
    };

    await writeAnalyticsState(state);

    return Response.json(
      {
        ok: true,
        blocked: false,
        totalVisits: state.totalVisits,
        uniqueVisitors: Object.keys(state.visitors).length,
      },
      { status: 200, headers }
    );
  } catch {
    return Response.json({ ok: true, blocked: false }, { status: 200, headers });
  }
}

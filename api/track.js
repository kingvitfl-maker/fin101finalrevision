// FIN101 Visitor Tracker & IP Block Enforcer — POST /api/track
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

export async function POST(request) {
  const headers = corsHeaders("POST, OPTIONS");
  try {
    const ip = getClientIp(request);
    const body = await request.json().catch(() => ({}));
    const page = String(body?.page || "/").slice(0, 80);
    const scoreOnly = !!body?.scoreOnly;
    const incomingScores = sanitizeScores(body?.scores);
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
    const existing = state.visitors[ip];
    if (!scoreOnly) {
      state.totalVisits = (Number(state.totalVisits) || 0) + 1;
    }
    const mergedScores = incomingScores || existing?.scores || null;
    state.visitors[ip] = {
      ip,
      visits: scoreOnly
        ? (existing ? Number(existing.visits) || 1 : 1)
        : (existing ? (Number(existing.visits) || 0) + 1 : 1),
      firstSeen: existing?.firstSeen || now,
      lastSeen: now,
      country: country || existing?.country || "",
      city: city || existing?.city || "",
      ua: ua || existing?.ua || "Unknown",
      lastPage: page,
      scores: mergedScores,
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

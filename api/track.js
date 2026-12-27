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

export async function POST(request) {
  const headers = corsHeaders("POST, OPTIONS");
  try {
    const ip = getClientIp(request);
    const body = await request.json().catch(() => ({}));
    const page = String(body?.page || "/").slice(0, 80);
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
    state.totalVisits = (Number(state.totalVisits) || 0) + 1;
    state.visitors[ip] = {
      ip,
      visits: existing ? (Number(existing.visits) || 0) + 1 : 1,
      firstSeen: existing?.firstSeen || now,
      lastSeen: now,
      country: country || existing?.country || "",
      city: city || existing?.city || "",
      ua: ua || existing?.ua || "Unknown",
      lastPage: page,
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

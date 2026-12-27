// FIN101 Admin Dashboard API — GET / POST /api/admin
import {
  corsHeaders,
  getClientIp,
  readAnalyticsState,
  verifyAdminKey,
  writeAnalyticsState,
} from "./_store.js";

function normalizeIp(raw) {
  return String(raw || "").trim().slice(0, 64);
}

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: corsHeaders("GET, POST, OPTIONS") });
}

export async function GET(request) {
  const headers = corsHeaders("GET, POST, OPTIONS");
  if (!verifyAdminKey(request)) {
    return Response.json({ error: "Invalid Admin Key." }, { status: 401, headers });
  }

  const yourIp = getClientIp(request);
  const state = await readAnalyticsState();
  const blockedMap = state.blockedIps || {};
  const visitors = Object.values(state.visitors || {})
    .map((v) => ({
      ...v,
      isBlocked: !!blockedMap[v.ip],
      blockReason: blockedMap[v.ip]?.reason || "",
    }))
    .sort((a, b) => new Date(b.lastSeen || 0).getTime() - new Date(a.lastSeen || 0).getTime());

  const blockedIps = Object.values(blockedMap).sort(
    (a, b) => new Date(b.blockedAt || 0).getTime() - new Date(a.blockedAt || 0).getTime()
  );

  return Response.json(
    {
      totalVisits: Number(state.totalVisits) || 0,
      uniqueVisitors: visitors.length,
      blockedCount: blockedIps.length,
      yourIp,
      updatedAt: state.updatedAt,
      visitors,
      blockedIps,
    },
    { status: 200, headers }
  );
}

export async function POST(request) {
  const headers = corsHeaders("GET, POST, OPTIONS");
  if (!verifyAdminKey(request)) {
    return Response.json({ error: "Invalid Admin Key." }, { status: 401, headers });
  }

  const body = await request.json().catch(() => null);
  if (!body || !body.action) {
    return Response.json({ error: "Missing action." }, { status: 400, headers });
  }

  const yourIp = getClientIp(request);
  const state = await readAnalyticsState();

  if (body.action === "block") {
    const ip = normalizeIp(body.ip);
    if (!ip || ip.length < 3 || /\s/.test(ip)) {
      return Response.json({ error: "Please enter a valid IP address." }, { status: 400, headers });
    }
    if (ip === yourIp && !body.force) {
      return Response.json(
        { error: "That is your own current IP! Cannot block yourself." },
        { status: 400, headers }
      );
    }
    const reason = String(body.reason || "Blocked by Admin").trim().slice(0, 140);
    state.blockedIps[ip] = {
      ip,
      reason,
      blockedAt: new Date().toISOString(),
    };
    await writeAnalyticsState(state);
    return Response.json({ ok: true, action: "blocked", ip }, { status: 200, headers });
  }

  if (body.action === "unblock") {
    const ip = normalizeIp(body.ip);
    if (!ip) {
      return Response.json({ error: "Missing IP." }, { status: 400, headers });
    }
    delete state.blockedIps[ip];
    await writeAnalyticsState(state);
    return Response.json({ ok: true, action: "unblocked", ip }, { status: 200, headers });
  }

  if (body.action === "clear_logs") {
    state.totalVisits = 0;
    state.visitors = {};
    await writeAnalyticsState(state);
    return Response.json({ ok: true, action: "cleared" }, { status: 200, headers });
  }

  return Response.json({ error: "Unknown action." }, { status: 400, headers });
}

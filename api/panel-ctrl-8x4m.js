// FIN101 Secret Control Panel API — GET / POST /api/panel-ctrl-8x4m
// Protected by Cloudflare Turnstile Siteverify + Admin Password + Signed HMAC Session
import {
  corsHeaders,
  createAdminSessionToken,
  getClientIp,
  getNetworkKey,
  isAdminIp,
  isTrueAdminIp,
  isVipCreditsIp,
  readAnalyticsState,
  readNetworkChatState,
  verifyAdminKey,
  verifyAdminSession,
  verifyTurnstileToken,
  writeAnalyticsState,
  writeNetworkChatState,
} from "./_store.js";

const ACTIVE_WINDOW_MS = 130_000;

function normalizeIp(raw) {
  return String(raw || "").trim().slice(0, 64);
}

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: corsHeaders("GET, POST, OPTIONS") });
}

export async function GET(request) {
  const headers = corsHeaders("GET, POST, OPTIONS");
  if (!verifyAdminSession(request)) {
    return Response.json({ error: "Session expired or unauthorized. Please sign in again." }, { status: 401, headers });
  }

  const yourIp = getClientIp(request);
  const state = await readAnalyticsState();
  // Auto-whitelist current verified Admin IP if ISP rotated it while session is active
  if (yourIp && yourIp !== "unknown") {
    if (!Array.isArray(state.adminIps)) state.adminIps = [];
    if (!state.adminIps.includes(yourIp)) {
      state.adminIps.push(yourIp);
      if (state.adminIps.length > 20) state.adminIps = state.adminIps.slice(-20);
      await writeAnalyticsState(state);
    }
  }
  const blockedMap = state.blockedIps || {};
  const vipMap = state.vipIps || {};
  const namesMap = state.visitorNames || {};
  const nowMs = Date.now();

  let activeNowCount = 0;
  let totalTimeSec = 0;
  let totalPageViews = 0;
  let uniqueChatIps = 0;
  let totalChatMessages = 0;
  let totalConversations = 0;
  let totalChaptersCompleted = 0;
  const chatChapterSet = new Set();
  const studyChapterCounts = {};

  const visitors = Object.values(state.visitors || {})
    .map((v) => {
      const hbMs = new Date(v.lastHeartbeat || v.lastSeen || 0).getTime();
      const ageMs = nowMs - hbMs;
      const isOnline = v.tabOpen !== false && ageMs >= 0 && ageMs <= ACTIVE_WINDOW_MS;
      const tabState = isOnline
        ? "active"
        : v.tabOpen === false
        ? "closed"
        : "offline";

      if (isOnline) activeNowCount++;
      totalTimeSec += Number(v.totalSeconds) || 0;
      totalChaptersCompleted += Number(v.chaptersCompleted) || 0;
      const pv = Number(v.pageViews) || Number(v.visits) || 1;
      totalPageViews += pv;
      const pagesVisited = Array.isArray(v.pagesVisited) ? v.pagesVisited : (v.currentView ? [v.currentView] : []);

      const chVisited = Array.isArray(v.chaptersVisited) ? v.chaptersVisited : [];
      chVisited.forEach((c) => {
        studyChapterCounts[c] = (studyChapterCounts[c] || 0) + 1;
      });

      const chat = v.chat && typeof v.chat === "object" ? v.chat : null;
      const chatMsgs = Number(chat?.messages) || 0;
      const chatChapters = Array.isArray(chat?.chapters) ? chat.chapters : [];
      const chatConvs = Math.max(Number(chat?.conversations) || 0, chatChapters.length);
      if (chatMsgs > 0 || chatConvs > 0) {
        uniqueChatIps++;
        totalChatMessages += chatMsgs;
        totalConversations += chatConvs;
        chatChapters.forEach((c) => chatChapterSet.add(c));
      }

      const isAdmin = isAdminIp(v.ip, state);
      const isTrueAdmin = isTrueAdminIp(v.ip, state);
      const isVip = isVipCreditsIp(v.ip, state);
      const name = String(namesMap[v.ip] || vipMap[v.ip]?.name || "").trim();

      return {
        ...v,
        name,
        isAdmin,
        isTrueAdmin,
        isVip,
        isOnline,
        tabState,
        pageViews: pv,
        pagesVisited,
        totalSeconds: Number(v.totalSeconds) || 0,
        chaptersVisited: chVisited,
        chaptersCompleted: Number(v.chaptersCompleted) || 0,
        chat: chat
          ? {
              messages: chatMsgs,
              conversations: chatConvs,
              chapters: chatChapters,
              lastChatAt: chat.lastChatAt || null,
              lastQuestion: chat.lastQuestion || "",
            }
          : null,
        isBlocked: !!blockedMap[v.ip],
        blockReason: blockedMap[v.ip]?.reason || "",
      };
    })
    .sort((a, b) => {
      const rank = (x) => (x.isOnline ? 0 : x.tabState === "closed" ? 1 : 2);
      if (rank(a) !== rank(b)) return rank(a) - rank(b);
      return new Date(b.lastSeen || 0).getTime() - new Date(a.lastSeen || 0).getTime();
    });

  const blockedIps = Object.values(blockedMap).sort(
    (a, b) => new Date(b.blockedAt || 0).getTime() - new Date(a.blockedAt || 0).getTime()
  );
  const vipCount = Object.keys(vipMap).length;

  return Response.json(
    {
      totalVisits: Number(state.totalVisits) || 0,
      totalPageViews,
      uniqueVisitors: visitors.length,
      activeNowCount,
      blockedCount: blockedIps.length,
      vipCount,
      totalTimeSec,
      chatStats: {
        uniqueChatIps,
        totalChatMessages,
        totalConversations,
        uniqueChatChapters: chatChapterSet.size,
        chatChaptersList: [...chatChapterSet],
      },
      studyStats: {
        totalChaptersCompleted,
        studyChapterCounts,
      },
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
  const body = await request.json().catch(() => null);
  if (!body || !body.action) {
    return Response.json({ error: "Missing action." }, { status: 400, headers });
  }

  const yourIp = getClientIp(request);

  // Step 1: Login requires BOTH Cloudflare Turnstile Siteverify AND valid Admin Password
  if (body.action === "login") {
    const cfToken = String(body["cf-turnstile-response"] || "").trim();
    const cfCheck = await verifyTurnstileToken(cfToken, yourIp, "panel_login");
    if (!cfCheck.ok) {
      return Response.json({ error: cfCheck.error }, { status: 403, headers });
    }
    if (!verifyAdminKey(request)) {
      return Response.json({ error: "Invalid password." }, { status: 401, headers });
    }
    // Automatically whitelist this Admin IP for unlimited AI access & all models
    try {
      const st = await readAnalyticsState();
      if (!Array.isArray(st.adminIps)) st.adminIps = [];
      if (yourIp && yourIp !== "unknown" && !st.adminIps.includes(yourIp)) {
        st.adminIps.push(yourIp);
        if (st.adminIps.length > 20) st.adminIps = st.adminIps.slice(-20);
        await writeAnalyticsState(st);
      }
    } catch {}
    const sessionToken = createAdminSessionToken();
    return Response.json({ ok: true, sessionToken }, { status: 200, headers });
  }

  // All other actions require a verified session token
  if (!verifyAdminSession(request)) {
    return Response.json({ error: "Session expired or unauthorized." }, { status: 401, headers });
  }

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

  if (body.action === "delete_visitor") {
    const ip = normalizeIp(body.ip);
    if (!ip) {
      return Response.json({ error: "Missing IP." }, { status: 400, headers });
    }
    if (state.visitors && state.visitors[ip]) {
      delete state.visitors[ip];
      await writeAnalyticsState(state);
    }
    return Response.json({ ok: true, action: "deleted", ip }, { status: 200, headers });
  }

  if (body.action === "get_chats") {
    const ip = normalizeIp(body.ip);
    if (!ip) {
      return Response.json({ error: "Missing IP." }, { status: 400, headers });
    }
    const netKey = getNetworkKey(ip);
    const netState = await readNetworkChatState(netKey);
    const mergedMap = new Map();
    for (const [k, v] of Object.entries(netState.adminArchive || {})) {
      if (v && Array.isArray(v.messages) && v.messages.length > 0) {
        mergedMap.set(k, {
          key: k,
          title: (v.title || k.toUpperCase()) + (v.deletedByUser ? " (Cleared by user)" : ""),
          used: Number(netState.sections?.[k]?.used) || 0,
          updatedAt: v.updatedAt || null,
          messages: v.messages,
        });
      }
    }
    for (const [k, v] of Object.entries(netState.sections || {})) {
      if (v && Array.isArray(v.messages) && v.messages.length > 0) {
        const prev = mergedMap.get(k);
        if (!prev || v.messages.length >= prev.messages.length) {
          mergedMap.set(k, {
            key: k,
            title: v.title || k.toUpperCase(),
            used: Number(v.used) || 0,
            updatedAt: v.updatedAt || null,
            messages: v.messages,
          });
        }
      }
    }
    const threads = [...mergedMap.values()]
      .map((t) => ({
        key: t.key,
        title: t.title,
        used: t.used,
        updatedAt: t.updatedAt,
        messages: t.messages.map((m) => ({
          role: m.role === "user" ? "user" : "assistant",
          content: String(m.content || ""),
          provider: m.provider || "",
        })),
      }))
      .sort((a, b) => (Number(b.updatedAt) || 0) - (Number(a.updatedAt) || 0));

    // Legacy fallback: if user cleared chat before adminArchive existed, still show recorded lastQuestion
    const visChat = state.visitors?.[ip]?.chat;
    if (!threads.length && visChat && visChat.lastQuestion) {
      threads.push({
        key: (visChat.chapters && visChat.chapters[0]) || "cleared",
        title: `${(visChat.chapters && visChat.chapters.join(", ").toUpperCase()) || "Chat"} (Cleared by user)`,
        used: Number(visChat.messages) || 1,
        updatedAt: visChat.lastChatAt ? new Date(visChat.lastChatAt).getTime() : Date.now(),
        messages: [
          { role: "user", content: String(visChat.lastQuestion), provider: "" },
          { role: "assistant", content: "(User cleared this chat before audit archive was enabled — future cleared chats will preserve the full transcript automatically.)", provider: "System" },
        ],
      });
    }

    return Response.json(
      {
        ok: true,
        ip,
        netKey,
        isBlocked: !!state.blockedIps?.[ip],
        threads,
      },
      { status: 200, headers }
    );
  }

  if (body.action === "grant_vip") {
    const ip = normalizeIp(body.ip);
    if (!ip || ip.length < 3 || /\s/.test(ip)) {
      return Response.json({ error: "Please enter a valid IP address." }, { status: 400, headers });
    }
    const name = String(body.name || "").trim().slice(0, 60);
    if (!state.vipIps || typeof state.vipIps !== "object") state.vipIps = {};
    if (!state.adminVipDisabled || typeof state.adminVipDisabled !== "object") state.adminVipDisabled = {};
    if (!state.visitorNames || typeof state.visitorNames !== "object") state.visitorNames = {};
    delete state.adminVipDisabled[ip];
    if (!isTrueAdminIp(ip, state)) {
      state.vipIps[ip] = {
        ip,
        name: name || state.visitorNames[ip] || "",
        grantedAt: new Date().toISOString(),
      };
    }
    if (name) state.visitorNames[ip] = name;
    await writeAnalyticsState(state);
    return Response.json({ ok: true, action: "granted_vip", ip, name: state.visitorNames[ip] || "" }, { status: 200, headers });
  }

  if (body.action === "revoke_vip") {
    const ip = normalizeIp(body.ip);
    if (!ip) return Response.json({ error: "Missing IP." }, { status: 400, headers });
    if (!state.adminVipDisabled || typeof state.adminVipDisabled !== "object") state.adminVipDisabled = {};
    if (isTrueAdminIp(ip, state)) {
      state.adminVipDisabled[ip] = true;
    }
    if (state.vipIps && state.vipIps[ip]) {
      delete state.vipIps[ip];
    }
    await writeAnalyticsState(state);
    return Response.json({ ok: true, action: "revoked_vip", ip }, { status: 200, headers });
  }

  if (body.action === "rename_visitor") {
    const ip = normalizeIp(body.ip);
    if (!ip) return Response.json({ error: "Missing IP." }, { status: 400, headers });
    const name = String(body.name || "").trim().slice(0, 60);
    if (!state.visitorNames || typeof state.visitorNames !== "object") state.visitorNames = {};
    if (name) state.visitorNames[ip] = name;
    else delete state.visitorNames[ip];
    if (state.vipIps && state.vipIps[ip]) {
      state.vipIps[ip].name = name;
    }
    await writeAnalyticsState(state);
    return Response.json({ ok: true, action: "renamed", ip, name }, { status: 200, headers });
  }

  if (body.action === "reset_limit") {
    const ip = normalizeIp(body.ip);
    if (!ip) return Response.json({ error: "Missing IP." }, { status: 400, headers });
    const netKey = getNetworkKey(ip);
    const netState = await readNetworkChatState(netKey);
    const now = Date.now();
    const dayMs = 24 * 60 * 60 * 1000;
    netState.quotaResetAt = now;
    if (netState.sections && typeof netState.sections === "object") {
      for (const entry of Object.values(netState.sections)) {
        if (entry && typeof entry === "object") {
          entry.used = 0;
          entry.resetAt = now + dayMs;
        }
      }
    }
    await writeNetworkChatState(netKey, netState);
    return Response.json({ ok: true, action: "reset_limit", ip, netKey, quotaResetAt: now }, { status: 200, headers });
  }

  if (body.action === "clear_logs") {
    state.totalVisits = 0;
    state.visitors = {};
    await writeAnalyticsState(state);
    return Response.json({ ok: true, action: "cleared" }, { status: 200, headers });
  }

  return Response.json({ error: "Unknown action." }, { status: 400, headers });
}

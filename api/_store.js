// Shared Cloudflare D1 Storage Helper (via Worker) for FIN101 Visitor Analytics, IP Blocking & Shared Chats
import crypto from "node:crypto";

const STATE_PATH = "admin/analytics-state.json";
const MAX_VISITORS = 800;

let memCache = null;

const DEFAULT_ADMIN_IPS = ["197.48.146.59"];

async function cfStoreGet(key) {
  const baseUrl = (process.env.CF_STORE_URL || "").replace(/\/+$/, "");
  const secret = process.env.CF_STORE_SECRET || "";
  if (!baseUrl || !secret) return null;
  const res = await fetch(`${baseUrl}/kv?k=${encodeURIComponent(key)}`, {
    method: "GET",
    headers: { Authorization: `Bearer ${secret}` },
    signal: AbortSignal.timeout(8000),
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`CF store GET ${res.status}`);
  return await res.json();
}

async function cfStorePut(key, data) {
  const baseUrl = (process.env.CF_STORE_URL || "").replace(/\/+$/, "");
  const secret = process.env.CF_STORE_SECRET || "";
  if (!baseUrl || !secret) return;
  const res = await fetch(`${baseUrl}/kv?k=${encodeURIComponent(key)}`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${secret}`,
    },
    body: JSON.stringify(data),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`CF store PUT ${res.status}`);
}

export function emptyState() {
  return {
    totalVisits: 0,
    visitors: {},
    blockedIps: {},
    adminIps: [...DEFAULT_ADMIN_IPS],
    adminVipDisabled: {},
    vipIps: {},
    visitorNames: {},
    updatedAt: new Date().toISOString(),
  };
}

export function isTrueAdminIp(ipRaw, state) {
  const ip = String(ipRaw || "").trim();
  if (!ip || ip === "unknown") return false;
  if (DEFAULT_ADMIN_IPS.includes(ip)) return true;
  const list = Array.isArray(state?.adminIps) ? state.adminIps : [];
  return list.includes(ip);
}

export function isAdminIp(ipRaw, state) {
  const ip = String(ipRaw || "").trim();
  if (!isTrueAdminIp(ip, state)) return false;
  if (state?.adminVipDisabled && state.adminVipDisabled[ip]) return false;
  return true;
}

export function isVipCreditsIp(ipRaw, state) {
  const ip = String(ipRaw || "").trim();
  if (!ip || ip === "unknown") return false;
  if (state?.adminVipDisabled && state.adminVipDisabled[ip]) return false;
  if (isAdminIp(ip, state)) return true;
  return !!(state?.vipIps && state.vipIps[ip]);
}

export function getClientIp(request) {
  const xff = request.headers.get("x-forwarded-for");
  if (xff) {
    const first = xff.split(",")[0].trim();
    if (first) return first;
  }
  const realIp = request.headers.get("x-real-ip");
  if (realIp) return realIp.trim();
  return "unknown";
}

export function getNetworkKey(ipRaw) {
  let ip = String(ipRaw || "").trim();
  if (!ip || ip === "unknown") return "net:unknown";
  if (ip.startsWith("::ffff:")) ip = ip.slice(7);
  // IPv4 -> /24 subnet so all devices on the same Wi-Fi/router/ISP local network share quota & chats
  const v4 = ip.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.\d{1,3}$/);
  if (v4) {
    return `net4:${v4[1]}.${v4[2]}.${v4[3]}.0/24`;
  }
  // IPv6 -> /48 network prefix
  if (ip.includes(":")) {
    const parts = ip.toLowerCase().split(":").filter(Boolean).slice(0, 3);
    if (parts.length) return `net6:${parts.join(":")}::/48`;
  }
  return `net:${ip}`;
}

const chatMemCache = new Map();

function chatBlobPath(netKey) {
  const hash = crypto.createHash("sha256").update(String(netKey)).digest("hex").slice(0, 20);
  return `chat/net-${hash}.json`;
}

export async function readNetworkChatState(netKey) {
  const path = chatBlobPath(netKey);
  try {
    const parsed = await cfStoreGet(path);
    if (parsed && typeof parsed === "object" && parsed.sections && typeof parsed.sections === "object") {
      chatMemCache.set(netKey, parsed);
      return parsed;
    }
  } catch {
    // Fallback to memory cache if store error occurs
  }
  const cached = chatMemCache.get(netKey);
  if (cached) return cached;
  const fresh = { netKey, sections: {}, updatedAt: new Date().toISOString() };
  chatMemCache.set(netKey, fresh);
  return fresh;
}

export async function writeNetworkChatState(netKey, data) {
  const path = chatBlobPath(netKey);
  data.netKey = netKey;
  data.updatedAt = new Date().toISOString();
  chatMemCache.set(netKey, data);
  if (chatMemCache.size > 400) {
    const firstKey = chatMemCache.keys().next().value;
    if (firstKey) chatMemCache.delete(firstKey);
  }
  try {
    await cfStorePut(path, data);
  } catch {
    // Keep in-memory cache even if transient store error occurs
  }
  return data;
}

export function parseUserAgent(uaRaw) {
  const ua = String(uaRaw || "");
  if (!ua) return "Unknown Device";
  let os = "Other OS";
  if (/iPhone|iPad|iPod/i.test(ua)) os = "iOS";
  else if (/Android/i.test(ua)) os = "Android";
  else if (/Windows/i.test(ua)) os = "Windows";
  else if (/Mac OS X|Macintosh/i.test(ua)) os = "macOS";
  else if (/Linux/i.test(ua)) os = "Linux";

  let browser = "Browser";
  if (/Edg\//i.test(ua)) browser = "Edge";
  else if (/OPR\/|Opera/i.test(ua)) browser = "Opera";
  else if (/Chrome\//i.test(ua) && !/Edg\//i.test(ua)) browser = "Chrome";
  else if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) browser = "Safari";
  else if (/Firefox\//i.test(ua)) browser = "Firefox";

  return `${browser} · ${os}`;
}

export function verifyAdminKey(request) {
  const expected = process.env.ADMIN_DASHBOARD_KEY || "M1cr0#Ctrl!9472";
  const provided = request.headers.get("x-admin-key") || "";
  if (!provided || !expected) return false;
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function getSessionSecret() {
  return (process.env.ADMIN_DASHBOARD_KEY || "M1cr0#Ctrl!9472") + "::" + (process.env.TURNSTILE_SECRET || "fin101-session-salt");
}

export function createAdminSessionToken() {
  const exp = Date.now() + 8 * 60 * 60 * 1000; // 8 hours
  const nonce = crypto.randomBytes(12).toString("hex");
  const payload = `${exp}.${nonce}`;
  const sig = crypto.createHmac("sha256", getSessionSecret()).update(payload).digest("hex");
  return `${payload}.${sig}`;
}

export function verifyAdminSession(request) {
  const token = String(request.headers.get("x-admin-session") || "").trim();
  if (!token) return false;
  const parts = token.split(".");
  if (parts.length !== 3) return false;
  const [expStr, nonce, sig] = parts;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || Date.now() > exp || !nonce || !sig) return false;
  const expectedSig = crypto.createHmac("sha256", getSessionSecret()).update(`${expStr}.${nonce}`).digest("hex");
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export async function verifyTurnstileToken(token, clientIp, expectedAction = "panel_login") {
  const secret = process.env.TURNSTILE_SECRET || "";
  const allowedHostnames = new Set(
    String(process.env.TURNSTILE_HOSTNAMES || "fin101finalrevision.vercel.app")
      .split(",")
      .map((h) => h.trim().toLowerCase())
      .filter(Boolean)
  );
  if (!secret || typeof token !== "string" || token.length === 0 || token.length > 2048 || allowedHostnames.size === 0) {
    return { ok: false, error: "Bot verification failed. Please complete the Cloudflare security check." };
  }
  try {
    const r = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      signal: AbortSignal.timeout(10_000),
      body: new URLSearchParams({
        secret,
        response: token,
        remoteip: clientIp && clientIp !== "unknown" ? clientIp : "",
      }),
    });
    if (!r.ok) return { ok: false, error: "Cloudflare verification unavailable. Please retry." };
    const result = await r.json();
    const hostOk = allowedHostnames.has(String(result.hostname || "").toLowerCase());
    if (!result.success || result.action !== expectedAction || !hostOk) {
      return { ok: false, error: "Cloudflare security check failed. Please retry." };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: "Could not verify Cloudflare check. Please retry." };
  }
}

export function corsHeaders(methods = "GET, POST, OPTIONS") {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": methods,
    "Access-Control-Allow-Headers": "Content-Type, x-admin-key, x-admin-session",
    "Cache-Control": "no-store",
  };
}

export async function readAnalyticsState() {
  try {
    const parsed = await cfStoreGet(STATE_PATH);
    if (parsed && typeof parsed === "object") {
      memCache = {
        totalVisits: Number(parsed.totalVisits) || 0,
        visitors: parsed.visitors && typeof parsed.visitors === "object" ? parsed.visitors : {},
        blockedIps: parsed.blockedIps && typeof parsed.blockedIps === "object" ? parsed.blockedIps : {},
        adminIps: Array.isArray(parsed.adminIps) ? parsed.adminIps : [...DEFAULT_ADMIN_IPS],
        adminVipDisabled: parsed.adminVipDisabled && typeof parsed.adminVipDisabled === "object" ? parsed.adminVipDisabled : {},
        vipIps: parsed.vipIps && typeof parsed.vipIps === "object" ? parsed.vipIps : {},
        visitorNames: parsed.visitorNames && typeof parsed.visitorNames === "object" ? parsed.visitorNames : {},
        updatedAt: parsed.updatedAt || new Date().toISOString(),
      };
      return memCache;
    }
  } catch {
    // Fallback to memory cache if store unavailable
  }
  if (!memCache) memCache = emptyState();
  return memCache;
}

export async function writeAnalyticsState(state) {
  // Trim oldest visitors if exceeding cap
  const keys = Object.keys(state.visitors || {});
  if (keys.length > MAX_VISITORS) {
    const sorted = keys.sort((a, b) => {
      const ta = new Date(state.visitors[a]?.lastSeen || 0).getTime();
      const tb = new Date(state.visitors[b]?.lastSeen || 0).getTime();
      return tb - ta;
    });
    const trimmed = {};
    for (const k of sorted.slice(0, MAX_VISITORS)) {
      trimmed[k] = state.visitors[k];
    }
    state.visitors = trimmed;
  }
  state.updatedAt = new Date().toISOString();
  memCache = state;
  try {
    await cfStorePut(STATE_PATH, state);
  } catch {
    // Keep memCache updated even if transient store error occurs
  }
  return state;
}

// Shared Private Blob Storage Helper for FIN101 Visitor Analytics & IP Blocking
import { get, put } from "@vercel/blob";
import crypto from "node:crypto";

const STATE_PATH = "admin/analytics-state.json";
const MAX_VISITORS = 800;

let memCache = null;

export function emptyState() {
  return {
    totalVisits: 0,
    visitors: {},
    blockedIps: {},
    updatedAt: new Date().toISOString(),
  };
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
    const result = await get(path, { access: "private", useCache: false });
    if (result && result.statusCode === 200 && result.stream) {
      const text = await new Response(result.stream).text();
      const parsed = JSON.parse(text);
      if (parsed && typeof parsed === "object" && parsed.sections && typeof parsed.sections === "object") {
        chatMemCache.set(netKey, parsed);
        return parsed;
      }
    }
  } catch {
    // Fallback to memory cache if blob does not exist yet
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
    await put(path, JSON.stringify(data), {
      access: "private",
      contentType: "application/json",
      allowOverwrite: true,
      addRandomSuffix: false,
    });
  } catch {
    // Keep in-memory cache even if transient blob error occurs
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
  const expected = process.env.ADMIN_DASHBOARD_KEY || "FIN101-ADMIN-2026";
  const provided = request.headers.get("x-admin-key") || "";
  if (!provided || !expected) return false;
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function corsHeaders(methods = "GET, POST, OPTIONS") {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": methods,
    "Access-Control-Allow-Headers": "Content-Type, x-admin-key",
    "Cache-Control": "no-store",
  };
}

export async function readAnalyticsState() {
  try {
    const result = await get(STATE_PATH, { access: "private", useCache: false });
    if (result && result.statusCode === 200 && result.stream) {
      const text = await new Response(result.stream).text();
      const parsed = JSON.parse(text);
      if (parsed && typeof parsed === "object") {
        memCache = {
          totalVisits: Number(parsed.totalVisits) || 0,
          visitors: parsed.visitors && typeof parsed.visitors === "object" ? parsed.visitors : {},
          blockedIps: parsed.blockedIps && typeof parsed.blockedIps === "object" ? parsed.blockedIps : {},
          updatedAt: parsed.updatedAt || new Date().toISOString(),
        };
        return memCache;
      }
    }
  } catch {
    // Fallback to memory cache if blob not yet created or unavailable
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
    await put(STATE_PATH, JSON.stringify(state), {
      access: "private",
      contentType: "application/json",
      allowOverwrite: true,
      addRandomSuffix: false,
    });
  } catch {
    // Keep memCache updated even if transient blob error occurs
  }
  return state;
}

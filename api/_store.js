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

import type { NextRequest } from "next/server";

export function normalizeIpAddress(value?: string | null) {
  let raw = (value ?? "").trim();
  if (!raw) return "";
  raw = raw.split(",")[0]?.trim() ?? raw;
  if (/^for=/i.test(raw)) {
    raw = raw.replace(/^for=/i, "").replace(/^"|"$/g, "");
  }
  raw = raw.replace(/^::ffff:/i, "");
  if (raw.startsWith("[") && raw.includes("]")) {
    raw = raw.slice(1, raw.indexOf("]"));
  } else {
    const ipv4WithPort = raw.match(/^(\d{1,3}(?:\.\d{1,3}){3}):\d+$/);
    if (ipv4WithPort) raw = ipv4WithPort[1];
  }
  if (raw === "::1" || raw === "127.0.0.1" || raw.toLowerCase() === "localhost") {
    return "Local";
  }
  return raw;
}

export function requestIp(req: NextRequest) {
  const directHeaders = [
    "x-real-ip",
    "cf-connecting-ip",
    "x-forwarded-for",
    "x-client-ip",
    "x-vercel-forwarded-for"
  ];
  for (const header of directHeaders) {
    const value = normalizeIpAddress(req.headers.get(header));
    if (value) return value;
  }
  const forwarded = req.headers.get("forwarded") ?? "";
  const match = forwarded.match(/(?:^|;|,\s*)for="?([^;,"]+)/i);
  return normalizeIpAddress(match?.[1]) || "Unknown IP";
}

export function browserFromUserAgent(userAgent: string) {
  const ua = userAgent.trim();
  if (!ua) return "Unknown Browser";
  if (/^ChatBoxNative\/.*\(android\)/i.test(ua)) return "Android App";
  if (/^ChatBoxNative\/.*\(windows\)/i.test(ua)) return "Desktop App";
  if (/edg\//i.test(ua)) return "Edge";
  if (/opr\//i.test(ua)) return "Opera";
  if (/firefox\//i.test(ua)) return "Firefox";
  if (/samsungbrowser\//i.test(ua)) return "Samsung Browser";
  if (/crios\//i.test(ua)) return "Chrome iOS";
  if (/chrome\//i.test(ua) || /chromium\//i.test(ua)) return "Chrome";
  if (/safari\//i.test(ua)) return "Safari";
  return "Unknown Browser";
}

export function deviceNameFromUserAgent(userAgent: string) {
  const ua = userAgent.trim();
  if (/^ChatBoxNative\/.*\(android\)/i.test(ua)) return "ChatBox Android App";
  if (/^ChatBoxNative\/.*\(windows\)/i.test(ua)) return "ChatBox Desktop App";
  if (/iphone|ipad|ipod/i.test(ua)) return "iOS Device";
  if (/android/i.test(ua)) return "Android Device";
  if (/windows/i.test(ua)) return "Desktop Device";
  if (/macintosh|mac os/i.test(ua)) return "Mac Device";
  if (/linux/i.test(ua)) return "Linux Device";
  return "Desktop Device";
}

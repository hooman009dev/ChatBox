import type { NextRequest } from "next/server";
import type { MobileTokenPair } from "@/lib/auth";
import type { PublicUser } from "@/lib/types";
import { requestIp } from "@/lib/request-meta";
import { initialAppearance } from "@/lib/initial-appearance";

export function getNativeSessionMeta(req: NextRequest, input?: {
  platform?: string;
  deviceName?: string;
}) {
  const userAgent = req.headers.get("user-agent") ?? "";
  const platform = (input?.platform ?? "").trim().toLowerCase();
  const deviceName = (input?.deviceName ?? "").trim();
  const inferredDevice = platform.includes("android")
    ? "ChatBox Android App"
    : platform.includes("windows")
      ? "ChatBox Windows App"
      : /android/i.test(userAgent)
        ? "ChatBox Android App"
        : /windows/i.test(userAgent)
          ? "ChatBox Windows App"
          : "ChatBox Native App";
  return {
    deviceName: deviceName || inferredDevice,
    browser: platform.includes("android")
      ? "Android App"
      : platform.includes("windows")
        ? "Windows App"
        : "ChatBox Native",
    ipAddress: requestIp(req),
    approxLocation: "Unknown"
  };
}

export function mobileAuthPayload(user: PublicUser, tokens: MobileTokenPair) {
  const appearance = initialAppearance(user.id);
  return {
    user: { ...user, initialTheme: appearance.initialTheme, avatarUrl: user.avatarUrl || appearance.avatarUrl },
    accessToken: tokens.accessToken,
    refreshToken: tokens.refreshToken,
    accessExpiresAt: tokens.accessExpiresAt,
    refreshExpiresAt: tokens.refreshExpiresAt,
    sessionId: tokens.sessionId
  };
}

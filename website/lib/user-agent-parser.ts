/**
 * Parse User Agent string to extract browser and OS information
 */

export interface ParsedUserAgent {
  browser: string;
  os: string;
  device: string;
}

export function parseUserAgent(userAgent: string): ParsedUserAgent {
  if (!userAgent || userAgent === "unknown") {
    return {
      browser: "Unknown Browser",
      os: "Unknown OS",
      device: "Unknown Device"
    };
  }

  const ua = userAgent.toLowerCase();

  // Detect Browser
  let browser = "Unknown Browser";
  
  if (ua.includes("edg/")) {
    browser = "Microsoft Edge";
  } else if (ua.includes("chrome/") && !ua.includes("edg")) {
    browser = "Google Chrome";
  } else if (ua.includes("firefox/")) {
    browser = "Mozilla Firefox";
  } else if (ua.includes("safari/") && !ua.includes("chrome")) {
    browser = "Safari";
  } else if (ua.includes("opera/") || ua.includes("opr/")) {
    browser = "Opera";
  } else if (ua.includes("msie") || ua.includes("trident/")) {
    browser = "Internet Explorer";
  }

  // Detect OS
  let os = "Unknown OS";
  
  if (ua.includes("windows nt 10.0")) {
    os = "Windows 10/11";
  } else if (ua.includes("windows nt 6.3")) {
    os = "Windows 8.1";
  } else if (ua.includes("windows nt 6.2")) {
    os = "Windows 8";
  } else if (ua.includes("windows nt 6.1")) {
    os = "Windows 7";
  } else if (ua.includes("windows")) {
    os = "Windows";
  } else if (ua.includes("mac os x")) {
    const match = ua.match(/mac os x (\d+[._]\d+[._]?\d*)/);
    if (match) {
      const version = match[1].replace(/_/g, ".");
      os = `macOS ${version}`;
    } else {
      os = "macOS";
    }
  } else if (ua.includes("linux")) {
    if (ua.includes("android")) {
      os = "Android";
    } else if (ua.includes("ubuntu")) {
      os = "Ubuntu";
    } else {
      os = "Linux";
    }
  } else if (ua.includes("iphone") || ua.includes("ipad")) {
    os = "iOS";
  }

  // Detect Device
  let device = "Desktop";
  
  if (ua.includes("mobile") || ua.includes("android")) {
    device = "Mobile";
  } else if (ua.includes("tablet") || ua.includes("ipad")) {
    device = "Tablet";
  }

  return { browser, os, device };
}

export function formatUserAgent(userAgent: string): string {
  const parsed = parseUserAgent(userAgent);
  return `${parsed.browser} on ${parsed.os}`;
}

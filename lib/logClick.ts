import { prisma } from "@/lib/prisma";
import { UAParser } from "ua-parser-js";

async function getCountry(ip: string): Promise<string | null> {
  if (ip === "Unknown" || ip === "::1" || ip.startsWith("127.")) {
    console.log("Skipping geolocation for local/unknown IP:", ip);
    return null;
  }

  try {
    console.log("Looking up country for IP:", ip);
    const res = await fetch(`http://ip-api.com/json/${ip}`);
    const data = await res.json();
    console.log("ip-api response:", JSON.stringify(data));
    return data.country || null;
  } catch (err) {
    console.log("Geolocation lookup failed:", err);
    return null;
  }
}

// Records one click event for a given Url (by its database id).
// Called WITHOUT await from the redirect route, so this runs
// in the background and never delays the actual redirect.
export async function logClick(urlId: number, req: Request) {
  // The raw browser "fingerprint" string, e.g.
  // "Mozilla/5.0 (Windows NT 10.0...) Chrome/120..."
  const userAgent = req.headers.get("user-agent") || "";

  // Which page (if any) linked the visitor here.
  // Spelled "referer" (one 'r') because that's the actual HTTP header name —
  // a long-standing typo baked into the web standard itself, not ours.
  const referrer = req.headers.get("referer") || null;

  // ua-parser-js turns that messy user-agent string into clean,
  // structured data instead of us having to parse it by hand.
  const parser = new UAParser(userAgent);
  const browser = parser.getBrowser().name || "Unknown";
  const device = parser.getDevice().type || "desktop";

  // Hosting platforms/proxies commonly forward the visitor's real IP
  // in this header. Locally, this may come back empty — that's expected;
  // we're not building full geolocation for this project.
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0] || "Unknown";

  const country = await getCountry(ip);

  // Write one row into the new Click table, linked to its parent Url
  // via urlId (the foreign key we defined in schema.prisma).
  await prisma.click.create({
    data: {
      urlId,
      browser,
      device,
      referrer,
      ip,
      country,
    },
  });
}
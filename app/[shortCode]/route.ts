import { NextRequest, NextResponse, after } from "next/server";
import { prisma } from "@/lib/prisma";
import { redis } from "@/lib/redis";
import { logClick } from "@/lib/logClick";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ shortCode: string }> }
) {
  // Next.js 16 gives route params as a Promise now — must await to get the actual value
  const { shortCode } = await params;

  // STEP 1: Check Redis first — this is the "fast path".
  // If the short code was recently visited, its destination URL
  // is already sitting in Redis and we skip Postgres entirely.
  const cachedUrl = await redis.get(`shortcode:${shortCode}`);

  if (cachedUrl) {
    console.log("Fetching URL from redis cache"); // cache hit
    // Need the url's id to log a click, but Redis only stored the destination URL,
    // not the id. So we do a quick lookup just for the id.
    const urlRecord = await prisma.url.findUnique({
      where: { shortCode },
      select: { id: true },
    });

    if (urlRecord) {
      // after() keeps this running even after the redirect response is sent,
      // so Vercel doesn't kill it mid-flight the way it can with a bare no-await call.
      after(() => logClick(urlRecord.id, req));
    }

    return NextResponse.redirect(cachedUrl);
  }

  // STEP 2: Cache miss — nothing in Redis, so fall back to Postgres,
  // the real source of truth for this data.
  console.log("Cache miss - fetching from postgres");
  const url = await prisma.url.findUnique({
    where: { shortCode },
  });

  // No row found at all — this short code has never existed.
  if (!url) {
    return NextResponse.json({ error: "Short URL not found" }, { status: 404 });
  }

  // Row exists, but it was manually deactivated — block the redirect.
  if (!url.isActive) {
    return NextResponse.json(
      { error: "This link has been deactivated" },
      { status: 403 }
    );
  }

  // Row exists and is active, but its expiry date has passed.
  // 410 Gone = "this used to work, but is intentionally no longer available"
  // (different from 404, which means "never existed").
  if (url.expiresAt && url.expiresAt < new Date()) {
    return NextResponse.json(
      { error: "This link has expired" },
      { status: 410 }
    );
  }

  // STEP 3: We now know this link is valid and active —
  // save it into Redis so the NEXT visit to this same short code
  // hits the fast path instead of Postgres. Expires after 5 minutes (300s),
  // so a future deactivation/expiry still gets respected reasonably soon.
  console.log("Caching URL in redis for 5 minutes");
  await redis.set(`shortcode:${shortCode}`, url.originalUrl, "EX", 300);

  // STEP 4: Log this click for analytics — using after() so Vercel
  // keeps this alive long enough to finish, even after the redirect is sent.
  after(() => logClick(url.id, req));

  // STEP 5: Finally, send the visitor on their way.
  return NextResponse.redirect(url.originalUrl);
}
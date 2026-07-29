import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(
    req: NextRequest,
    { params }: { params: Promise<{ shortCode: string }> }
) {
    const { shortCode } = await params;

    // First, find the Url row itself — we need its id for every query below
    const url = await prisma.url.findUnique({
        where: { shortCode },
    });

    if (!url) {
        return NextResponse.json({ error: "Short URL not found" }, { status: 404 });
    }

    // Total clicks: just count every Click row linked to this url
    const totalClicks = await prisma.click.count({
        where: { urlId: url.id },
    });

    // Unique visitors: count distinct IPs among this url's clicks
    const uniqueIps = await prisma.click.findMany({
        where: { urlId: url.id },
        distinct: ["ip"],
        select: { ip: true },
    });
    const uniqueVisitors = uniqueIps.length;

    // Top 5 referrers: bucket clicks by referrer, count each bucket, sort biggest first
    const topReferrers = await prisma.click.groupBy({
    by: ["referrer"],
    where: { urlId: url.id },
    _count: { id: true },              // ← changed from { _all: true }
    orderBy: { _count: { id: "desc" } }, // ← changed from { _all: "desc" }
    take: 5,
});

const topCountries = await prisma.click.groupBy({
    by: ["country"],
    where: { urlId: url.id },
    _count: { id: true },              // ← changed from { _all: true }
    orderBy: { _count: { id: "desc" } }, // ← changed from { _all: "desc" }
    take: 5,
});

    // Clicks over the last 7 days: fetch raw timestamps, then bucket by day ourselves
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    const recentClicks = await prisma.click.findMany({
        where: {
            urlId: url.id,
            timestamp: { gte: sevenDaysAgo },
        },
        select: { timestamp: true },
    });

    // Group those timestamps into day buckets, e.g. "2026-07-28" -> 3
    const clicksByDay: Record<string, number> = {};
    for (const click of recentClicks) {
        const day = click.timestamp.toISOString().split("T")[0]; // "2026-07-28"
        clicksByDay[day] = (clicksByDay[day] || 0) + 1;
    }

    return NextResponse.json({
        shortCode: url.shortCode,
        totalClicks,
        uniqueVisitors,
        topReferrers: topReferrers.map((r) => ({
            referrer: r.referrer || "Direct",
            count: r._count.id,
        })),
        topCountries: topCountries.map((c) => ({
            country: c.country || "Unknown",
            count: c._count.id,
        })),
        clicksLast7Days: clicksByDay,
    });
}
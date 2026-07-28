import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { redis } from "@/lib/redis";

export async function GET(
    req: NextRequest,
    { params }: { params: Promise<{ shortCode: string }> }
) {
    const { shortCode } = await params;

    //step 1: check redis first
    const cachedUrl = await redis.get(`shortcode:${shortCode}`);
    if(cachedUrl){
        console.log("Fetching URL from redis cache");//cache hit - skip  postgres entirely
        return NextResponse.redirect(cachedUrl);
    }

    //step 2: cache miss - fetch from postgres
    console.log("Cache miss - fetching from postgres");
    const url = await prisma.url.findUnique({
        where: { shortCode },
    });

    if (!url) {
        return NextResponse.json({ error: "Short URL not found" }, { status: 404 });
    }

    if (!url.isActive) {
        return NextResponse.json(
            { error: "This link has been deactivated" },
            { status: 403 }
        );
    }

    if (url.expiresAt && url.expiresAt < new Date()) {
        return NextResponse.json(
            { error: "This link has expired" },
            { status: 410 }
        );
    }

    //step 3:cache it for next time, with a 5 minute TTL
    console.log("Caching URL in redis for 5 minutes");
    await redis.set(`shortcode:${shortCode}`, url.originalUrl, "EX", 300);

    return NextResponse.redirect(url.originalUrl);
}
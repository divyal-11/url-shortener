import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(
    req: NextRequest,
    { params }: { params: Promise<{ shortCode: string }> }
) {
    const { shortCode } = await params;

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

    return NextResponse.redirect(url.originalUrl);
}
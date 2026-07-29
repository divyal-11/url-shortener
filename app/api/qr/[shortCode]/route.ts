import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import QRCode from "qrcode";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ shortCode: string }> }
) {
  const { shortCode } = await params;

  // Confirm this short code actually exists before generating a QR for it
  const url = await prisma.url.findUnique({
    where: { shortCode },
  });

  if (!url) {
    return NextResponse.json({ error: "Short URL not found" }, { status: 404 });
  }

  const shortUrl = `${req.nextUrl.origin}/${shortCode}`;

  const svg = await QRCode.toString(shortUrl, { type: "svg" });

  return new NextResponse(svg, {
    headers: {
      "Content-Type": "image/svg+xml",
    },
  });
}
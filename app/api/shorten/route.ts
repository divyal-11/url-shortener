import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

const BASE62_CHARS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";

function encodeBase62(num: number): string {
  if (num === 0) return BASE62_CHARS[0];
  let result = "";
  while (num > 0) {
    const remainder = num % 62;
    result = BASE62_CHARS[remainder] + result;
    num = Math.floor(num / 62);
  }
  return result;
}

function isValidUrl(str: string): boolean {
  try {
    new URL(str);
    return true;
  } catch {
    return false;
  }
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const { originalUrl, customAlias, expiresAt } = body;

  if (!originalUrl || !isValidUrl(originalUrl)) {
    return NextResponse.json({ error: "Invalid URL" }, { status: 400 });
  }

  // If the user wants a custom alias, check it isn't already taken
  if (customAlias) {
    const existing = await prisma.url.findUnique({
      where: { shortCode: customAlias },
    });
    if (existing) {
      return NextResponse.json(
        { error: "That alias is already taken" },
        { status: 409 }
      );
    }
  }

  // Step 1: create the row WITHOUT a shortCode yet, just to get an id
  // We use a temporary placeholder because shortCode is required+unique in the schema
  const created = await prisma.url.create({
    data: {
      shortCode: `temp-${Date.now()}`, // placeholder, replaced below
      originalUrl,
      customAlias: !!customAlias,
      expiresAt: expiresAt ? new Date(expiresAt) : null,
    },
  });

  // Step 2: decide the real shortCode
  const finalShortCode = customAlias || encodeBase62(created.id);

  // Step 3: update the row with the real shortCode
  const url = await prisma.url.update({
    where: { id: created.id },
    data: { shortCode: finalShortCode },
  });

  const baseUrl = req.nextUrl.origin;

  return NextResponse.json({
    shortCode: url.shortCode,
    shortUrl: `${baseUrl}/${url.shortCode}`,
  });
}



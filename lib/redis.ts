import Redis from "ioredis";

const globalForRedis = globalThis as unknown as {
  redis: Redis | undefined;
};

function createRedisClient() {
  const url = process.env.REDIS_URL || "redis://localhost:6379";

  // Upstash (production) requires TLS; local Docker Redis does not.
  const isUpstash = url.includes("upstash.io");

  return new Redis(url, {
    tls: isUpstash ? {} : undefined,
  });
}

export const redis =
  globalForRedis.redis ?? createRedisClient();

if (process.env.NODE_ENV !== "production") {
  globalForRedis.redis = redis;
} 
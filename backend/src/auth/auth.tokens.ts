import crypto from "node:crypto";
import jwt from "jsonwebtoken";

const accessTokenTtlSeconds = Number(process.env.ACCESS_TOKEN_TTL_SECONDS) || 24 * 60 * 60; // 24 hours (configurable via ACCESS_TOKEN_TTL_SECONDS)
const refreshTokenTtlMs = 30 * 24 * 60 * 60 * 1000; // 30 days

function getJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error("JWT_SECRET is required");
  }
  return secret;
}

export function createAccessToken(userId: string, role: string) {
  return jwt.sign({ sub: userId, role }, getJwtSecret(), {
    expiresIn: accessTokenTtlSeconds,
  });
}

export function createRefreshToken() {
  return {
    value: crypto.randomBytes(48).toString("hex"),
    expiresAt: new Date(Date.now() + refreshTokenTtlMs),
  };
}

export function hashToken(token: string) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export function createOneTimeToken() {
  return crypto.randomBytes(32).toString("hex");
}

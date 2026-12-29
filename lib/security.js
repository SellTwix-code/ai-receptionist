// Tamper-proof seals, password checks and a few web helpers.
import { createHash, createHmac, timingSafeEqual } from "node:crypto";

// Uses the Claude API key as the secret ingredient. The key itself can't be worked out from the result.
const hmac = (purpose, value) => createHmac("sha256", `${purpose}:${process.env.ANTHROPIC_API_KEY}`).update(value).digest("base64url");

export function safeEqual(a, b) {
  const hash = (v) => createHash("sha256").update(String(v)).digest();
  return timingSafeEqual(hash(a), hash(b));
}

// Seal some data so that a visitor can hold it but can't change it.
export function seal(purpose, data, lifetimeMs, now) {
  const body = Buffer.from(JSON.stringify({ data, expires: now.getTime() + lifetimeMs })).toString("base64url");
  return `${body}.${hmac(purpose, body)}`;
}

export function unseal(purpose, sealed, now) {
  if (typeof sealed !== "string") return null;
  const [body, signature] = sealed.split(".");
  if (!body || !signature || !safeEqual(signature, hmac(purpose, body))) return null;
  const { data, expires } = JSON.parse(Buffer.from(body, "base64url").toString());
  return expires > now.getTime() ? data : null;
}

// Count visitors without storing their internet address.
export function visitorId(ip = "unknown") {
  // Home IPv6 connections own a whole block of addresses, so count the block.
  let address = ip;
  if (ip.includes(":") && !ip.includes(".")) {
    const [head, tail] = ip.split("::");
    const start = head ? head.split(":") : [];
    const end = tail ? tail.split(":") : [];
    const full = ip.includes("::") ? [...start, ...Array(Math.max(0, 8 - start.length - end.length)).fill("0"), ...end] : start;
    address = full.slice(0, 4).map((part) => parseInt(part, 16).toString(16)).join(":");
  }
  return hmac("visitor", address);
}

export const json = (data, status = 200, headers = {}) =>
  Response.json(data, { status, headers: { "Cache-Control": "no-store", ...headers } });

// Only our own pages may send data. Browsers always state where a POST came from.
export function fromOurSite(req) {
  const origin = req.headers.get("origin");
  return Boolean(origin) && URL.canParse(origin) && new URL(origin).host === new URL(req.url).host;
}

export async function readJson(req, maxBytes = 200_000) {
  const body = await req.text();
  if (body.length > maxBytes) return null;
  try {
    const data = JSON.parse(body);
    return data && typeof data === "object" ? data : null;
  } catch {
    return null;
  }
}

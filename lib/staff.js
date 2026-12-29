// Your private page: logging in, then listing and updating the requests for every business.
import { atLimit, countOne } from "./limits.js";
import { fromOurSite, json, readJson, safeEqual, seal, unseal, visitorId } from "./security.js";
import { localNow } from "./time.js";

const LOGIN_LIFETIME = 12 * 60 * 60 * 1000;
const WRONG_PASSWORDS_PER_DAY = 10;
const MIN_PASSWORD_LENGTH = 12;
const STATUSES = { reservation: ["new", "confirmed", "declined"], question: ["new", "answered"] };

const cookie = (value, seconds) => ({ "Set-Cookie": `staff=${value}; Path=/api/staff; Max-Age=${seconds}; HttpOnly; Secure; SameSite=Strict` });

export async function handleStaff(req, { settings, store, ip, now = new Date() }) {
  const password = process.env.STAFF_PASSWORD ?? "";
  if (password.length < MIN_PASSWORD_LENGTH) {
    return json({ error: `Setup needed: in Netlify, set STAFF_PASSWORD to at least ${MIN_PASSWORD_LENGTH} characters, then deploy again.` }, 503);
  }
  // Changing the password logs everyone out.
  const purpose = `staff:${password}`;
  const token = req.headers.get("cookie")?.match(/(?:^|;\s*)staff=([^;]+)/)?.[1];
  const loggedIn = unseal(purpose, token, now) === "staff";

  if (req.method === "GET") return loggedIn ? json({ requests: await listRequests(store) }) : json({ error: "Please log in." }, 401);
  if (req.method !== "POST") return json({ error: "Not allowed." }, 405);
  if (!fromOurSite(req)) return json({ error: "Not allowed." }, 403);
  const body = await readJson(req, 2_000);

  if (body?.action === "login") {
    const key = `limits/${localNow(settings.timezone, now).date}/login/${visitorId(ip)}`;
    if (await atLimit(store, key, WRONG_PASSWORDS_PER_DAY)) return json({ error: "Too many wrong passwords. Try again tomorrow." }, 429);
    if (!safeEqual(body.password, password)) {
      await countOne(store, key, WRONG_PASSWORDS_PER_DAY);
      return json({ error: "Wrong password." }, 401);
    }
    return json({ ok: true }, 200, cookie(seal(purpose, "staff", LOGIN_LIFETIME, now), LOGIN_LIFETIME / 1000));
  }
  if (body?.action === "logout") return json({ ok: true }, 200, cookie("", 0));
  if (!loggedIn) return json({ error: "Please log in." }, 401);

  if (typeof body?.id !== "string" || !/^[\w.:-]{1,100}$/.test(body.id)) return json({ error: "Request not found." }, 404);
  const key = `requests/${body.id}`;
  const request = await store.get(key, { type: "json" });
  if (!request) return json({ error: "Request not found." }, 404);

  if (body.action === "delete") {
    await store.delete(key);
    return json({ ok: true });
  }
  if (body.action === "status" && STATUSES[request.type].includes(body.status)) {
    await store.setJSON(key, { ...request, status: body.status });
    return json({ ok: true });
  }
  return json({ error: "Not understood." }, 400);
}

// The newest 200 requests, newest first.
async function listRequests(store) {
  const { blobs } = await store.list({ prefix: "requests/" });
  const keys = blobs.map((b) => b.key).sort().reverse().slice(0, 200);
  return (await Promise.all(keys.map((k) => store.get(k, { type: "json" })))).filter(Boolean);
}

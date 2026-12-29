// Practice mode, for running the site on a computer: npm run practice
// Requests are kept in memory. Replies are canned unless ANTHROPIC_API_KEY is set.
import http from "node:http";
import { readFile } from "node:fs/promises";
import Anthropic from "@anthropic-ai/sdk";
import business from "../business.js";
import "./build.js";
import { handleChat } from "../lib/chat.js";
import { handleStaff } from "../lib/staff.js";
import { addDays, hoursOn, localNow } from "../lib/time.js";
import { memoryStore, says, uses } from "../test/helpers.js";

const real = Boolean(process.env.ANTHROPIC_API_KEY);
process.env.ANTHROPIC_API_KEY ||= "practice";
process.env.STAFF_PASSWORD ||= "practice-password";

function cannedReply({ messages }) {
  const last = messages.at(-1).content;
  if (Array.isArray(last)) return says(last[0].is_error ? last[0].content : "I've sent that to our staff. They'll contact you.");
  const guest = { name: "Practice Guest", phone: "212 555 0111" };
  if (/allerg/i.test(last)) return uses("send_question_to_staff", { ...guest, question: last });
  if (/table/i.test(last)) {
    const today = localNow(business.timezone).date;
    const date = Array.from({ length: 14 }, (_, i) => addDays(today, i + 1)).find((d) => hoursOn(business, d).length);
    return uses("send_reservation_request", { ...guest, date, time: hoursOn(business, date)[0][0], party_size: 4, notes: "" });
  }
  return says("This is a practice reply. Try asking for a table, or mention an allergy.");
}

const store = memoryStore();
const claude = real ? new Anthropic() : { beta: { messages: { create: async (p) => cannedReply(p) } } };
const types = { html: "text/html", css: "text/css", js: "text/javascript", json: "application/json", svg: "image/svg+xml" };
const port = Number(process.env.PORT) || 8888;

http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const request = new Request(url, { method: req.method, headers: req.headers, body: chunks.length ? Buffer.concat(chunks) : undefined });
  const context = { business, store, claude, ip: req.socket.remoteAddress };
  if (url.pathname === "/api/chat" || url.pathname === "/api/staff") {
    const reply = await (url.pathname === "/api/chat" ? handleChat : handleStaff)(request, context);
    res.writeHead(reply.status, Object.fromEntries(reply.headers)).end(await reply.text());
    return;
  }
  const file = url.pathname === "/" ? "index.html" : url.pathname.slice(1);
  if (!/^[\w-]+\.\w+$/.test(file)) return res.writeHead(404).end();
  try {
    const body = await readFile(new URL(`../public/${file}`, import.meta.url));
    res.writeHead(200, { "Content-Type": types[file.split(".").pop()] ?? "text/plain", "Content-Security-Policy": "default-src 'self'" }).end(body);
  } catch {
    res.writeHead(404).end("Not found");
  }
}).listen(port, () => {
  console.log(`Open http://localhost:${port} (${real ? "real AI replies, which cost money" : "practice replies"}). Staff page: /staff.html`);
  if (process.env.STAFF_PASSWORD === "practice-password") console.log("Staff password: practice-password");
});

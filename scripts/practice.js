// Practice mode, for running everything on a computer: npm run practice
// It also starts two pretend websites: one approved to show the chat, and one that isn't.
// Requests are kept in memory. Replies are canned unless ANTHROPIC_API_KEY is set.
import http from "node:http";
import { readFile } from "node:fs/promises";
import Anthropic from "@anthropic-ai/sdk";
import settings from "../settings.js";
import "./build.js";
import { handleChat } from "../lib/chat.js";
import { handleStaff } from "../lib/staff.js";
import { addDays, hoursOn, localNow } from "../lib/time.js";
import { approvedOrigins } from "../lib/domains.js";
import { emailSetting } from "../lib/email.js";
import { chatPage } from "../lib/widget.js";
import { memoryStore, says, uses } from "../test/helpers.js";

const { businesses } = await import("../lib/businesses.generated.js");
const business = businesses["tonys-table"] ?? Object.values(businesses)[0];
const businessId = Object.keys(businesses).find((id) => businesses[id] === business);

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

// Emails are printed instead of sent.
process.env.RESEND_API_KEY = "practice";
for (const id of Object.keys(businesses)) process.env[emailSetting(id)] = `${id}@example.com`;
const sendEmail = async (_, { body }) => {
  const { to, subject, text } = JSON.parse(body);
  console.log(`\n--- Email to ${to} ---\n${subject}\n\n${text}\n---`);
  return Response.json({ id: "practice" });
};

const store = memoryStore();
const claude = real ? new Anthropic() : { beta: { messages: { create: async (p) => cannedReply(p) } } };
const types = { html: "text/html", css: "text/css", js: "text/javascript", json: "application/json", svg: "image/svg+xml" };
const port = Number(process.env.PORT) || 8888;
const approvedSite = `http://localhost:${port + 1}`;
const origins = (b) => [...approvedOrigins(b), approvedSite];

// The pretend websites
for (const [offset, label] of [[1, "approved"], [2, "not approved"]]) {
  http.createServer((_, res) => res.writeHead(200, { "Content-Type": "text/html" }).end(`<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Another website</title>
<style>body{font:18px/1.6 Georgia,serif;max-width:40rem;margin:2rem auto;padding:0 1rem} button{all:unset;color:red}</style>
<h1>Another website (${label})</h1><p>This stands in for a business's own site.</p><button data-open-chat>Ask us a question</button>
<script src="http://localhost:${port}/widget.js" data-business="${businessId}" async></script></html>`)).listen(port + offset);
}

http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const request = new Request(url, { method: req.method, headers: req.headers, body: chunks.length ? Buffer.concat(chunks) : undefined });
  const context = { businesses, settings, store, claude, sendEmail, ip: req.socket.remoteAddress };
  if (url.pathname === "/api/chat" || url.pathname === "/api/staff") {
    const reply = await (url.pathname === "/api/chat" ? handleChat : handleStaff)(request, context);
    res.writeHead(reply.status, Object.fromEntries(reply.headers)).end(await reply.text());
    return;
  }
  const chat = url.pathname.match(/^\/chat\/([\w-]+)$/);
  if (chat) {
    const page = chatPage(chat[1], businesses, origins);
    return res.writeHead(page.status, Object.fromEntries(page.headers)).end(await page.text());
  }
  const file = url.pathname === "/" ? "index.html" : url.pathname.slice(1);
  if (!/^(b\/)?[\w-]+\.\w+$/.test(file)) return res.writeHead(404).end();
  try {
    let body = await readFile(new URL(`../public/${file}`, import.meta.url));
    if (file.startsWith("b/")) body = JSON.stringify({ ...JSON.parse(body), approvedOrigins: [approvedSite] });
    res.writeHead(200, { "Access-Control-Allow-Origin": "*", "Content-Type": types[file.split(".").pop()] ?? "text/plain", "Content-Security-Policy": "default-src 'self'" }).end(body);
  } catch {
    res.writeHead(404).end("Not found");
  }
}).listen(port, () => {
  console.log(`Open http://localhost:${port} (${real ? "real AI replies, which cost money" : "practice replies"}). Staff page: /staff.html`);
  console.log(`Approved website: ${approvedSite}   Not approved: http://localhost:${port + 2}`);
  if (process.env.STAFF_PASSWORD === "practice-password") console.log("Staff password: practice-password");
});

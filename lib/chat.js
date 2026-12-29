// What happens each time a visitor sends a message.
import { randomUUID } from "node:crypto";
import Anthropic from "@anthropic-ai/sdk";
import { buildInstructions, buildToday } from "./prompt.js";
import { TOOLS, checkRequest } from "./requests.js";
import { allergyNotice, makeReplySafe, mentionsAllergy } from "./safety.js";
import { fromOurSite, json, readJson, seal, unseal, visitorId } from "./security.js";
import { countOne, deleteOldCounters } from "./limits.js";
import { localNow } from "./time.js";

const CHAT_LIFETIME = 24 * 60 * 60 * 1000;
const MAX_REMEMBERED = 40; // messages, counting both sides
const MAX_SENT_PER_CHAT = 5;
const MAX_AI_CALLS = 4; // per visitor message
const TIME_BUDGET = 45_000;

export async function handleChat(req, { business, store, claude, ip, now = new Date(), background = () => {} }) {
  if (req.method !== "POST") return json({ error: "Not allowed." }, 405);
  if (!fromOurSite(req)) return json({ error: "Please use the chat on our website." }, 403);
  const { limits, phone } = business;

  const body = await readJson(req);
  const message = typeof body?.message === "string" ? body.message.trim() : "";
  if (!message) return json({ error: "Please type a message." }, 400);
  if (message.length > limits.maxMessageCharacters) {
    return json({ error: `Please keep messages under ${limits.maxMessageCharacters} characters.` }, 400);
  }

  // Check the limits before spending any money.
  const { date: today } = localNow(business.timezone, now);
  if (!(await countOne(store, `limits/${today}/visitor/${visitorId(ip)}`, limits.messagesPerVisitorPerDay))) {
    return json({ error: `You've reached today's message limit. Please call us at ${phone}.` }, 429);
  }
  if (!(await countOne(store, `limits/${today}/site`, limits.messagesPerDayWholeSite))) {
    return json({ error: `The chat is taking a break for today. Please call us at ${phone}.` }, 429);
  }
  background(deleteOldCounters(store, today).catch((e) => console.error("Counter clean-up failed:", e.message)));

  // The visitor's browser holds the chat so far, sealed so it can't be edited.
  const chat = unseal("chat", body.state, now) ?? { messages: [], sent: [] };
  const messages = [...chat.messages, { role: "user", content: message }];
  const sentBefore = chat.sent.length;

  let reply = await askClaude({ business, store, claude, messages, sent: chat.sent, now });
  const sentNow = chat.sent.slice(sentBefore);
  if (!reply) {
    reply = sentNow.length
      ? "I've passed that to our staff. They'll contact you."
      : `Sorry, I'm having trouble answering right now. Please try again or call us at ${phone}.`;
  }

  const allergyChat = messages.some((m) => m.role === "user" && mentionsAllergy(m.content));
  reply = makeReplySafe(reply, { business, allergyChat, sent: chat.sent.map((s) => s.type) });

  const remembered = [...messages, { role: "assistant", content: reply }].slice(-MAX_REMEMBERED);
  return json({
    reply,
    notice: mentionsAllergy(message) || mentionsAllergy(reply) ? allergyNotice(business) : null,
    sent: sentNow,
    state: seal("chat", { messages: remembered, sent: chat.sent }, CHAT_LIFETIME, now),
  });
}

// Asks Claude for a reply. If Claude wants to send something to staff, that's
// checked and saved here, and then Claude is told how it went.
// Returns null if there's no usable reply.
async function askClaude({ business, store, claude, messages, sent, now }) {
  const deadline = Date.now() + TIME_BUDGET;
  const thread = [...messages];
  const system = [
    { type: "text", text: buildInstructions(business), cache_control: { type: "ephemeral" } },
    { type: "text", text: buildToday(business, sent, now) },
  ];

  try {
    for (let call = 0; call < MAX_AI_CALLS; call++) {
      const timeLeft = deadline - Date.now();
      if (timeLeft < 3_000) return null;
      const response = await claude.beta.messages.create(
        {
          model: business.model,
          max_tokens: 4000,
          output_config: { effort: "low" },
          system,
          tools: TOOLS,
          messages: thread,
          // If a safety filter wrongly stops a reply, a backup model may answer instead.
          betas: ["server-side-fallback-2026-07-01"],
          fallbacks: "default",
        },
        { timeout: timeLeft, maxRetries: 1, signal: AbortSignal.timeout(timeLeft) },
      );

      if (response.stop_reason === "tool_use") {
        const results = [];
        for (const block of response.content.filter((b) => b.type === "tool_use")) {
          results.push({ type: "tool_result", tool_use_id: block.id, ...(await sendToStaff(block, { business, store, sent, now })) });
        }
        thread.push({ role: "assistant", content: response.content }, { role: "user", content: results });
        continue;
      }
      if (response.stop_reason !== "end_turn") {
        console.error("Claude stopped early:", response.stop_reason);
        return null;
      }
      return response.content.filter((b) => b.type === "text").map((b) => b.text).join("").trim() || null;
    }
    console.error("Claude used too many steps.");
  } catch (error) {
    if (error instanceof Anthropic.AuthenticationError) console.error("Claude rejected the API key. Check ANTHROPIC_API_KEY.");
    else if (error instanceof Anthropic.APIError) console.error(`Claude API error ${error.status ?? ""}:`, error.message);
    else console.error("Chat error:", error);
  }
  return null;
}

async function sendToStaff(block, { business, store, sent, now }) {
  const failed = (content) => ({ is_error: true, content });
  const { request, error } = checkRequest(block.name, block.input, business, now);
  if (error) return failed(`Not sent. ${error}`);

  const summary = request.type === "reservation"
    ? { type: request.type, date: request.date, time: request.time, partySize: request.partySize }
    : { type: request.type };
  const mark = JSON.stringify(request);
  if (sent.some((s) => s.mark === mark)) return { content: "Staff already have this exact request. It wasn't sent twice." };
  if (sent.length >= MAX_SENT_PER_CHAT) return failed(`Not sent. This chat has sent enough requests. Ask the guest to call ${business.phone}.`);

  try {
    const id = `${now.toISOString()}_${randomUUID()}`;
    await store.setJSON(`requests/${id}`, { id, createdAt: now.toISOString(), status: "new", ...request });
  } catch (e) {
    console.error("Couldn't save a request:", e.message);
    return failed(`Not sent, because of a technical problem. Ask the guest to call ${business.phone}.`);
  }
  sent.push({ ...summary, mark });
  return { content: "Sent to staff. It isn't confirmed yet: staff will contact the guest." };
}

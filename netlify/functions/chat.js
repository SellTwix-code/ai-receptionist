import Anthropic from "@anthropic-ai/sdk";
import { getStore } from "@netlify/blobs";
import settings from "../../settings.js";
import { businesses } from "../../lib/businesses.generated.js";
import { handleChat } from "../../lib/chat.js";

export default async (req, context) => {
  if (!process.env.ANTHROPIC_API_KEY) {
    console.error("Setup needed: add ANTHROPIC_API_KEY in Netlify, then deploy again.");
    return Response.json({ error: "The chat isn't switched on yet." }, { status: 503 });
  }
  return handleChat(req, {
    businesses,
    settings,
    store: getStore({ name: "receptionist", consistency: "strong" }),
    claude: new Anthropic(),
    ip: context.ip,
    background: (work) => context.waitUntil(work),
  });
};

export const config = { path: "/api/chat" };

import { getStore } from "@netlify/blobs";
import business from "../../business.js";
import { handleStaff } from "../../lib/staff.js";

export default async (req, context) => {
  if (!process.env.ANTHROPIC_API_KEY) {
    return Response.json({ error: "Setup needed: add ANTHROPIC_API_KEY in Netlify, then deploy again." }, { status: 503 });
  }
  return handleStaff(req, { business, store: getStore({ name: "receptionist", consistency: "strong" }), ip: context.ip });
};

export const config = { path: "/api/staff" };

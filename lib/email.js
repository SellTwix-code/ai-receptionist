// Emails a request to the business, using Resend (resend.com).
import { weekday } from "./time.js";

// Addresses are private, so they live in Netlify's settings: tonys-table uses EMAIL_TONYS_TABLE.
export const emailSetting = (id) => `EMAIL_${id.toUpperCase().replaceAll("-", "_")}`;

const clock = (time) => {
  const [h, m] = time.split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`;
};
const longDate = (date) => {
  const day = weekday(date);
  const rest = new Date(`${date}T12:00:00Z`).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
  return `${day[0].toUpperCase()}${day.slice(1)}, ${rest}`;
};

export function writeEmail(r) {
  const isTable = r.type === "reservation";
  const lines = [
    isTable ? "New reservation request. It is NOT confirmed: please contact the guest." : "A website visitor has a question. Please contact them with an answer.",
    ...(r.allergy ? ["", "ALLERGY MENTIONED: check with the kitchen before you reply."] : []),
    "",
    `Name: ${r.name}`,
    `Phone: ${r.phone}`,
    ...(isTable ? [`Date: ${longDate(r.date)}`, `Time: ${clock(r.time)}`, `Party size: ${r.partySize}`] : [`Question: ${r.question}`]),
    ...(r.notes ? [`Notes: ${r.notes}`] : []),
    "",
    `Sent by the website chat for ${r.businessName}. The visitor typed these details, so be careful with any links.`,
  ];
  const subject = isTable
    ? `Reservation request: ${longDate(r.date)}, ${clock(r.time)}, party of ${r.partySize}`
    : "Question from a website visitor";
  return { subject: r.allergy ? `[Allergy] ${subject}` : subject, text: lines.join("\n") };
}

// Returns true once Resend accepts the email. Tries twice; the key stops a retry from sending a second copy.
export async function emailRequest(request, business, sendEmail = fetch) {
  const to = process.env[emailSetting(request.business)];
  const key = process.env.RESEND_API_KEY;
  if (!to || !key) {
    console.error(`Setup needed: add ${to ? "RESEND_API_KEY" : emailSetting(request.business)} in Netlify, then deploy again.`);
    return false;
  }
  const from = process.env.EMAIL_FROM || "onboarding@resend.dev";
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const response = await sendEmail("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", "Idempotency-Key": request.id },
        body: JSON.stringify({ from, to: [to], ...writeEmail(request) }),
        signal: AbortSignal.timeout(5_000),
      });
      if (response.ok) return true;
      const reason = (await response.json().catch(() => ({}))).name ?? "";
      console.error(`Email for ${request.business} failed: ${response.status} ${reason}`);
      if (response.status < 500 && response.status !== 429) return false; // Trying again won't help.
    } catch (e) {
      console.error(`Email for ${request.business} failed: ${e.name}`);
    }
    if (attempt === 1) await new Promise((r) => setTimeout(r, 1_000));
  }
  return false;
}

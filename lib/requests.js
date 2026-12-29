// The two things the AI can hand to staff, and the checks each must pass.
import { addDays, describeHours, hoursOn, isBookable, isRealDate, isTime, localNow, weekday } from "./time.js";
import { mentionsAllergy } from "./safety.js";

const text = (description) => ({ type: "string", description });
const schema = (properties) => ({
  type: "object", properties, required: Object.keys(properties), additionalProperties: false,
});

export const TOOLS = [
  {
    name: "send_reservation_request",
    description:
      "Send a reservation request to staff, who contact the guest to confirm it. Use only once the guest has given every detail themselves. This does not book a table.",
    strict: true,
    input_schema: schema({
      name: text("Guest's name"),
      phone: text("Guest's phone number"),
      date: text("YYYY-MM-DD"),
      time: text("24-hour HH:MM"),
      party_size: { type: "integer", description: "Number of people" },
      notes: text("Allergies or special requests the guest mentioned, or an empty string"),
    }),
  },
  {
    name: "send_question_to_staff",
    description:
      "Pass a question to staff, who contact the guest with an answer. Use for every allergy or dietary-safety question, and when the guest wants staff to follow up. Needs the guest's name and phone number.",
    strict: true,
    input_schema: schema({
      name: text("Guest's name"),
      phone: text("Guest's phone number"),
      question: text("The guest's question, including any allergy they named"),
    }),
  },
];

const clean = (value, max) => (typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max) : "");

function contact(input) {
  const name = clean(input.name, 80);
  const phone = clean(input.phone, 30);
  const digits = phone.replace(/\D/g, "").length;
  if (!name) return { error: "The guest's name is missing. Ask for it." };
  if (digits < 7 || digits > 15) return { error: "That phone number doesn't look right. Ask the guest to check it." };
  return { name, phone };
}

// Returns { request } when everything is fine, or { error } for the AI to act on.
export function checkRequest(tool, input, business, now) {
  const who = contact(input ?? {});
  if (who.error) return who;

  if (tool === "send_question_to_staff") {
    const question = clean(input.question, 600);
    if (!question) return { error: "The question is missing. Ask what the guest would like to know." };
    return { request: { type: "question", ...who, question, allergy: mentionsAllergy(question) } };
  }
  if (tool !== "send_reservation_request") return { error: "Unknown tool." };

  const { date, time, party_size: partySize } = input;
  const { maxPartySize, maxDaysAhead } = business.reservations;
  const today = localNow(business.timezone, now);
  if (!isRealDate(date)) return { error: "That isn't a real date. Ask the guest for the date again." };
  if (!isTime(time)) return { error: "That isn't a valid time. Ask the guest for the time again." };
  if (date < today.date || (date === today.date && time <= today.time)) return { error: "That time has already passed. Ask for a later one." };
  if (date > addDays(today.date, maxDaysAhead)) return { error: `Requests can be made up to ${maxDaysAhead} days ahead.` };
  if (!Number.isInteger(partySize) || partySize < 1) return { error: "Ask how many people are coming." };
  if (partySize > maxPartySize) return { error: `Groups over ${maxPartySize} need to call ${business.phone}.` };
  if (!isBookable(business, date, time)) {
    return {
      error: `A table can't be requested for then. Hours on ${weekday(date)} ${date}: ${describeHours(hoursOn(business, date))}. The last request is ${business.reservations.lastBookingMinutesBeforeClose} minutes before closing. Offer the guest another time.`,
    };
  }
  const notes = clean(input.notes, 300);
  return { request: { type: "reservation", ...who, date, time, partySize, notes, allergy: mentionsAllergy(notes) } };
}

// Finds mistakes in the business files before they reach the live site.
import { isDomain } from "./domains.js";
import { DAYS, isRealDate, isTime } from "./time.js";

export const isId = (id) => /^[a-z0-9]+(-[a-z0-9]+)*$/.test(id) && id.length <= 40;

// How strongly white writing stands out on a colour. 4.5 or more is easy to read.
function contrastWithWhite(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 1.05 / (0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05);
}

export function findProblems(b) {
  const problems = [];
  const need = (ok, message) => ok || problems.push(message);
  const isText = (v) => typeof v === "string" && v.trim() !== "";
  const isWhole = (v, min = 1) => Number.isInteger(v) && v >= min;

  for (const field of ["name", "type", "tagline", "phone", "address", "directions", "timezone", "model"]) {
    need(isText(b[field]), `"${field}" is missing or empty.`);
  }
  need(
    Array.isArray(b.approvedDomains) && b.approvedDomains.every(isDomain),
    `"approvedDomains" should look like ["example.com"], without https:// or slashes, or [].`,
  );
  if (!/^#[0-9a-f]{6}$/i.test(b.color)) problems.push(`"color" should look like "#1f5c3f".`);
  else need(contrastWithWhite(b.color) >= 4.5, `"color" is too light for white writing. Choose a darker one.`);
  try {
    new Intl.DateTimeFormat("en", { timeZone: b.timezone });
  } catch {
    problems.push(`"timezone" isn't recognised. Use one like "America/New_York".`);
  }
  for (const day of DAYS) {
    const ranges = b.hours?.[day];
    need(
      Array.isArray(ranges) && ranges.every((r) => Array.isArray(r) && r.length === 2 && r.every(isTime)),
      `"hours" for ${day} should look like [["17:00", "22:00"]], or [] if closed.`,
    );
  }
  need(Array.isArray(b.closedDates) && b.closedDates.every(isRealDate), `"closedDates" should look like ["2027-12-25"], or [].`);
  need(Array.isArray(b.otherFacts) && b.otherFacts.every(isText), `"otherFacts" should be a list of sentences, or [].`);
  need(
    Array.isArray(b.menu) && b.menu.every((s) => isText(s?.section) && Array.isArray(s.items) &&
      s.items.every((i) => isText(i?.name) && isText(i.price) && isText(i.description))),
    `Every "menu" section needs a section name and items, and every item needs a name, price and description.`,
  );
  const r = b.reservations ?? {};
  need(isWhole(r.maxPartySize), `"maxPartySize" should be a whole number.`);
  need(isWhole(r.maxDaysAhead), `"maxDaysAhead" should be a whole number.`);
  need(isWhole(r.lastBookingMinutesBeforeClose, 0), `"lastBookingMinutesBeforeClose" should be a whole number.`);
  for (const name of ["maxMessageCharacters", "messagesPerVisitorPerDay", "messagesPerDayThisBusiness", "requestsPerVisitorPerDay"]) {
    need(isWhole(b.limits?.[name]), `"${name}" should be a whole number.`);
  }
  return problems;
}

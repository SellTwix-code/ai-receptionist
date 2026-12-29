// Finds mistakes in business.js before they reach the live site.
import { DAYS, isRealDate, isTime } from "./time.js";

export function findProblems(b) {
  const problems = [];
  const need = (ok, message) => ok || problems.push(message);
  const isText = (v) => typeof v === "string" && v.trim() !== "";
  const isWhole = (v, min = 1) => Number.isInteger(v) && v >= min;

  for (const field of ["name", "type", "tagline", "phone", "address", "directions", "timezone", "model"]) {
    need(isText(b[field]), `"${field}" is missing or empty.`);
  }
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
  for (const name of ["maxMessageCharacters", "messagesPerVisitorPerDay", "messagesPerDayWholeSite"]) {
    need(isWhole(b.limits?.[name]), `"${name}" should be a whole number.`);
  }
  return problems;
}

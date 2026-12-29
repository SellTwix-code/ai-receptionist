// Dates and opening hours, always in the business's own time zone.

export const DAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];

export function localNow(timezone, now = new Date()) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: timezone,
      year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", hourCycle: "h23",
    }).formatToParts(now).map((p) => [p.type, p.value]),
  );
  return { date: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}` };
}

export function isRealDate(date) {
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const d = new Date(`${date}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === date;
}

export const isTime = (time) => typeof time === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(time);
export const addDays = (date, n) => new Date(Date.parse(`${date}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
export const weekday = (date) => DAYS[new Date(`${date}T00:00:00Z`).getUTCDay()];
export const toMinutes = (time) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));

export function hoursOn(business, date) {
  return business.closedDates.includes(date) ? [] : business.hours[weekday(date)];
}

export function describeHours(ranges) {
  return ranges.length ? ranges.map(([open, close]) => `${open}-${close}`).join(" and ") : "closed";
}

// Can a table be requested at this time? A closing time at or before opening means "after midnight".
export function isBookable(business, date, time) {
  const t = toMinutes(time);
  return hoursOn(business, date).some(([open, close]) => {
    const start = toMinutes(open);
    const end = toMinutes(close) <= start ? toMinutes(close) + 1440 : toMinutes(close);
    return t >= start && t <= end - business.reservations.lastBookingMinutesBeforeClose;
  });
}

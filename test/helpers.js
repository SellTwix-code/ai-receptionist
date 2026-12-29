// Stand-ins used by the tests and practice mode: a made-up business, storage in memory, and scripted AI replies.
export const testBusiness = {
  name: "Test Cafe", type: "cafe", tagline: "Hi", phone: "(212) 555-0100", address: "1 Test St", directions: "By the sea",
  timezone: "America/New_York", approvedDomains: ["cafe.example"], color: "#1f5c3f",
  hours: {
    monday: [], tuesday: [["17:00", "22:00"]], wednesday: [["11:30", "14:30"], ["17:00", "22:00"]], thursday: [["17:00", "22:00"]],
    friday: [["17:00", "01:00"]], saturday: [["12:00", "23:00"]], sunday: [["12:00", "21:00"]],
  },
  closedDates: ["2027-01-07"],
  menu: [{ section: "Food", items: [{ name: "Soup", price: "$5", description: "Tomato" }] }],
  otherFacts: [],
  reservations: { maxPartySize: 8, maxDaysAhead: 30, lastBookingMinutesBeforeClose: 60 },
  limits: { maxMessageCharacters: 100, messagesPerVisitorPerDay: 3, messagesPerDayThisBusiness: 5, requestsPerVisitorPerDay: 2 },
  model: "claude-opus-5-6",
};

export function memoryStore() {
  const items = new Map();
  let version = 0;
  return {
    items,
    async get(key) { return items.has(key) ? JSON.parse(items.get(key).value) : null; },
    async getWithMetadata(key) { return items.has(key) ? { data: JSON.parse(items.get(key).value), etag: items.get(key).etag, metadata: {} } : null; },
    async setJSON(key, value, { onlyIfNew, onlyIfMatch } = {}) {
      if (onlyIfNew && items.has(key)) return { modified: false };
      if (onlyIfMatch && items.get(key)?.etag !== onlyIfMatch) return { modified: false };
      items.set(key, { value: JSON.stringify(value), etag: String(++version) });
      return { modified: true };
    },
    async delete(key) { items.delete(key); },
    async list({ prefix }) { return { blobs: [...items.keys()].filter((k) => k.startsWith(prefix)).map((key) => ({ key })), directories: [] }; },
  };
}

export const says = (text) => ({ stop_reason: "end_turn", content: [{ type: "text", text }] });
export const uses = (name, input) => ({ stop_reason: "tool_use", content: [{ type: "tool_use", id: `t${Math.random()}`, name, input }] });

export function scriptedClaude(...script) {
  const calls = [];
  return {
    calls,
    beta: { messages: { async create(params) {
      calls.push(structuredClone(params));
      const next = script.shift();
      if (next instanceof Error) throw next;
      if (!next) throw new Error("The script ran out of replies");
      return next;
    } } },
  };
}

export const testSettings = { messagesPerDayAllBusinesses: 7, timezone: "America/New_York" };

// Stands in for the email service and records what would be sent.
export function fakeEmail(...statuses) {
  const sent = [];
  const send = async (url, { headers, body }) => {
    sent.push({ url, headers, ...JSON.parse(body) });
    const status = statuses.shift() ?? 200;
    return Response.json(status === 200 ? { id: "e1" } : { name: "some_error" }, { status });
  };
  return Object.assign(send, { sent });
}

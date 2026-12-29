import { beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { handleChat } from "../lib/chat.js";
import { handleStaff } from "../lib/staff.js";
import { countOne } from "../lib/limits.js";
import { checkRequest } from "../lib/requests.js";
import { claimsBooked, claimsFoodIsSafe, mentionsAllergy } from "../lib/safety.js";
import { findProblems } from "../lib/check-business.js";
import { visitorId } from "../lib/security.js";
import { buildToday } from "../lib/prompt.js";
import { memoryStore, says, scriptedClaude, testBusiness as business, uses } from "./helpers.js";

process.env.ANTHROPIC_API_KEY = "test-key";
process.env.STAFF_PASSWORD = "correct horse battery";
const now = new Date("2027-01-05T20:00:00Z"); // Tuesday, 3 pm in New York
const site = "https://example.com";
const booking = { name: "Ana", phone: "212 555 0111", date: "2027-01-06", time: "18:00", party_size: 4, notes: "" };
const check = (changes, tool = "send_reservation_request") => checkRequest(tool, { ...booking, ...changes }, business, now);

let store;
beforeEach(() => { store = memoryStore(); });

const post = (path, body, headers = {}) =>
  new Request(site + path, { method: "POST", headers: { origin: site, ...headers }, body: JSON.stringify(body) });
async function chat(claude, message, { state, ip = "1.1.1.1", biz = business } = {}) {
  const res = await handleChat(post("/api/chat", { message, state }), { business: biz, store, claude, ip, now });
  return { status: res.status, ...(await res.json()) };
}
const savedRequests = async () => Promise.all([...store.items.keys()].filter((k) => k.startsWith("requests/")).map((k) => store.get(k)));

test("answers a question and remembers the chat", async () => {
  const claude = scriptedClaude(says("We open at 5 pm."), says("Until 10 pm."));
  const first = await chat(claude, "When do you open?");
  assert.equal(first.reply, "We open at 5 pm.");
  await chat(claude, "And close?", { state: first.state });
  assert.deepEqual(claude.calls[1].messages.map((m) => m.content), ["When do you open?", "We open at 5 pm.", "And close?"]);
});

test("ignores a chat history that was edited", async () => {
  const claude = scriptedClaude(says("Hi"), says("Hi"));
  const { state } = await chat(claude, "Hello");
  const [body, seal] = state.split(".");
  const forged = Buffer.from(Buffer.from(body, "base64url").toString().replace("Hello", "Howdy")).toString("base64url");
  await chat(claude, "Again", { state: `${forged}.${seal}` });
  assert.equal(claude.calls[1].messages.length, 1);
});

test("saves a reservation request as new, not confirmed", async () => {
  const result = await chat(scriptedClaude(uses("send_reservation_request", booking), says("Sent! It isn't confirmed yet.")), "Table please");
  const [saved] = await savedRequests();
  assert.equal(saved.status, "new");
  assert.equal(saved.partySize, 4);
  assert.equal(result.sent[0].type, "reservation");
});

test("doesn't save the same request twice in one chat", async () => {
  const first = await chat(scriptedClaude(uses("send_reservation_request", booking), says("Sent.")), "Table please");
  const second = await chat(scriptedClaude(uses("send_reservation_request", booking), says("Already sent.")), "Thanks", { state: first.state });
  assert.equal((await savedRequests()).length, 1);
  assert.deepEqual(second.sent, []);
});

test("tells the guest a request went through even if the AI then fails", async () => {
  const result = await chat(scriptedClaude(uses("send_reservation_request", booking), new Error("offline")), "Table please");
  assert.match(result.reply, /passed that to our staff/);
  assert.equal(result.sent.length, 1);
});

test("says so when saving fails", async () => {
  const setJSON = store.setJSON;
  store.setJSON = (key, ...rest) => { if (key.startsWith("requests/")) throw new Error("disk"); return setJSON(key, ...rest); };
  const claude = scriptedClaude(uses("send_reservation_request", booking), says("Please call us."));
  const result = await chat(claude, "Table please");
  assert.deepEqual(result.sent, []);
  assert.equal(claude.calls[1].messages.at(-1).content[0].is_error, true);
});

test("gives the phone number if the AI is unavailable or stops early", async () => {
  assert.match((await chat(scriptedClaude(new Error("offline")), "Hi")).reply, /555-0100/);
  const cut = { stop_reason: "max_tokens", content: uses("send_reservation_request", booking).content };
  assert.match((await chat(scriptedClaude(cut), "Hi")).reply, /555-0100/);
  assert.equal((await savedRequests()).length, 0);
});

test("checks reservation details", () => {
  assert.ok(check({}).request);
  assert.ok(check({ date: "2027-01-05" }).request, "later today");
  assert.ok(check({ time: "12:00" }).request, "lunch sitting");
  assert.ok(check({ date: "2027-01-08", time: "23:30" }).request, "closes after midnight");
  for (const [bad, why] of [
    [{ name: " " }, /name/], [{ phone: "123" }, /phone/], [{ date: "2027-02-30" }, /real date/], [{ time: "7pm" }, /valid time/],
    [{ date: "2027-01-04" }, /passed/], [{ date: "2027-01-05", time: "14:00" }, /passed/], [{ date: "2027-03-05" }, /30 days/],
    [{ party_size: 0 }, /how many/i], [{ party_size: 9 }, /call/], [{ time: "15:30" }, /11:30-14:30 and 17:00-22:00/],
    [{ time: "21:30" }, /60 minutes/], [{ date: "2027-01-11" }, /closed/], [{ date: "2027-01-07" }, /closed/],
  ]) assert.match(check(bad).error ?? "accepted", why, JSON.stringify(bad));
});

test("flags allergies for staff", () => {
  assert.equal(check({ notes: "peanut allergy" }).request.allergy, true);
  assert.equal(check({ question: "Is the soup gluten-free?" }, "send_question_to_staff").request.allergy, true);
});

test("replaces unsafe allergy promises and adds the notice", async () => {
  const result = await chat(scriptedClaude(says("The soup is safe for you!")), "I have a nut allergy. Can I have the soup?");
  assert.match(result.reply, /can't tell you whether any dish is safe/);
  assert.match(result.notice, /Allergy note/);
});

test("still watches for unsafe promises later in the chat", async () => {
  const first = await chat(scriptedClaude(says("Staff can help.")), "I'm allergic to nuts");
  const second = await chat(scriptedClaude(says("Yes, it doesn't contain any.")), "What about the soup?", { state: first.state });
  assert.match(second.reply, /can't tell you/);
});

test("recognises unsafe claims without blocking careful answers", () => {
  for (const bad of ["The soup is nut-free.", "It’s totally safe.", "I can't promise, but the soup doesn't contain nuts.", "There are no peanuts in it.", "You can eat the soup.",
    "You'll be okay with the soup.", "None of our desserts contain nuts.", "The soup isn't made with nuts.", "There aren't any nuts in it.", "The soup works for a nut allergy."]) {
    assert.ok(claimsFoodIsSafe(bad), bad);
  }
  for (const good of ["I can't say whether a dish is safe for you.", "Staff will check with the kitchen.", "I'm unable to promise any dish is nut-free.", "What's your name and phone number?",
    "Staff can tell you which dishes are safe.", "I don't have allergen details.", "Don't worry, I'll pass on your nut allergy."]) {
    assert.ok(!claimsFoodIsSafe(good), good);
  }
  assert.ok(mentionsAllergy("I'm coeliac") && mentionsAllergy("no nuts please") && mentionsAllergy("milk alergy") && mentionsAllergy("I can't eat eggs") && !mentionsAllergy("donuts"));
});

test("never tells a guest that they're booked", async () => {
  assert.ok(claimsBooked("You're all booked!") && claimsBooked("I've reserved a table.") && claimsBooked("Your reservation has been confirmed.") && !claimsBooked("It isn't confirmed until staff call. You're not booked yet."));
  const result = await chat(scriptedClaude(uses("send_reservation_request", booking), says("Your table is confirmed!")), "Table please");
  assert.match(result.reply, /isn't confirmed until/);
});

test("limits message length before using the AI", async () => {
  const claude = scriptedClaude();
  assert.equal((await chat(claude, "x".repeat(101))).status, 400);
  assert.equal(claude.calls.length, 0);
});

test("limits messages per visitor and for the whole site", async () => {
  const claude = scriptedClaude(...Array(9).fill(says("Hi")));
  for (let i = 0; i < 3; i++) assert.equal((await chat(claude, "Hi")).status, 200);
  assert.equal((await chat(claude, "Hi")).status, 429);
  for (let i = 0; i < 2; i++) assert.equal((await chat(claude, "Hi", { ip: "2.2.2.2" })).status, 200);
  assert.equal((await chat(claude, "Hi", { ip: "3.3.3.3" })).status, 429);
  assert.equal(claude.calls.length, 5);
});

test("counts correctly when messages arrive at the same moment", async () => {
  const results = await Promise.all(Array.from({ length: 8 }, () => countOne(store, "k", 5)));
  assert.equal(results.filter(Boolean).length, 5);
});

test("counts one home internet connection as one visitor", () => {
  assert.equal(visitorId("2001:db8:1:2::1"), visitorId("2001:0db8:0001:0002:aaaa:bbbb:cccc:dddd"));
  assert.notEqual(visitorId("2001:db8:1:2::1"), visitorId("2001:db8:1:3::1"));
});

test("refuses messages sent from other websites", async () => {
  const req = post("/api/chat", { message: "Hi" }, { origin: "https://evil.example" });
  assert.equal((await handleChat(req, { business, store, claude: scriptedClaude(), now })).status, 403);
});

test("tells the AI the local date", () => {
  assert.match(buildToday(business, [], new Date("2027-01-06T03:00:00Z")), /It is now tuesday 2027-01-05, 22:00/);
});

const staff = (body, cookie) => handleStaff(
  body ? post("/api/staff", body, { cookie: cookie ?? "" }) : new Request(`${site}/api/staff`, { headers: { cookie: cookie ?? "" } }),
  { business, store, ip: "1.1.1.1", now },
);
const logIn = async () => (await staff({ action: "login", password: process.env.STAFF_PASSWORD })).headers.get("set-cookie").split(";")[0];

test("keeps the staff page private", async () => {
  assert.equal((await staff()).status, 401);
  assert.equal((await staff(null, "staff=made.up")).status, 401);
  assert.equal((await staff({ action: "delete", id: "x" })).status, 401);
  for (let i = 0; i < 10; i++) assert.equal((await staff({ action: "login", password: "wrong" })).status, 401);
  assert.equal((await staff({ action: "login", password: process.env.STAFF_PASSWORD })).status, 429);
});

test("lets staff confirm and delete a request", async () => {
  await chat(scriptedClaude(uses("send_reservation_request", booking), says("Sent.")), "Table please");
  const cookie = await logIn();
  const list = async () => (await (await staff(null, cookie)).json()).requests;
  const [{ id }] = await list();
  assert.equal((await staff({ action: "status", id, status: "answered" }, cookie)).status, 400);
  assert.equal((await staff({ action: "status", id, status: "confirmed" }, cookie)).status, 200);
  assert.equal((await list())[0].status, "confirmed");
  await staff({ action: "delete", id }, cookie);
  assert.deepEqual(await list(), []);
});

test("explains mistakes in the business file", () => {
  assert.deepEqual(findProblems(business), []);
  assert.match(findProblems({ ...business, hours: { ...business.hours, friday: ["5pm"] } })[0], /friday/);
  assert.match(findProblems({ ...business, timezone: "Nowhere" })[0], /timezone/);
});

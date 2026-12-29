// The public page: fills in the business details and runs the chat window.
const $ = (id) => document.getElementById(id);
const el = (tag, text, className) => {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
};
const clock = (time) => {
  const [h, m] = time.split(":").map(Number);
  return `${h % 12 || 12}${m ? `:${String(m).padStart(2, "0")}` : ""} ${h < 12 ? "am" : "pm"}`;
};
const longDate = (date) =>
  new Date(`${date}T12:00:00Z`).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" });

// ---- Business details ----
let maxLength = 500;
let phone = "";
const loaded = fetch("business.json").then((r) => r.json()).then((b) => {
  document.title = b.name;
  for (const id of ["name", "tagline", "address", "directions"]) $(id).textContent = b[id];
  $("call").href = `tel:${b.phone.replace(/[^\d+]/g, "")}`;
  $("call").textContent = `Call ${b.phone}`;
  $("chat-title").textContent = b.name;
  maxLength = b.maxMessageCharacters;
  phone = b.phone;

  const days = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];
  $("hours").replaceChildren(...days.map((day) => {
    const row = el("tr");
    const head = el("th", day[0].toUpperCase() + day.slice(1));
    head.scope = "row";
    row.append(head, el("td", b.hours[day].map(([o, c]) => `${clock(o)} – ${clock(c)}`).join(", ") || "Closed"));
    return row;
  }));
  $("menu").replaceChildren(...b.menu.flatMap(({ section, items }) => {
    const list = el("ul");
    list.append(...items.map((item) => {
      const li = el("li");
      li.append(el("span", item.name, "strong"), el("span", item.price), el("p", item.description));
      return li;
    }));
    return [el("h3", section), list];
  }));
}).catch((e) => console.error("Couldn't load business details", e));

// ---- Remember the chat if the phone reloads the page ----
let saved = { state: null, log: [] };
try { saved = JSON.parse(sessionStorage.getItem("chat")) ?? saved; } catch { /* start fresh */ }
const remember = () => { try { sessionStorage.setItem("chat", JSON.stringify(saved)); } catch { /* private mode */ } };

// ---- Showing messages ----
function show(kind, text) {
  const node = el("div", text, kind === "card" || kind === "allergy" ? `card ${kind}` : `bubble ${kind}`);
  $("log").append(node);
  $("log").scrollTop = $("log").scrollHeight;
  return node;
}
function add(kind, text) {
  saved.log.push([kind, text]);
  remember();
  show(kind, text);
}
const describeSent = (s) => s.type === "reservation"
  ? `Request sent, not confirmed yet\n${longDate(s.date)}, ${clock(s.time)}, party of ${s.partySize}\nOur staff will contact you to confirm.`
  : "Question sent\nOur staff will contact you with an answer.";

function openChat() {
  $("chat").showModal();
  if (!saved.log.length) add("them", "Hi! I can help with our hours, location and menu, or send a table request to our staff.");
  $("log").scrollTop = $("log").scrollHeight;
  // Don't pop up the phone keyboard until the visitor taps the box.
  (matchMedia("(pointer: fine)").matches ? $("message") : $("log")).focus();
}

// ---- Sending messages ----
let busy = false;
async function send(text) {
  text = text.trim();
  if (busy || !text || text.length > maxLength) return;
  busy = true;
  $("send").disabled = true;
  $("suggestions").hidden = true;
  $("message").value = "";
  updateCounter();
  add("me", text);
  const waiting = show("waiting", "Typing…");
  try {
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: text, state: saved.state }),
    });
    const data = await response.json();
    waiting.remove();
    if (!response.ok) add("problem", data.error);
    else {
      saved.state = data.state;
      add("them", data.reply);
      data.sent.forEach((s) => add("card", describeSent(s)));
      if (data.notice) add("allergy", data.notice);
    }
  } catch {
    waiting.remove();
    await loaded;
    add("problem", `We couldn't get a reply. If you were sending a request, please call to check that it arrived${phone ? `: ${phone}` : ""}.`);
  } finally {
    busy = false;
    updateCounter();
  }
}

function updateCounter() {
  const length = $("message").value.trim().length;
  const over = length > maxLength;
  $("counter").hidden = length < maxLength * 0.8;
  $("counter").textContent = `${length} of ${maxLength} characters`;
  $("counter").classList.toggle("over", over);
  $("send").disabled = busy || over;
}

saved.log.forEach(([kind, text]) => show(kind, text));
$("suggestions").hidden = saved.log.some(([kind]) => kind === "me");
document.querySelectorAll("[data-open-chat]").forEach((b) => b.addEventListener("click", openChat));
$("chat-close").addEventListener("click", () => $("chat").close());
$("suggestions").addEventListener("click", (e) => e.target.matches("button") && send(e.target.textContent));
$("chat-form").addEventListener("submit", (e) => { e.preventDefault(); send($("message").value); });
$("message").addEventListener("input", updateCounter);
$("message").addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); send($("message").value); }
});

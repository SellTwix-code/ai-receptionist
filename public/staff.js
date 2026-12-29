// The staff page. Everything is added as plain text, so a guest's message can't run code here.
const $ = (id) => document.getElementById(id);
const el = (tag, text, className) => {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
};
const clock = (time) => {
  const [h, m] = time.split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`;
};
const longDate = (date) =>
  new Date(`${date}T12:00:00Z`).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

async function api(body) {
  const response = await fetch("/api/staff", body && {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  const data = await response.json();
  if (!response.ok) throw Object.assign(new Error(data.error), { status: response.status });
  return data;
}

function showLogin(on) {
  $("login").hidden = !on;
  $("tools").hidden = on;
  if (on) $("requests").replaceChildren();
}

async function attempt(work) {
  $("error").textContent = "";
  try {
    await work();
  } catch (e) {
    if (e.status === 401) showLogin(true);
    $("error").textContent = e.status ? e.message : "Couldn't connect. Check your internet and try again.";
  }
}

async function load() {
  const { requests } = await api();
  showLogin(false);
  $("requests").replaceChildren(...(requests.length ? requests.map(card) : [el("p", "No requests yet. New ones appear here when you tap Refresh.")]));
}

function card(r) {
  const node = el("article", "", `request${r.status === "new" ? "" : " done"}`);
  const isTable = r.type === "reservation";
  node.append(el("h2", isTable ? `Table for ${r.partySize}: ${longDate(r.date)}, ${clock(r.time)}` : "Question"));
  if (r.businessName) node.append(el("p", r.businessName, "strong"));
  if (r.emailed === false) node.append(el("p", "Email not sent: tell the business yourself", "tag"));
  if (r.allergy) node.append(el("p", "Allergy: check with the kitchen", "tag"));
  if (r.question || r.notes) node.append(el("p", r.question || r.notes));
  const contact = el("p", `${r.name}, `);
  const link = el("a", r.phone);
  link.href = `tel:${r.phone.replace(/[^\d+]/g, "")}`;
  contact.append(link);
  node.append(contact, el("p", `Status: ${r.status}. Received ${new Date(r.createdAt).toLocaleString()}.`, "muted"));

  const row = el("div", "", "row");
  const button = (label, className, action) => {
    const b = el("button", label, `button ${className}`);
    b.type = "button";
    b.addEventListener("click", () => attempt(async () => { await api({ id: r.id, ...action }); await load(); }));
    row.append(b);
  };
  if (r.status !== "new") button("Mark as new", "quiet", { action: "status", status: "new" });
  else if (isTable) {
    button("Confirm", "", { action: "status", status: "confirmed" });
    button("Decline", "quiet", { action: "status", status: "declined" });
  } else button("Mark as answered", "", { action: "status", status: "answered" });

  const remove = el("button", "Delete", "button quiet");
  remove.type = "button";
  remove.addEventListener("click", () => {
    if (confirm(`Delete this request from ${r.name}? This can't be undone.`)) {
      attempt(async () => { await api({ id: r.id, action: "delete" }); await load(); });
    }
  });
  row.append(remove);
  node.append(row);
  return node;
}

$("login").addEventListener("submit", (e) => {
  e.preventDefault();
  attempt(async () => {
    await api({ action: "login", password: $("password").value });
    $("password").value = "";
    await load();
  });
});
$("refresh").addEventListener("click", () => attempt(load));
$("logout").addEventListener("click", () => attempt(async () => { await api({ action: "logout" }); showLogin(true); }));

load().catch((e) => {
  showLogin(true);
  if (e.status !== 401) $("error").textContent = e.status ? e.message : "Couldn't connect. Check your internet and try again.";
});

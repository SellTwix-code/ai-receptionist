// Fills in the demo page with Tony's Table's details.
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

fetch("/b/tonys-table.json").then((r) => r.json()).then((b) => {
  document.title = b.name;
  for (const id of ["name", "tagline", "address", "directions"]) $(id).textContent = b[id];
  $("call").href = `tel:${b.phone.replace(/[^\d+]/g, "")}`;
  $("call").textContent = `Call ${b.phone}`;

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

// The sample page: loads one business's bubble and shows the snippet to give them.
const $ = (id) => document.getElementById(id);
const id = new URLSearchParams(location.search).get("business") ?? "tonys-table";
$("business").value = id;

const response = /^[a-z0-9-]+$/.test(id) ? await fetch(`/b/${id}.json`) : null;
if (!response?.ok) {
  $("status").textContent = `There's no business with the ID "${id}".`;
} else {
  const info = await response.json();
  $("status").textContent = `Showing the chat for ${info.name}.`;
  $("snippet").textContent = `<script src="${location.origin}/widget.js" data-business="${id}" async></script>`;
  const lines = info.approvedOrigins.length ? info.approvedOrigins : ["None yet. Add them to approvedDomains in the business file."];
  $("domains").append(...lines.map((text) => Object.assign(document.createElement("li"), { textContent: text })));
  $("result").hidden = false;

  const script = document.createElement("script");
  script.src = "/widget.js";
  script.dataset.business = id;
  document.body.append(script);
}

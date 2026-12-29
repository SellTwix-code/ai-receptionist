// The chat bubble. A website adds it with one line:
// <script src="https://YOUR-SITE.netlify.app/widget.js" data-business="tonys-table" async></script>
(() => {
  const script = document.currentScript;
  const id = script?.dataset.business;
  const warn = (message) => console.warn(`Chat bubble: ${message}`);
  if (!id || !/^[a-z0-9-]+$/.test(id)) return warn('the snippet needs data-business="your-id".');
  if (window.__receptionist) return warn("it's already on this page.");
  window.__receptionist = true;
  const service = new URL(script.src).origin;

  const css = `
    :host { all: initial; }
    button { position: fixed; z-index: 2147483000; right: 16px; bottom: calc(16px + env(safe-area-inset-bottom)); min-height: 52px; padding: 0 24px;
      border: 2px solid #fff; border-radius: 26px; background: var(--color); color: #fff; font: 600 16px/1.2 system-ui, sans-serif; cursor: pointer; box-shadow: 0 4px 16px #0004; }
    button:focus-visible { outline: 3px solid var(--color); outline-offset: 2px; }
    iframe { position: fixed; z-index: 2147483001; right: 0; top: 0; width: 100%; height: 100%; border: 0; background: #fff; color-scheme: light; }
    [hidden] { display: none; }
    @media (min-width: 640px) {
      iframe { top: auto; right: 16px; bottom: 16px; width: 400px; height: min(640px, calc(100vh - 32px)); border-radius: 12px; box-shadow: 0 8px 40px #0005; }
    }`;

  async function start() {
    const response = await fetch(`${service}/b/${id}.json`);
    if (!response.ok) return warn(`there's no business with the ID "${id}".`);
    const info = await response.json();
    // This only avoids showing a bubble that won't open. The server's own rule does the blocking.
    if (location.origin !== service && !info.approvedOrigins.includes(location.origin)) {
      return warn(`${location.origin} isn't an approved website for "${id}".`);
    }

    const host = document.createElement("div");
    host.style.setProperty("--color", info.color);
    const root = host.attachShadow({ mode: "open" });
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(css);
    root.adoptedStyleSheets = [sheet];
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = "Chat with us";
    root.append(button);
    document.body.append(host);

    const small = matchMedia("(max-width: 639px)");
    let frame;
    let pageOverflow = "";

    // On phones, keep the chat above the on-screen keyboard.
    function fit() {
      const view = window.visualViewport;
      const on = small.matches && view && frame && !frame.hidden;
      frame?.style.setProperty("height", on ? `${view.height}px` : "");
      frame?.style.setProperty("top", on ? `${view.offsetTop}px` : "");
    }
    function open() {
      if (frame && !frame.hidden) return;
      if (!frame) {
        frame = document.createElement("iframe");
        frame.title = `Chat with ${info.name}`;
        frame.src = `${service}/chat/${id}`;
        root.append(frame);
      }
      frame.hidden = false;
      button.hidden = true;
      if (small.matches) {
        pageOverflow = document.documentElement.style.overflow;
        document.documentElement.style.overflow = "hidden";
      }
      fit();
      frame.focus();
    }
    function close() {
      if (!frame || frame.hidden) return;
      frame.hidden = true;
      button.hidden = false;
      document.documentElement.style.overflow = pageOverflow;
      button.focus();
    }
    button.addEventListener("click", open);
    window.visualViewport?.addEventListener("resize", fit);
    window.visualViewport?.addEventListener("scroll", fit);
    window.addEventListener("message", (e) => {
      if (frame && e.source === frame.contentWindow && e.origin === service && e.data === "receptionist:close") close();
    });
    window.addEventListener("keydown", (e) => e.key === "Escape" && close());
    // Any button on the page can open the chat too: <button data-open-chat>
    document.addEventListener("click", (e) => {
      if (e.target instanceof Element && e.target.closest("[data-open-chat]")) { e.preventDefault(); open(); }
    });
  }

  const run = () => start().catch(() => warn("it couldn't load."));
  if (document.body) run();
  else document.addEventListener("DOMContentLoaded", run);
})();

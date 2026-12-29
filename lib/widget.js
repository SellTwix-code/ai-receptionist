// The page inside the chat window. Browsers refuse to show it on websites that aren't approved.
import { approvedOrigins } from "./domains.js";

export function chatPage(id, businesses, origins = approvedOrigins) {
  if (!Object.hasOwn(businesses, id ?? "")) return new Response("This chat isn't set up.", { status: 404 });
  const allowed = ["'self'", ...origins(businesses[id])].join(" ");
  return new Response(html(id), {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Content-Security-Policy": `default-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors ${allowed}`,
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "same-origin",
      "Cache-Control": "no-cache",
    },
  });
}

const html = (id) => `<!doctype html>
<html lang="en" data-business="${id}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex">
  <title>Chat</title>
  <link rel="stylesheet" href="/chat.css">
</head>
<body>
  <div class="chat-head">
    <div>
      <h1 id="chat-title">Chat with us</h1>
      <p>AI assistant. Staff confirm all reservations.</p>
    </div>
    <button type="button" id="chat-close" class="close" aria-label="Close chat">×</button>
  </div>
  <div id="log" class="log" role="log" aria-live="polite" tabindex="0" aria-label="Conversation"></div>
  <div id="suggestions" class="suggestions" hidden>
    <button type="button">Are you open today?</button>
    <button type="button">Where are you?</button>
    <button type="button">I'd like a table</button>
  </div>
  <form id="chat-form">
    <label for="message" class="hidden">Your message</label>
    <textarea id="message" rows="1" placeholder="Type a message" enterkeyhint="send" required></textarea>
    <button type="submit" id="send">Send</button>
    <p id="counter" class="counter" hidden></p>
  </form>
  <script type="module" src="/chat.js"></script>
</body>
</html>`;

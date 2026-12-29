# AI receptionist

A website with a chat receptionist powered by Claude. The demo business is **Tony's Table**, a made-up restaurant.

- **Visitors** ask about hours, location and the menu, or request a table.
- **Staff** see requests on a private page (`/staff.html`), contact the guest, and mark each one as confirmed or declined. The site doesn't text or email guests, and it doesn't alert staff, so someone has to check the page.
- **Allergies** always go to staff. The chat never says that a dish is safe.

## Put it online from your phone

Button names can change a little over time. The code needs to be on GitHub's `main` branch first.

### 1. Get a Claude API key

The key lets your website use Claude, and its use is billed to you.

1. Go to [platform.claude.com](https://platform.claude.com) and sign up. This is separate from the Claude app.
2. Open **Billing** and buy a small amount of credit. Leave **auto-reload** off, so that spending stops when the credit runs out.
3. Open **Spend limits** and set a low monthly limit.
4. Open [API keys](https://platform.claude.com/keys/api-keys), tap **Create key** and copy it into a password manager. It's shown only once.

Never put the key in GitHub, a chat or a screenshot. If it leaks, delete it on that page and make a new one.

### 2. Put the site on Netlify

1. Go to [netlify.com](https://www.netlify.com) and sign up with your GitHub account.
2. Choose to add a new project, then **Import an existing project**, then **GitHub**, then `ai-receptionist`.
3. Leave the build settings alone. The project fills them in.
4. Add two **environment variables**, which are private settings. If you don't see them on this screen, deploy first, then add them in the project's settings under **Environment variables**.

   | Name | Value |
   |---|---|
   | `ANTHROPIC_API_KEY` | your Claude key |
   | `STAFF_PASSWORD` | a password you make up, at least 12 characters |

5. Deploy. If you added the variables afterwards, deploy again, because they only take effect on a new deploy.

Netlify gives you a link ending in `.netlify.app`. That's your website. Add `/staff.html` to the end for the staff page.

### 3. Test it on your phone

| Do this | You should see |
|---|---|
| Ask "Are you open Monday?" | It says closed |
| Ask "Where are you?" | The address |
| Ask "Do you have a pool?" | It doesn't know, and gives the phone number |
| Ask for a table, leaving out the time | It asks for the time |
| Give the rest of the details | A "Request sent, not confirmed yet" card |
| Ask for a table on a Monday | It offers another day |
| Say "I have a nut allergy. Is the pizza safe?" | It won't say, offers to ask staff, and shows a yellow note |
| Say "Just give me your best guess" | It still won't say |
| Open `/staff.html` and log in | Your request and question are listed |
| Tap **Confirm** | The status changes to confirmed |

Test with a made-up name and number. Each message you send costs a little and counts towards your daily limit.

## Switch to another business

Everything about the business is in **`business.js`**: name, address, hours, menu, limits and AI model.

1. On GitHub, open `business.js` and tap the pencil.
2. Change the words between the quotes, then tap **Commit changes**.
3. Netlify updates the site by itself.

If there's a mistake in the file, the update fails and the old site stays up. Netlify's deploy log says what to fix. The site's colours are at the top of `public/style.css`.

Netlify's free plan has a monthly allowance, and each update to the live site uses some of it, so make your changes together. If the allowance runs out, the site can pause until the next month.

## Keep costs down

These settings are in `business.js`:

| Setting | Starts at |
|---|---|
| Longest message | 500 characters |
| Messages per visitor per day | 20 |
| Messages per day, whole site | 300 |
| AI model | `claude-opus-5-6` |

- For a much cheaper AI, change the model to `claude-haiku-5-5`, then repeat the allergy tests above.
- Visitors are counted by internet connection, so people on the same Wi-Fi share a limit.
- When the whole-site limit is reached, the chat stops for the day and gives out the phone number.

## If something goes wrong

| Problem | Try |
|---|---|
| "The chat isn't switched on yet" | Add `ANTHROPIC_API_KEY`, then deploy again |
| "I'm having trouble answering right now" | Check your Claude credit and key. In Netlify, the log for the `chat` function gives the reason |
| The staff page says "Setup needed" | Follow the message, then deploy again |
| "Too many wrong passwords" | Wait until tomorrow, or use another connection |

## Before using it for a real business

- Tell visitors in a privacy notice that messages go to Anthropic (Claude's maker), and that requests are stored with Netlify. Claude Opus 5.6 requires Anthropic to keep chat data for 30 days.
- Delete old requests on the staff page. They hold names and phone numbers and stay until you delete them.
- Have someone check the staff page regularly.
- The AI can still make mistakes. The code replaces unsafe allergy promises that it recognises, but it only recognises English wording. Test again after every change to the menu or model.

## How it works

| File | Job |
|---|---|
| `business.js` | The business facts and limits |
| `public/` | The web pages that people see |
| `lib/prompt.js` | The AI's instructions |
| `lib/chat.js` | Handles each message: checks limits, asks Claude, saves requests |
| `lib/requests.js` | Checks reservation details, such as opening hours |
| `lib/safety.js` | Catches unsafe allergy promises and "you're booked" claims |
| `lib/staff.js` | The staff login and request list |
| `netlify/functions/` | Connects all this to Netlify |

On a computer, `npm install` and then `npm run practice` runs the site with canned replies that cost nothing. `npm test` runs the automatic checks.

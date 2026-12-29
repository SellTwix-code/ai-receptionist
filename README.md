# AI receptionist

A chat receptionist, powered by Claude, that any approved website can add with one line of code. The demo business is **Tony's Table**, a made-up restaurant.

- **Visitors** ask about hours, location and the menu, or request a table.
- **The business** gets each request by email, then contacts the guest to confirm. The site doesn't contact guests itself.
- **You** see every business's requests on a private page (`/staff.html`). Keep its password to yourself, because it shows all the businesses.
- **Allergies** always go to the business's staff. The chat never says that a dish is safe.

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
4. Add these **environment variables**, which are private settings. If you don't see them on this screen, deploy first, then add them in the project's settings under **Environment variables**.

   | Name | Value |
   |---|---|
   | `ANTHROPIC_API_KEY` | your Claude key |
   | `STAFF_PASSWORD` | a password you make up, at least 12 characters |
   | `RESEND_API_KEY` | your email key, from the next section |
   | `EMAIL_TONYS_TABLE` | the address that should get Tony's Table requests. Use your own for testing |

5. Deploy. If you added the variables afterwards, deploy again, because they only take effect on a new deploy.

Netlify gives you a link ending in `.netlify.app`. That's your website. Add `/staff.html` to the end for the staff page.

### 3. Set up email

Emails are sent by [Resend](https://resend.com).

1. Sign up, create an API key, and save it in Netlify as `RESEND_API_KEY`.
2. Save the address for requests as `EMAIL_TONYS_TABLE`. Until you do step 3, use the address you signed up to Resend with, because Resend may refuse to send anywhere else.
3. Before using this for real businesses, add a domain you own in Resend and follow its steps to verify it. Then add `EMAIL_FROM` in Netlify, such as `requests@yourdomain.com`.
4. Deploy again.

If an email can't be sent, the request is still saved and marked on the staff page, and the guest is asked to call.

### 4. Test it on your phone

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
| Check the inbox you chose | An email with the request. Look in spam too |
| Open `/staff.html` and log in | Your request and question are listed |
| Tap **Confirm** | The status changes to confirmed |

Test with a made-up name and number. Each message you send costs a little and counts towards your daily limit.

## Add a business

Each business has one file in the `businesses` folder. The file's name is its **ID**: `marias-cafe.js` has the ID `marias-cafe`.

1. On GitHub, open `businesses/tonys-table.js` and copy everything in it.
2. In the `businesses` folder, choose **Add file**, then **Create new file**. Name it something like `marias-cafe.js`, using small letters, numbers and dashes.
3. Paste, change the details, and list the business's website in `approvedDomains`, like `["mariascafe.com"]`. Tap **Commit changes**.
4. In Netlify, add the address for its requests. The name is `EMAIL_` plus the ID in capitals, with `_` for each dash: `EMAIL_MARIAS_CAFE`. Then deploy again. This repository is public, so don't put email addresses in the files.
5. Open `/sample.html?business=marias-cafe` on your site to try the chat and copy its snippet.

The snippet goes on the business's website, just before `</body>`:

```html
<script src="https://YOUR-SITE.netlify.app/widget.js" data-business="marias-cafe" async></script>
```

Any button or link on their page can open the chat too, if you add `data-open-chat` to it.

**If the bubble doesn't appear,** check that the site's exact domain is approved and that it uses `https`. The browser's console gives the reason. Sites with strict security rules (a "Content Security Policy") need to allow your Netlify address for scripts, connections and frames.

If there's a mistake in a file, the update fails and the old version stays up. Netlify's deploy log says what to fix.

Netlify's free plan has a monthly allowance, and each update to the live site uses some of it, so make your changes together. If the allowance runs out, the site can pause until the next month.

## Keep costs down

| Setting | Starts at | Where |
|---|---|---|
| Longest message | 500 characters | business file |
| Messages per visitor per day | 20 | business file |
| Requests (emails) per visitor per day | 5 | business file |
| Messages per day for one business | 300 | business file |
| Messages per day for all businesses | 600 | `settings.js` |
| AI model | `claude-opus-5-6` | business file |

- For a much cheaper AI, change the model to `claude-haiku-5-5`, then repeat the allergy tests above.
- Visitors are counted by internet connection, so people on the same Wi-Fi share a limit.
- When a daily limit is reached, the chat stops for the day and gives out the phone number.
- Approved domains stop other websites from showing the chat. They can't stop someone technical from sending messages straight to your server, so the daily limits are what protect your bill.

## If something goes wrong

| Problem | Try |
|---|---|
| "The chat isn't switched on yet" | Add `ANTHROPIC_API_KEY`, then deploy again |
| "I'm having trouble answering right now" | Check your Claude credit and key. In Netlify, the log for the `chat` function gives the reason |
| "We couldn't alert our staff" | Check `RESEND_API_KEY` and the `EMAIL_...` name for that business. The log for the `chat` function gives the reason |
| The staff page says "Setup needed" | Follow the message, then deploy again |
| "Too many wrong passwords" | Wait until tomorrow, or use another connection |

## Before using it for a real business

- Tell visitors in a privacy notice that messages go to Anthropic (Claude's maker), that requests are stored with Netlify, and that they're emailed through Resend. Claude Opus 5.6 requires Anthropic to keep chat data for 30 days.
- Delete old requests on the staff page. They hold names and phone numbers and stay until you delete them.
- Check the staff page for requests marked "Email not sent".
- The chat is written for places that take table reservations. Another kind of business, such as a salon, would need changes to its wording and questions.
- The AI can still make mistakes. The code replaces unsafe allergy promises that it recognises, but it only recognises English wording. Test again after every change to the menu or model.

## How it works

| File | Job |
|---|---|
| `businesses/` | One file per business: facts, approved domains and limits |
| `settings.js` | Settings for the whole service |
| `public/widget.js` | The chat bubble that other websites load |
| `public/` | The demo site, sample page, staff page and chat window |
| `lib/widget.js` | Blocks the chat window on websites that aren't approved |
| `lib/email.js` | Writes and sends the emails |
| `lib/prompt.js` | The AI's instructions |
| `lib/chat.js` | Handles each message: checks limits, asks Claude, saves requests |
| `lib/requests.js` | Checks reservation details, such as opening hours |
| `lib/safety.js` | Catches unsafe allergy promises and "you're booked" claims |
| `lib/staff.js` | The staff login and request list |
| `netlify/functions/` | Connects all this to Netlify |

On a computer, `npm install` and then `npm run practice` runs everything with canned replies that cost nothing, plus one approved and one unapproved pretend website. `npm test` runs the automatic checks.

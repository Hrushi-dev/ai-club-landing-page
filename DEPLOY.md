# Running and deploying ruasai.club

## What runs where

| Part | Service | Cost |
|---|---|---|
| Website, API, database | Cloudflare Workers + D1 | Free plan |
| Receiving `anything@ruasai.club` | Cloudflare Email Routing (catch-all) | Free |
| Sending from `anything@ruasai.club` | Resend | Free plan: 100 a day, 3,000 a month, one domain |
| Domain `ruasai.club` | Any registrar (Cloudflare is simplest) | Paid every year |

Check current limits and prices before relying on them.

## Run it on your computer

```bash
npm install
npm run db:local
echo "DEV_MODE=1" > .dev.vars
npm run build
npm run user:add -- --local --email president@ruasai.club --name "Dhruva" --role president
npm run dev:api     # terminal 1
npm run dev         # terminal 2, then open http://localhost:5173/portal
```

In test mode, sent mail is saved but never delivered. To fake an incoming email:

```bash
curl -X POST --data-binary $'Subject: Test\r\n\r\nHello' "http://localhost:5173/api/dev/inbound?from=a@example.com&to=careers@ruasai.club"
```

## Go live

Before you start: get the university's permission to use the "RUAS" name and logos, and create the
Cloudflare and Resend accounts with a club or university email, not a student's personal one.

1. Buy `ruasai.club` and add it to Cloudflare.
2. `npx wrangler login`
3. `npx wrangler d1 create ruas-ai-club`, then paste the printed id into `wrangler.toml`.
4. `npm run db:remote`
5. `npm run deploy`
6. In Cloudflare: Workers → ruas-ai-club → Domains → add `ruasai.club`.
7. In Cloudflare: Email → Email Routing → enable, then set the **catch-all** rule to "Send to a Worker" → `ruas-ai-club`.
8. In Resend: add `ruasai.club`, copy its DNS records into Cloudflare, wait for "Verified", create an API key,
   then run `npx wrangler secret put RESEND_API_KEY` and paste the key when asked.
9. Create the real accounts (the password is typed in your terminal):
   `npm run user:add -- --remote --email president@ruasai.club --name "Dhruva" --role president`
   Repeat for `vice_president` and `faculty`. Further accounts can be added in the portal.
10. Send a test email in both directions.

Never set `DEV_MODE` on the live Worker, and never commit `.dev.vars` or `.dev-accounts`.

Optional: set `BACKUP_FORWARD` in `wrangler.toml` to an address verified in Email Routing,
and a copy of every incoming email is also forwarded there.

## Pages

| Address | Who | What |
|---|---|---|
| `/` | everyone | Landing page, upcoming events, join form |
| `/signin` | everyone | The one sign-in screen; students create their profile here |
| `/account` | signed-in users | Profile, tickets, certificates |
| `/register/<event>` | signed-in students of any school or college | One tap alone, or create a team / join with a `RUAS-` code |
| `/join/<event>/<code>` | invited teammates | Signs in, then joins the team automatically |
| `/ticket/<code>` | the student | QR ticket; links to feedback, project submission and certificates |
| `/verify` | everyone | Check and download a certificate |
| `/leaderboard/<event>` | everyone, once published | Competition results (no registration numbers) |
| `/portal` | staff and judges | Events, mail, applications, accounts |

## How an event runs

1. Staff create the event; faculty approves it (events faculty save are live at once; edits by others need approval again).
2. Students sign in and register with their saved profile. New accounts confirm their email; confirmation and
   password-reset emails count towards the daily sending limit. The registration number is compulsory and one number gets one seat. Full events use a waiting list.
3. Tickets are emailed. Reminders go out about a day and two hours before.
4. At the venue: Portal → event → Check-in. Scan the QR, or search by registration number. (The camera needs https or localhost.)
5. Certificates: upload the approved template (or use the built-in design), prepare, then faculty approves and they are emailed.
6. Teams: members join by code or link; the leader submits the team, which books the seats and sends tickets.
7. After attendance: Ramaiah University students can claim attendance from My account; faculty approves each claim
   (optionally with their saved signature image) and the student downloads a verifiable letter.
8. Report: edit the text, add, caption and order photos, faculty approves and locks it, then save as PDF or Word.

Automatic emails wait in a queue and are sent within the mail plan's daily limit (100 a day on Resend's free plan),
so a 500-person event takes several days to email. Tickets and certificates are also reachable by their links at once.

## Who can do what

| Role | Mail | Events, applications | Approve events, certificates, reports | Accounts |
|---|---|---|---|---|
| President | yes | yes | no | yes |
| Vice President | yes | yes | no | no |
| Faculty | yes | yes | yes | yes |
| Technical Admin | no | yes | no | members, judges, admins |
| Organising Team | no | events only (no membership applications) | no | no |
| Judge | no | scoring only | no | no |
| Member | no | no | no | no |

All addresses share one inbox. New addresses can be added in the Mail screen.

## Limits and what is not built

- Email attachments: names are listed, files are not stored, and files cannot be sent.
- "Excel" downloads are CSV files, which Excel opens. The Word report is a `.doc` file.
- Certificate PDFs use Latin letters only.
- Paid events and WhatsApp messages are not built.
- Team, faculty, project and gallery content is still edited in the code; member project submissions on the
  landing page stay in the visitor's browser.
- No "forgot password" email: recreate the account or run `npm run user:add` again.

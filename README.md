# Storming

A collaboration network for ideas across music, fashion, movies, shows, plays, script writing, software, art, research, social work, business and law.

It runs in two modes:

- **Live**: real accounts, shared data, files and live updates through Supabase. Set it up with [SETUP.md](SETUP.md).
- **Demo**: sample people, saved only in your browser. This is what runs when `js/config.js` is empty, and at `?demo` once the site is live. Use the account menu (top right) to switch between sample people and try each role.

Open `index.html` through any static server, for example:

```
python -m http.server 5178 --directory storming
```

## Accounts worth trying

| Account | What to try |
| --- | --- |
| Maya Okafor | Review a private contribution, see a financer's offer, complete a project and rate the team |
| Arjun Rao | See the Idea ID match on his clinic app and the report he filed |
| Sam Rivera (15) | Supervised account: contributions to adults, connections and social accounts go to the guardian; sharing contacts with an adult goes to the guardian, then Trust & Safety |
| Dana Rivera | Guardian: approve or decline Sam's requests, see Sam's activity |
| Northlight Pictures | Financer: offer backing, post an open call, read pitches |
| Storming Trust & Safety | Moderator: theft reports compared side by side, supervised posts, contact sharing checks, low-feedback accounts, bans |
| Kai Mercer | What a banned account sees |

## What's in it

- **Ideas**: public, network, selected-collaborator or private; up to three fields; tags; a timestamp, fingerprint and version history for every idea.
- **Idea ID**: compares new ideas with earlier ones by key concepts. Shows a match at 22% overlap; an uncredited post at 30% or more is sent to Trust & Safety. Earlier authors can ask for credit or report a copy.
- **Licensing**: Storming Standard (all rights reserved), CC BY, CC BY-NC, CC BY-ND, Open collaboration.
- **Compatibility form**: skills, hours, working mode, ownership model and share, terms, NDA, open to 14 to 17, weighted yes/no questions. Each contribution gets a score out of 100 with a breakdown.
- **Contributions**: public or private; the creator accepts or declines; accepted contributors join the project.
- **Projects**: discussion, files (10 MB each when live; 400 KB in the demo), work log including in-person sessions, team and ownership shares, connected tools (GitHub, Figma, Drive, Discord and others), funding offers. Completed projects go into every member's portfolio, and members rate each other.
- **Financers**: production houses, agencies, NGOs, companies, law firms, music labels and VC funds; open calls, pitches, backing offers.
- **Safety**: 14+ sign-up; 14 to 17 supervised by a guardian; teens can post and contribute before their guardian joins; guardian approval for contact with adults, plus a Trust & Safety check before a teen shares contact details with an adult; reviewed posts; reports; bans for confirmed theft or feedback below 2.5 across three or more ratings; appeals.

## Files

- `supabase/schema.sql`: the database. Tables, security rules, and functions for every step that needs checking: accepting contributions, guardian approvals, starting and completing projects, moderation and bans.
- `js/config.js`: your Supabase project URL and public key. Empty means demo mode.
- `js/cloud.js`: live mode. Sign-in, loading what the signed-in person may see, live updates, files.
- `js/data.js`: demo mode. The same operations on the sample data.
- `js/store.js`: sample content, the page-side copy of the rules, and `S.act`, which sends every change to live or demo.
- `js/views.js`: pages. `js/actions.js`: clicks, forms and dialogs. `js/ui.js`: helpers. `js/main.js`: routing and start-up.
- `css/app.css`: all styles.

## Not real yet

- Social accounts are typed in, not verified through each service's sign-in.
- Connected tools are links; nothing syncs from GitHub, Figma or the rest.
- Ages are self-declared, and a guardian is whoever controls the email the teenager gave. Real age and guardian verification needs an identity provider.
- The license and ownership terms need a legal review before anyone relies on them.

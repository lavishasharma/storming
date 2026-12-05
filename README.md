# Storming

A clickable prototype of a collaboration network for ideas across music, fashion, movies, shows, plays, script writing, software, art, research, social work, business and law.

Open `index.html` through any static server, for example:

```
python -m http.server 5178 --directory storming
```

Everything is stored in the browser (localStorage). Use the account menu (top right) to switch between sample people and try each role.

## Accounts worth trying

| Account | What to try |
| --- | --- |
| Maya Okafor | Review a private contribution, see a financer's offer, complete a project and rate the team |
| Arjun Rao | See the Idea ID match on his clinic app and the report he filed |
| Sam Rivera (15) | Supervised account: contributions to adults, contact sharing and social accounts go to the guardian |
| Dana Rivera | Guardian: approve or decline Sam's requests, see Sam's activity |
| Northlight Pictures | Financer: offer backing, post an open call, read pitches |
| Storming Trust & Safety | Moderator: theft reports compared side by side, supervised posts, low-feedback accounts, bans |
| Kai Mercer | What a banned account sees |

## What's in it

- **Ideas**: public, network, selected-collaborator or private; up to three fields; tags; a timestamp, fingerprint and version history for every idea.
- **Idea ID**: compares new ideas with earlier ones by key concepts. Shows a match at 22% overlap; an uncredited post at 30% or more is sent to Trust & Safety. Earlier authors can ask for credit or report a copy.
- **Licensing**: Storming Standard (all rights reserved), CC BY, CC BY-NC, CC BY-ND, Open collaboration.
- **Compatibility form**: skills, hours, working mode, ownership model and share, terms, NDA, open to 14 to 17, weighted yes/no questions. Each contribution gets a score out of 100 with a breakdown.
- **Contributions**: public or private; the creator accepts or declines; accepted contributors join the project.
- **Projects**: discussion, files (up to 400 KB stored), work log including in-person sessions, team and ownership shares, connected tools (GitHub, Figma, Drive, Discord and others), funding offers. Completed projects go into every member's portfolio, and members rate each other.
- **Financers**: production houses, agencies, NGOs, companies, law firms, music labels and VC funds; open calls, pitches, backing offers.
- **Safety**: 14+ sign-up; 14 to 17 supervised by a guardian; guardian approval for contact with adults; reviewed posts; reports; bans for confirmed theft or feedback below 2.5 across three or more ratings; appeals.

## Files

- `js/store.js`: data, sample content and every platform rule. Each `S.*` mutation maps to a future API endpoint.
- `js/views.js`: pages. `js/actions.js`: clicks, forms and dialogs. `js/ui.js`: helpers. `js/main.js`: routing.
- `css/app.css`: all styles.

## Not real yet

Accounts, data sharing between people, social-account sign-in (OAuth), tool integrations and file storage are simulated. A production version needs a backend (auth, database, file storage), OAuth for each connected service, age and guardian verification, and a legal review of the license and ownership terms.

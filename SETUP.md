# Going live with Supabase

Storming runs as a static site on GitHub Pages. For real accounts and shared data it uses [Supabase](https://supabase.com): a hosted Postgres database with sign-in, file storage and live updates. The free plan is enough to start.

All of Storming's rules live in the database, in `supabase/schema.sql`: who can see an idea, guardian approval for members aged 14 to 17, moderator powers, the admin's approvals and bans. The page can't bypass them.

## 1. Create the project

1. Sign up at supabase.com and create a new project. Pick the region closest to most of your members, and keep the database password somewhere safe.
2. Wait for the project to finish setting up (about two minutes).

## 2. Create the database

1. In your project, open **SQL Editor**, then **New query**.
2. Paste the whole of `supabase/schema.sql` and click **Run**. It should finish with "Success. No rows returned".

Run it once, on a new project. Running it a second time fails because the tables already exist.

**Already created your database before admins were added?** Don't run `schema.sql` again. Instead, paste and run `supabase/updates/admin-approvals.sql` once, the same way. It adds the admin role and the approval queue, and keeps all your data. Until you run it, the live site works as before: moderators' decisions take effect straight away.

## 3. Set the sign-in links

Open **Authentication**, then **URL Configuration**:

- **Site URL**: `https://lavishasharma.github.io/storming/`
- **Redirect URLs**: add `https://lavishasharma.github.io/storming/`. To test on your own computer, also add `http://localhost:5178/`.

These are where the confirmation and password-reset emails send people.

Keep **Confirm email** turned on (Authentication, then Sign In / Providers, then Email). It proves a guardian really owns the email address a teenager gave.

Supabase's built-in email sender only allows a few emails an hour. That's fine for testing. Before inviting people, set up your own email provider under **Authentication**, then **Emails**, then **SMTP Settings**.

## 4. Connect the site

1. Open **Project Settings**, then **API Keys** (on some projects it's called **API**).
2. Copy the **Project URL** and the **anon public** key. Newer projects call it the **publishable** key; either works.
3. Paste them into `js/config.js`:

```js
window.STORMING_CONFIG = {
  supabaseUrl: 'https://your-project.supabase.co',
  supabaseAnonKey: 'your anon or publishable key'
};
```

The anon key is meant to be public, and the database rules protect the data. **Never** paste the `service_role` or secret key anywhere in the site: it bypasses every rule.

## 5. Make yourself the admin

Nobody can sign up as an admin or a moderator. Join on the site with your own account, then run this in the SQL Editor with your handle:

```sql
update public.profiles set role = 'admin' where handle = 'yourhandle';
```

The admin has the final say. Moderators' decisions on reports, bans and lifted bans wait on the admin's Trust & safety page until the admin approves or declines them. The admin's own decisions take effect straight away, and the admin can do everything a moderator can.

To add a moderator, run the same with `'moderator'` and their handle. Moderators see reports, supervised members' posts waiting for review, contact sharing waiting for a check, low-feedback accounts and bans on the Trust & safety page. They approve posts and contact sharing themselves; their decisions on reports and bans go to the admin.

## 6. Publish

Commit and push. GitHub Pages serves the new version within a minute or two.

- `https://lavishasharma.github.io/storming/` opens the demo with sample people. Nothing done there is shared.
- `https://lavishasharma.github.io/storming/?live` opens the real database: sign-up, sign-in and shared data. Links in confirmation and password emails open this version on their own.

## How supervised members join

1. The teenager signs up with their own email, their date of birth and a parent or guardian's email.
2. They can start straight away: post (public posts wait for a Trust & Safety review), comment and contribute.
3. Anything that involves an adult waits for the guardian: contributing to an adult's idea, accepting an adult onto their idea, connecting, pitching to a financer, adding a social account and sharing contact details. Requests made before the guardian joins wait for them.
4. The parent or guardian signs up as **Parent or guardian** with that same email, and confirms it. On their first sign-in the accounts are linked, and they see a request to confirm the account plus anything already waiting.
5. Sharing social accounts or contact details with an adult needs two approvals: the guardian's, then a moderator's on the Trust & safety page. Only then can the adult see them.
6. If the guardian declines the account, the teenager is limited to private drafts and moderators are told.

## Good to know

- **Free plan limits**: when this was written, 500 MB of data and 1 GB of files, and free projects pause after a week with no activity (open the dashboard to wake one). Check supabase.com/pricing for current limits.
- **Files** are up to 10 MB each. Only people who can see the project can open them. Bigger files belong in a connected tool such as Google Drive or GitHub.
- **Idea ID** compares a new idea with the ideas its author can see. Other people's private drafts aren't checked.
- **Page size**: each visit loads up to 1,000 rows per table. That's plenty for a young community; a large one would need paging.
- **Testing the rules**: `supabase/tests/rules.sql` checks `supabase/schema.sql` 191 ways on PostgreSQL 16: sign-up ages, private ideas, guardian approvals, Trust & Safety checks on contact sharing, guardians who join late, contributions, projects and files, reports, bans and the admin's approvals, financers and notifications. GitHub runs it on every push; the README says how to run it yourself.

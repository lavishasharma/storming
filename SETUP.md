# Going live with Supabase

Storming runs as a static site on GitHub Pages. For real accounts and shared data it uses [Supabase](https://supabase.com): a hosted Postgres database with sign-in, file storage and live updates. The free plan is enough to start.

All of Storming's rules live in the database, in `supabase/schema.sql`: who can see an idea, guardian approval for members aged 14 to 17, moderator powers and bans. The page can't bypass them.

## 1. Create the project

1. Sign up at supabase.com and create a new project. Pick the region closest to most of your members, and keep the database password somewhere safe.
2. Wait for the project to finish setting up (about two minutes).

## 2. Create the database

1. In your project, open **SQL Editor**, then **New query**.
2. Paste the whole of `supabase/schema.sql` and click **Run**. It should finish with "Success. No rows returned".

Run it once, on a new project. Running it a second time fails because the tables already exist.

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

## 5. Make yourself a moderator

Nobody can sign up as a moderator. Join on the site with your own account, then run this in the SQL Editor with your handle:

```sql
update public.profiles set role = 'moderator' where handle = 'yourhandle';
```

Moderators see reports, supervised members' posts waiting for review, low-feedback accounts and bans on the Trust & safety page.

## 6. Publish

Commit and push. GitHub Pages serves the new version within a minute or two.

- `https://lavishasharma.github.io/storming/` is the live site.
- `https://lavishasharma.github.io/storming/?demo` keeps the demo with sample people. Nothing done there is shared.

## How supervised members join

1. The teenager signs up with their date of birth and a parent or guardian's email.
2. The parent or guardian signs up as **Parent or guardian** with that same email, and confirms it.
3. On their first sign-in, the two accounts are linked and the guardian sees a request to confirm the account.
4. Until the guardian confirms, the teenager can only keep private drafts. After that, contact with adults still goes through the guardian.

## Good to know

- **Free plan limits**: when this was written, 500 MB of data and 1 GB of files, and free projects pause after a week with no activity (open the dashboard to wake one). Check supabase.com/pricing for current limits.
- **Files** are up to 10 MB each. Only people who can see the project can open them. Bigger files belong in a connected tool such as Google Drive or GitHub.
- **Idea ID** compares a new idea with the ideas its author can see. Other people's private drafts aren't checked.
- **Page size**: each visit loads up to 1,000 rows per table. That's plenty for a young community; a large one would need paging.
- **Testing the rules**: `supabase/schema.sql` was tested against PostgreSQL 16 with 133 checks covering sign-up ages, private ideas, guardian approvals, contributions, projects and files, reports and bans, financers and notifications.

# Little by little — Codeforces 150

A Vercel-ready multi-user Codeforces roadmap. The original 150 problems and seven phases are retained. Usernames/passwords, per-user progress, and Codeforces handles are stored in Neon Postgres. Passwords are hashed with Node's built-in scrypt; sessions use a signed, HttpOnly, Secure, SameSite=Lax cookie.

## Deploy

1. Create a new GitHub repository and upload the contents of this folder (keep the `api/`, `lib/`, and `problems.json` paths).
2. Import the repository into Vercel. Framework preset: **Other**. Build command: leave blank. Output directory: `.`.
3. In Vercel → Project → Settings → Environment Variables, add:
   - `DATABASE_URL` — Neon PostgreSQL connection string (the standard pooled or direct Postgres connection string; not the Data API REST URL).
   - `SESSION_SECRET` — a random secret of at least 32 characters. Generate one with `node -e "console.log(require('crypto').randomBytes(48).toString('base64'))"` in a terminal (or `openssl rand -base64 48`).
4. Redeploy after adding the variables.
5. Open the deployed URL and create the first username/password account.

The API creates `cf_users` and `cf_progress` tables automatically. `schema.sql` is also included if you prefer to run the SQL manually in Neon.

## Notes

- No email, Neon Auth, or OAuth is used.
- Do not put `DATABASE_URL` or `SESSION_SECRET` in `index.html`, GitHub, or any `NEXT_PUBLIC_` / `VITE_` variable.
- Use the **Postgres connection string** from Neon → Connect. The Neon Data API REST URL is not a Postgres connection string.
- Usernames are 3–20 characters (`a-z`, `0-9`, `_`); passwords are 8–128 characters.
- Codeforces sync reads public submissions through the official public API and checks up to the latest 5,000 submissions per sync. A manual checkmark is also supported.
- Sync is user-triggered, not continuous polling.
- This is a small personal tracker starter. For a public production service with many users, add durable rate limiting, account recovery, and monitoring before opening registration widely.

# Highlight Club

Highlight Club is a book club web app. `client/` is React 19 + Vite + Tailwind v4 + shadcn/ui (Base UI), `server/` is Express 5 + Prisma 7 + PostgreSQL on Supabase.

## Rules

- The owner is learning web development. Keep the code simple, with short comments in plain English that explain why.
- The database is shared with the live site. Migrations may only add things. If Prisma wants to reset the database or drop something, STOP and ask. Never create or delete test data in it.
- Prisma stays on version 7. After `npm run db:migrate`, always run `npm run db:generate`.
- Server imports end in `.js`. Errors are sent as `{ error: "..." }`, and routes use `res.status(..).json(..); return;`. The server never sends members' emails.
- Forms show red error text (`text-destructive`), never `required` or browser pop-ups.
- Everything must work in light and dark mode and on a 375px wide phone.
- Vercel can put the new client live before the new server, so the client must not crash or show "undefined" if a new field is missing.
- Don't add packages, change unrelated code, commit or push unless asked.
- Before finishing, run `npm run typecheck` in `server/`, and `npm run build` and `npx eslint src` in `client/`. The old eslint error in `components/ui/button.tsx` is known.

The design of the book pages is in docs/book-pages.md. Follow it for every step.

After each big step, update README.md: only change what's out of date in the Work in progress line, Done and Coming next. Keep the owner's words and don't add sections.

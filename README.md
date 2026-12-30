<p align="center">
  <img src="docs/app_logo.svg" alt="Highlight Club logo" width="120" />
</p>

<h1 align="center">Highlight Club</h1>

<p align="center">
  Share your highlights with your book club.
</p>

<p align="center">
  <a href="https://bookclub-rosy-gamma.vercel.app"><strong>Live demo</strong></a>
</p>

---

Highlight Club is a full-stack web app for book clubs. Members create a group, invite friends, keep track of what everyone is reading, and talk about it chapter by chapter. Its signature feature, still to come, is importing highlights from Kindle and other e-readers and sharing them with the club.

> Work in progress: you can sign up, create a book club, invite friends, share books, discuss them without spoilers and plan meetings. Notes and highlights are being built next.

## Features

**Done**
- Email and password sign-up and login, with password strength rules checked on both the client and the server
- Sign in with Google (OAuth), with account linking
- Forgot password with email reset links
- Protected pages and API routes, plus a profile page (name, avatar, change password)
- Book clubs: create a club, invite friends with a code or a link, and share a reading list
- Personal bookshelves with book search: to be read, reading now, finished
- Dashboard with all your book clubs and bookshelves
- Light and dark theme
- Reading goals on the dashboard
- Per-member reading progress in pages, chapters or percent
- A page for each book in every club, with comments, reply chains and spoiler protection
- Reactions on comments, and alerts for new comments and reactions
- Comments shown on your progress bar, like a timeline
- Meetings for each book, with answers, finding a time together, alerts and a calendar for each club and for you

**Coming next**
- A chat for each book
- Bookmarks, and notes and highlights
- Importing and sharing highlights from Kindle, Kobo and other e-readers

## Tech stack

| Layer | Tools |
|---|---|
| Frontend | React, TypeScript, Vite, React Router, Tailwind CSS, shadcn/ui |
| Backend | Node.js, Express 5, TypeScript |
| Auth | better-auth (email/password, Google OAuth, sessions) |
| Database | PostgreSQL on Supabase, Prisma ORM |
| Email | Resend |
| Hosting | Vercel (client and API deployed as separate projects) |

## Project structure

```
bookclub/
├── client/   # React app (Vite)
├── server/   # Express REST API, better-auth, Prisma
└── docs/     # Logo and other assets for this README
```


## Author

**Umay Gokturk**, Computer Science and Mathematics graduate, University of British Columbia

- GitHub: https://github.com/umaygokturk532

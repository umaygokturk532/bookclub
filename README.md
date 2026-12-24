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

> Work in progress: authentication is complete, and the book club features are being built next.

## Features

**Done**
- Email and password sign-up and login, with password strength rules checked on both the client and the server
- Sign in with Google (OAuth), with account linking
- Forgot password with email reset links
- Protected pages and API routes, plus a profile page (name, avatar, change password)
- Light and dark theme

**Coming next**
- Book clubs (groups) with invite codes
- Shared reading lists: currently reading, to be read, finished
- Per-member reading progress
- Chapter-anchored comments with threaded replies, and a chat for each book
- Bookmarks, and meetings with RSVPs
- Importing and sharing highlights from Kindle and other e-readers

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

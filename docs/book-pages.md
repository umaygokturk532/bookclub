# Book pages

## Two pages
- My page, /books/:bookId: private, only for me. Opened from my own bookshelves.
- Club page, /clubs/:id/books/:bookId: only for that club's members. Opened from a club's bookshelves.
- Two clubs reading the same book each have their own page. Comments and meetings never mix between clubs.
- My progress is saved once for each book, so it's the same on every page.

## Look (both pages)
- Same page frame as ClubPage: mx-auto max-w-6xl px-6 pt-8 pb-24, with the same small back link with an ArrowLeft icon on top.
- Quiet, warm and flat, like the rest of the site. Use only the theme colours (bg-card, border-border, bg-secondary, text-muted-foreground, bg-primary), so dark mode works.
- Cards: rounded-xl border border-border bg-card p-5 text-card-foreground. Space between cards: gap-6. No gradients, no big shadows, no cards inside cards.
- Book title: h1, font-serif text-3xl sm:text-4xl font-bold break-words. Card titles: h2, font-serif text-lg font-semibold. Small details: text-sm text-muted-foreground.
- Buttons: the Button component, size="lg". Only one filled button in the top card, the others variant="outline".
- Progress bars: h-2 rounded-full bg-secondary, filled with bg-primary.
- The progress box is one line: [Page v] [144] of [320] [Save], [Chapter v] [12] of [24] [Save], or [% v] [45] [Save]. The dropdown is a plain <select> named "Track by" that looks like part of the text. On the book pages the box leaves out its own bar, because the top card already has one.
- In the open book, the link to a book's page is "Highlights & more", with the Highlighter icon. Clicking the big cover goes there too.
- A quote or highlight: serif text on #FFE38F with #4A3F35 text, box-decoration-clone, like the favourite highlight on ClubCard.
- Never show empty boxes or "coming soon" for parts that aren't built yet.

## Club page, wide screens
  <- Club name
  +-----------------------------------------------------------+
  | [cover]  Title                          | Next meeting    |
  |          Author, 320 pages              | Sun, Jan 10     |
  |          You're on page 144 of 320      | Read to ch. 12  |
  |          [======-------] 45%            | Going / Can't   |
  |          [Update progress] [I finished] |                 |
  +-----------------------------------------------------------+
  +-----------------------------------+ +---------------------+
  | Discussion                        | | Members' progress   |
  | comments, replies, reactions      | +---------------------+
  |                                   | +---------------------+
  |                                   | | Highlights          |
  |                                   | | a few, "See all 12" |
  +-----------------------------------+ +---------------------+
- Left column about 2/3, right column about 1/3 (lg:grid-cols-3, left lg:col-span-2).
- Phones, in this order: top card, next meeting, members' progress, discussion, highlights.

## My page, wide screens
  <- My bookshelves
  +-----------------------------------------------------------+
  | [cover]  the same top card, without the meeting           |
  +-----------------------------------------------------------+
  +-----------------------------------+ +---------------------+
  | My notes and highlights           | | Reading it with     |
  | each one: "Only you" with a lock, | | Club name           |
  | or "Shared with [club]"           | | Reading now  [Open] |
  +-----------------------------------+ +---------------------+
- "Reading it with" lists my clubs that have this book. Clicking a club opens that club's page for this book.

## Rules for the later parts
- Discussion: comments and replies. A comment can say which chapter or page it's about.
- Spoilers: a comment about a part I haven't reached is hidden: "Sam wrote about chapter 14. It opens when you get there." There is a "Show anyway" button with a short spoiler warning.
- The spoiler rule (server, lib/spoilers.ts). A comment without a place is open for everyone. My own comments are always open to me. If my copy is on Finished, everything is open. If it's on To be read, or not on my shelves, every comment with a place is hidden. On Reading now: chapter is compared with chapter if I also save chapters; otherwise we compare how far each one is in the book (number / total, in the unit I saved), never page numbers directly, and nothing is rounded. If we can't work it out, for example because a total is missing, it stays hidden. The server leaves out the text and replies of a hidden comment and only sends isHidden, the writer, the place, the date and the number of replies.
- The club card's "Last comment" only uses comments without a place that aren't replies, so it can never spoil a book.
- Reactions on comments and highlights: small pills with an emoji and a count. The emoji are ❤️ 😂 😮 😢 🤔. Click to add mine, click again to remove it. Mine has a primary border.
- Meetings belong to one book in one club. Any member can add one: date, time, and "read up to". Members answer Going or Can't.
- Notes and highlights are private until I share them with a club.

## Order
STEP 1: both pages with the top card, members' progress and "Reading it with".
STEP 2: comments, replies and spoilers. STEP 3: reactions. STEP 4: meetings. STEP 5: notes and highlights I type. STEP 6: Kindle and Kobo upload.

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
- The "About" place in the write box follows my newest progress (after saving progress, starting or finishing), unless I changed it myself. My own choice is kept until I post. Editing keeps the comment's own place.
- The comment box looks like one in a social media app: my picture, then one rounded box (rounded-2xl, bg-secondary/40) that grows with the text up to about 10 lines. When I use it, a row opens inside it: the "About" pill on the left, a round ArrowUp button ("Post comment") on the right. Enter makes a new line, Cmd/Ctrl+Enter posts. Replies and edits use the same box with a smaller picture and a quiet "Cancel"; Escape cancels only if nothing changed.
- Reply chains: every reply can be answered. parentId is always the comment at the top (so the spoiler rule covers the whole chain), replyToId is the reply it answers. Answers show under what they answer, oldest first, indented at most 2 levels (1 on phones); deeper ones stay at the last level and start with "Replying to [name]". More than 3 replies: the first 3 and "Show N more replies", but my new replies always show. Deleting a reply keeps its answers: they move up to the comment.
- Spoilers: a comment about a part I haven't reached is hidden: "Sam wrote about chapter 14. It opens when you get there." There is a "Show anyway" button with a short spoiler warning.
- The spoiler rule (server, lib/spoilers.ts). A comment without a place is open for everyone. My own comments are always open to me. If my copy is on Finished, everything is open. If it's on To be read, or not on my shelves, every comment with a place is hidden. On Reading now: chapter is compared with chapter if the comment and I both use chapters; otherwise percent with percent, both worked out with lib/places.ts, never page numbers directly, and nothing is rounded first. A chapter whose percent isn't known uses number / total. If we can't work it out, for example because a total is missing, it stays hidden. The server leaves out the text and replies of a hidden comment and only sends isHidden, the writer, the place, the date and the number of replies.
- The club card's "Last comment" only uses comments without a place that aren't replies, so it can never spoil a book.
- New comments: a comment or reply is new for me if someone else wrote it after I last looked at that book's discussion in that club (DiscussionVisit.lastSeenAt), or since I joined if I never looked. My own never count. Only books on the club's shelves now count. Hidden comments count too, but their text and place are never sent for this.
- After the server's list is on the screen (and the tab is visible), the client sends PUT .../comments/seen with the newest createdAt in that list, never the time of something it just posted. After posting, and when I come back to the tab, the list loads again without emptying, so what others wrote meanwhile shows with the "New" pill. The server never saves a future time and never goes back.
- New comments and replies get a "New" pill (bg-primary, rounded-full, text-[11px]) until I leave the page. Folded replies say "Show 5 more replies · 2 new".
- New reactions: a reaction is new for me if someone else put it on MY comment or reply after the same time as new comments. Reactions on other people's comments, my own reactions and reactions that were taken away never count. Only books on the club's shelves now. The activity sends them as reactions: { count, commentCount, emoji, people } next to the comment count and writers, which stay only for comments. latestAt in the discussion also covers reactions on my own comments, also in hidden chains, so opening the discussion clears comments and reactions together.
- The club's page shows "What's new" above "Reading together", only when there's something new: one card for each book, linking to the book's page with #discussion. It has the comment line ("Sam commented on [title]"), then the reaction line ("Ada reacted ❤️ to your comment", with "on [title]" if there are no new comments), and up to 3 pictures of everyone. The dashboard's club cards get a bubble half over the top right corner with new comments plus new reactions: MessageCircle with at least one new comment, Heart with only reactions, 9+ above 9. Both load again when I come back to the tab, never every few seconds, and show nothing if loading fails.
- A new reaction on my comment gets a small bg-primary dot on its pill until I leave the page. Folded replies with new reactions count in "· 2 new".
- Places in my own unit (server, lib/places.ts: all converting is there, and showing, sorting and the spoiler rule all use it). A chapter comment can have placePercent: how far into the book that chapter is, typed from an e-reader. Known chapters come from those numbers in all clubs (only numbers, never who or which club), only for the same total number of chapters, using the median. Page ↔ percent uses number / total with the reader's own page count. Chapter → percent: the comment's own percent, else the known one, else unknown. Percent → chapter only from known chapters: exact, or between the closest known ones if at most 3 chapters apart. Never pretend all chapters have the same length.
- The reader sees each place in the unit saved on their own copy (as written if the book isn't on their shelves or is on To be read): "About page 112", "Chapter 12 · about page 151", "32%", "Chapter 12 · 43%", "About chapter 8". Same unit and total: exactly as written. "The end" stays. A converted place shows "Written as 32%" on hover and to screen readers. Hidden comments use the same text. The server sends the original place (for editing) and readerPlace.
- The write box: picking Chapter shows "Chapter 12 is at about [43] % of the book" (optional, 0 to 100), filled in from known chapters for my own total, never overwriting what I typed for that chapter.
- Sorting the discussion: "Sort by" next to the title, only with 2 or more comments: Newest first (default), Oldest first, Closest to my place (only once I've started; finished is the end; hidden ones after the open ones), Start to end, End to start. Only comments are sorted, replies stay under them. Place orders use the server's exact sortPercent (chapters with the same total by chapter number); comments without a place come last, newest first; the same place puts the oldest first. My choice is saved in this browser; coming from #discussion starts with Newest first without changing it. A comment I just posted always shows and is scrolled to. The button says "Show more comments".
- Timeline on my progress bar (only on the club's page, once I've started): every comment with a place is a mark at its sortPercent. hasReached comes from the server (the spoiler rule without the exception for my own comments). Ahead: a round bubble above the bar with a tiny stem (MessageCircle, or the number, 9+). Behind or where I am: a 3px × 16px line on the bar in the foreground colour with a card-coloured ring. Finished: all lines on a full bar. A reached mark is never drawn past my filled part, and one ahead never inside it. Marks that would touch become one (worked out from the bar's real width), never mixing ahead and behind. Something new for me makes a mark primary. Bar h-2.5; room above it only when there are bubbles. Each mark is a real button with a bigger clickable area and a clear name ("3 comments ahead, around page 246"), left to right. Passing a bubble makes it pop and its line appear (no animation with reduce motion).
- The show when I pass bubbles (only after saving, starting or finishing on this page, never when the page opens, the tab comes back or someone adds a comment): the texts change right away, but the bar and bubbles stay until the comments for my new progress have loaded (at most 1.5 seconds, else the bar just moves). Then the filled part moves in about 1.2 seconds, starting and ending softly, and each bubble pops the moment the filled part reaches it (about 0.6 seconds): it swells to about 1.35 times with a wobble, bursts into a thin ring and about 8 drops in the confetti colours (a group gets more), and its line drops onto the bar with one small bounce. Pops come one after the other, at least 0.12 seconds apart, the whole show at most about 3 seconds. Part of a group still ahead comes back as a smaller bubble with a pop-in. Going back to an earlier page turns lines into bubbles with a pop-in, without a burst. Finishing: the bubbles that were left pop first, then FinishedModal opens. With reduce motion the bubble only fades out and the line fades in. Screen readers ignore the drops and hear "You reached 2 comments." once after the show. The timing is in lib/timeline-show.ts, the burst in TimelineBurst.tsx.
- Clicking a mark opens a small list (bg-popover, rounded-xl, at most about 300px, always on the screen): ahead shows "N comments ahead" with EyeOff, name, place and the number of replies, never the text (unless it's mine or I opened it with "Show anyway"); behind shows "N comments here" with picture, name, place and the first line. A row scrolls to the comment in the discussion and highlights it for about 2 seconds, making it visible first if needed; a hidden one stays hidden. The bar and the discussion use the same loaded comments (lib/use-discussion.ts).
- Reactions on comments and highlights: small pills with an emoji and a count. The emoji are ❤️ 😂 😮 😢 🤔. Click to add mine, click again to remove it. Mine has a primary border.
- Reactions (built for comments and replies): table Reaction, one row per comment + person + emoji (HEART, LAUGH, WOW, SAD, THINK). Anyone can react, also on their own comments, with several emoji but each only once. Pills stand before Reply / Edit / Delete on the same line: rounded-full, border-border, bg-secondary/40, at least 32px high; mine has border-primary and bg-primary/15. A SmilePlus button opens a rounded-full row with the five emoji (bg-popover, border, soft shadow) that always stays on the screen. Hovering a pill shows up to 5 names. Changes show right away and go back with red text if saving fails. A hidden comment never sends reactions, for itself or its replies. Reactions never count as new comments.
- Meetings belong to one book in one club. Any member can add one: date, time, and "read up to". Members answer Going or Can't.
- Meetings (built): tables Meeting and MeetingAnswer, linked to Club and Book like comments. A meeting has a date and time, an optional place or link (up to 200 characters) and an optional "read up to". Any member can plan one; the person who made it or the club's owner can change or cancel it. A new date or time clears all answers (the form says so). A meeting is over 3 hours after it starts: then it's not shown but stays in the database. The meeting stays if the person who made it deletes their account.
- In the top card of a club's book page: "Next meeting" on the right (border-l, about 220px) on wide screens, under the progress on phones. It shows "Sun, 10 Jan at 19:00" (or "Today" / "Tomorrow") in my own time zone, the place (a web address becomes "Open the link" in a new tab), "Read up to page 210" in my own unit with "52 pages to go" or "You're there!", Going and Can't buttons with counts (mine with a primary border, names on hover), up to 5 pictures of who's going, Edit and Cancel meeting if allowed, "2 more meetings" in a Modal, and "Add another". Without a meeting: "No meeting planned" and "Plan a meeting". The date text comes from one shared function (formatMeetingTime). The club card and a line under the club's name show the next meeting too.
- Notes and highlights are private until I share them with a club.

## Order
STEP 1: both pages with the top card, members' progress and "Reading it with".
STEP 2: comments, replies and spoilers. STEP 3: reactions. STEP 4: meetings. STEP 5: notes and highlights I type. STEP 6: Kindle and Kobo upload.

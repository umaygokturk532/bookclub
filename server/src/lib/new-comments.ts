import { EMOJI_ORDER } from "./reactions.js";
import { prisma } from "./prisma.js";

// WHAT COUNTS AS NEW: a comment or reply someone else wrote after the last time you looked at
// that book's discussion in that club. If you never looked, everything since you joined the club.
// Your own comments never count.
// A reaction is new if someone else put it on YOUR comment or reply after that same time.
// Reactions on other people's comments and your own reactions never count. A reaction that
// was taken away is gone from the database, so it doesn't count any more

// The time after which comments are new for you in one club's discussion of one book
export async function getSeenSince(userId: string, clubId: string, bookId: string, joinedAt: Date) {
    const visit = await prisma.discussionVisit.findUnique({
        where: { userId_clubId_bookId: { userId, clubId, bookId } },
    });
    return visit?.lastSeenAt ?? joinedAt;
}

// New comments and reactions for all your clubs: one item for each book with something new,
// newest book first.
// Only books on the clubs' shelves now. Never the text or place, so hidden comments can count too
export async function getActivity(userId: string) {
    const memberships = await prisma.membership.findMany({
        where: { userId },
        select: { clubId: true, joinedAt: true },
    });
    const clubIds = memberships.map((m) => m.clubId);

    // Three queries for everything, not one for each book
    const clubBooks = await prisma.clubBook.findMany({
        where: { clubId: { in: clubIds } },
        select: { clubId: true, book: { select: { id: true, title: true, coverUrl: true } } },
    });
    const visits = await prisma.discussionVisit.findMany({
        where: { userId, clubId: { in: clubIds } },
    });

    if (clubBooks.length === 0) return [];

    // When comments start counting as new, for each club and book
    function getSince(clubId: string, bookId: string) {
        const visit = visits.find((v) => v.clubId === clubId && v.bookId === bookId);
        return visit?.lastSeenAt ?? memberships.find((m) => m.clubId === clubId)!.joinedAt;
    }

    const comments = await prisma.comment.findMany({
        where: {
            userId: { not: userId },
            OR: clubBooks.map(({ clubId, book }) => ({
                clubId,
                bookId: book.id,
                createdAt: { gt: getSince(clubId, book.id) },
            })),
        },
        // Newest first, so the most recent writer comes first
        orderBy: { createdAt: "desc" },
        // Never the text or the place, and never emails
        select: {
            clubId: true,
            bookId: true,
            createdAt: true,
            user: { select: { id: true, name: true, image: true } },
        },
    });

    // New reactions on your own comments and replies, with one query for all books
    const reactions = await prisma.reaction.findMany({
        where: {
            userId: { not: userId },
            comment: { userId },
            OR: clubBooks.map(({ clubId, book }) => ({
                comment: { clubId, bookId: book.id },
                createdAt: { gt: getSince(clubId, book.id) },
            })),
        },
        // Newest first, so the most recent person comes first
        orderBy: { createdAt: "desc" },
        select: {
            emoji: true,
            createdAt: true,
            commentId: true,
            comment: { select: { clubId: true, bookId: true } },
            user: { select: { id: true, name: true, image: true } },
        },
    });

    // Unseen meeting alerts for you, only for books on the clubs' shelves now. One query for all
    const notices = await prisma.meetingNotice.findMany({
        where: {
            userId,
            seenAt: null,
            OR: clubBooks.map(({ clubId, book }) => ({ clubId, bookId: book.id })),
        },
        orderBy: { createdAt: "desc" },
        // Never emails
        select: {
            clubId: true,
            bookId: true,
            type: true,
            startsAt: true,
            createdAt: true,
            actor: { select: { id: true, name: true, image: true } },
        },
    });

    const items = clubBooks.flatMap(({ clubId, book }) => {
        const bookComments = comments.filter((c) => c.clubId === clubId && c.bookId === book.id);
        const bookReactions = reactions.filter(
            (r) => r.comment.clubId === clubId && r.comment.bookId === book.id
        );
        const bookNotices = notices.filter((n) => n.clubId === clubId && n.bookId === book.id);
        if (bookComments.length === 0 && bookReactions.length === 0 && bookNotices.length === 0) return [];

        // Each person once, the most recent writer first
        const writers = bookComments
            .map((c) => c.user)
            .filter((user, index, all) => all.findIndex((u) => u.id === user.id) === index);

        // The newest comment, reaction or meeting alert
        const times = [bookComments[0]?.createdAt, bookReactions[0]?.createdAt, bookNotices[0]?.createdAt].filter(
            (time): time is Date => time !== undefined
        );
        const latestAt = new Date(Math.max(...times.map((time) => time.getTime())));

        return [
            {
                clubId,
                bookId: book.id,
                title: book.title,
                coverUrl: book.coverUrl,
                // count and writers are only for comments, because older clients use them
                count: bookComments.length,
                latestAt,
                writers,
                // Meeting alerts, newest first. null without any
                meetings:
                    bookNotices.length === 0
                        ? null
                        : {
                              count: bookNotices.length,
                              notices: bookNotices.map((n) => ({
                                  type: n.type,
                                  person: n.actor,
                                  startsAt: n.startsAt,
                                  createdAt: n.createdAt,
                              })),
                          },
                reactions:
                    bookReactions.length === 0
                        ? null
                        : {
                              count: bookReactions.length,
                              // How many of your comments and replies got them
                              commentCount: new Set(bookReactions.map((r) => r.commentId)).size,
                              // The different emoji, in the usual order
                              emoji: EMOJI_ORDER.filter((e) => bookReactions.some((r) => r.emoji === e)),
                              // Each person once, the most recent first. Never emails
                              people: bookReactions
                                  .map((r) => r.user)
                                  .filter((user, index, all) => all.findIndex((u) => u.id === user.id) === index),
                          },
            },
        ];
    });

    return items.sort((a, b) => b.latestAt.getTime() - a.latestAt.getTime());
}

import { prisma } from "./prisma.js";

// WHAT COUNTS AS NEW: a comment or reply someone else wrote after the last time you looked at
// that book's discussion in that club. If you never looked, everything since you joined the club.
// Your own comments never count

// The time after which comments are new for you in one club's discussion of one book
export async function getSeenSince(userId: string, clubId: string, bookId: string, joinedAt: Date) {
    const visit = await prisma.discussionVisit.findUnique({
        where: { userId_clubId_bookId: { userId, clubId, bookId } },
    });
    return visit?.lastSeenAt ?? joinedAt;
}

// New comments for all your clubs: one item for each book with new comments, newest book first.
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

    const items = clubBooks.flatMap(({ clubId, book }) => {
        const bookComments = comments.filter((c) => c.clubId === clubId && c.bookId === book.id);
        if (bookComments.length === 0) return [];

        // Each person once, the most recent writer first
        const writers = bookComments
            .map((c) => c.user)
            .filter((user, index, all) => all.findIndex((u) => u.id === user.id) === index);

        return [
            {
                clubId,
                bookId: book.id,
                title: book.title,
                coverUrl: book.coverUrl,
                count: bookComments.length,
                latestAt: bookComments[0].createdAt,
                writers,
            },
        ];
    });

    return items.sort((a, b) => b.latestAt.getTime() - a.latestAt.getTime());
}

import { Link } from "react-router";
import UserAvatar from "@/components/UserAvatar";
import { getBookStyle } from "@/components/dashboard/book-style";
import DashboardSection from "@/components/dashboard/DashboardSection";
import { getBookUrl } from "@/lib/books";
import type { MyBook, Reader } from "@/types/book";

interface AvatarRowProps {
    label: string;
    readers: Reader[];
}

// "Finished" or "Waiting for", with everyone's picture. Hidden when nobody is in it
function AvatarRow({ label, readers }: AvatarRowProps) {
    if (readers.length === 0) return null;

    return (
        <div>
            <p className="mb-1.5 text-xs text-muted-foreground">{label}</p>
            {/* flex-wrap puts the pictures on a new line when there are many */}
            <ul className="flex flex-wrap gap-1.5">
                {readers.map((reader) => {
                    const name = reader.isYou ? `${reader.name} (you)` : reader.name;
                    return (
                        // title shows the name on hover, and sr-only reads it to screen readers
                        <li key={reader.id} title={name}>
                            <span aria-hidden="true">
                                <UserAvatar name={reader.name} image={reader.image} size="xs" />
                            </span>
                            <span className="sr-only">{name}</span>
                        </li>
                    );
                })}
            </ul>
        </div>
    );
}

interface ReadingTogetherProps {
    // All the club's books. We only show the ones on "Reading now"
    books: MyBook[];
    // For the links to the club's page of each book
    clubId: string;
}

// Who finished the club's current books, and who the club is waiting for
function ReadingTogether({ books, clubId }: ReadingTogetherProps) {
    const currentBooks = books.filter((book) => book.shelf === "READING");
    if (currentBooks.length === 0) return null;

    return (
        <DashboardSection title="Reading together">
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {currentBooks.map((book) => {
                    // ?? []: a book you've just added has no readers until we load the books again
                    const readers = book.readers ?? [];
                    const finished = readers.filter((reader) => reader.shelf === "FINISHED");
                    const waiting = readers.filter((reader) => reader.shelf !== "FINISHED");
                    // null while a book you just added still has its temporary id
                    const bookUrl = getBookUrl(book, clubId);

                    const cover = (
                        <div
                            className="h-20 w-14 shrink-0 overflow-hidden rounded-sm shadow-md"
                            style={{ backgroundColor: getBookStyle(book).color }}
                        >
                            {book.coverUrl && (
                                <img src={book.coverUrl} alt="" className="h-full w-full object-cover" />
                            )}
                        </div>
                    );

                    return (
                        <li
                            key={book.id}
                            className="flex gap-4 rounded-xl border border-border bg-card p-4 text-card-foreground"
                        >
                            {/* The cover and the title both open the club's page for the book.
                                The cover is skipped by the keyboard and screen readers, so the title is the only stop */}
                            {bookUrl ? (
                                <Link to={bookUrl} tabIndex={-1} aria-hidden="true" className="shrink-0">
                                    {cover}
                                </Link>
                            ) : (
                                cover
                            )}
                            <div className="flex min-w-0 flex-1 flex-col gap-3">
                                <p className="line-clamp-2 leading-snug font-semibold">
                                    {bookUrl ? (
                                        <Link to={bookUrl} className="hover:underline">
                                            {book.title}
                                        </Link>
                                    ) : (
                                        book.title
                                    )}
                                </p>
                                <AvatarRow label="Finished" readers={finished} />
                                <AvatarRow label="Waiting for" readers={waiting} />
                            </div>
                        </li>
                    );
                })}
            </ul>
        </DashboardSection>
    );
}

export default ReadingTogether;

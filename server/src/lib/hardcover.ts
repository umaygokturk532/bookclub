// Finds books on Hardcover, a book tracking site like Goodreads

const MAX_RESULTS = 12;

// Two searches in one request:
// "books" is the same search as on Hardcover's website. It puts popular books first.
// "authorBooks" only looks at author names, for searches like "Jane Austen".
const SEARCH = `
    query SearchBooks($query: String!) {
        books: search(query: $query, query_type: "Book", per_page: 20) {
            results
        }
        authorBooks: search(
            query: $query
            query_type: "Book"
            per_page: 20
            fields: "author_names"
            weights: "1"
            typos: "0"
            sort: "users_count:desc"
        ) {
            results
        }
    }
`;

// The part of Hardcover's answer that we use
interface HardcoverBook {
    id: string;
    title: string;
    author_names?: string[];
    // Everyone who worked on the book. Translators and narrators have their role here
    contributions?: { author?: { name?: string }; contribution?: string | null }[];
    release_year?: number | null;
    pages?: number | null;
    image?: { url?: string } | null;
    users_count?: number;
}

interface SearchResults {
    results: { hits?: { document: HardcoverBook }[] } | null;
}

async function askHardcover(query: string) {
    const res = await fetch("https://api.hardcover.app/v1/graphql", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${process.env.HARDCOVER_TOKEN}`,
            "User-Agent": "HighlightClub (https://github.com/umaygokturk532/bookclub)",
        },
        body: JSON.stringify({ query: SEARCH, variables: { query } }),
        // Give up after 8 seconds
        signal: AbortSignal.timeout(8000),
    });

    const body = await res.text();
    const data = res.ok ? JSON.parse(body).data : null;

    if (!data) {
        throw new Error(`Hardcover answered with ${res.status}: ${body.slice(0, 300)}`);
    }

    return data as { books: SearchResults | null; authorBooks: SearchResults | null };
}

function getBooks(search: SearchResults | null) {
    return search?.results?.hits?.map((hit) => hit.document) ?? [];
}

// "Sarah J. Maas" and "sarah j maas" both become "sarahjmaas"
function simplify(text: string) {
    return text
        .normalize("NFD")
        .replace(/[^\p{Letter}]/gu, "")
        .toLowerCase();
}

function getAuthor(book: HardcoverBook) {
    const author = book.contributions?.find(
        (person) => !person.contribution || person.contribution === "Author"
    );
    return author?.author?.name ?? book.author_names?.[0] ?? "Unknown author";
}

// Books with no cover or no readers are often copies of the real one
function isComplete(book: HardcoverBook) {
    return Boolean(book.image?.url && book.users_count);
}

export async function searchBooks(query: string) {
    const data = await askHardcover(query);
    const authorBooks = getBooks(data.authorBooks);

    // Did you type an author's full name? Then show their books
    const isAuthorName = authorBooks.some((book) =>
        book.author_names?.some((name) => simplify(name) === simplify(query))
    );
    const books = isAuthorName ? authorBooks : getBooks(data.books);

    return books
        // Complete books first. The rest of the order stays the same
        .sort((a, b) => Number(isComplete(b)) - Number(isComplete(a)))
        .slice(0, MAX_RESULTS)
        .map((book) => ({
            externalId: book.id,
            title: book.title,
            author: getAuthor(book),
            year: book.release_year ?? null,
            pageCount: book.pages || null, // 0 also means "we don't know"
            coverUrl: book.image?.url ?? null,
        }));
}
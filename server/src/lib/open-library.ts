// Finds books on Open Library, a free online library catalogue

const FIELDS = "key,title,author_name,first_publish_year,cover_i,number_of_pages_median";

// The part of Open Library's answer that we use
interface OpenLibraryBook {
    key: string; // "/works/OL66554W"
    title: string;
    author_name?: string[];
    first_publish_year?: number;
    cover_i?: number;
    number_of_pages_median?: number;
}

function sendRequest(url: string) {
    return fetch(url, {
        // Open Library asks apps to say who they are
        headers: { "User-Agent": "HighlightClub (https://github.com/umaygokturk532/bookclub)" },
        // Give up after 8 seconds
        signal: AbortSignal.timeout(8000),
    });
}

async function askOpenLibrary(query: string, limit: number) {
    const params = new URLSearchParams({ q: query, fields: FIELDS, limit: String(limit) });
    const url = `https://openlibrary.org/search.json?${params}`;

    // Open Library is sometimes slow or busy. If it fails, wait a second and try once more
    let res = await sendRequest(url).catch(() => null);
    if (!res?.ok) {
        await new Promise((resolve) => setTimeout(resolve, 1000));
        res = await sendRequest(url);
    }

    if (!res.ok) {
        throw new Error(`Open Library answered with ${res.status}`);
    }

    const data = (await res.json()) as { docs: OpenLibraryBook[] };

    return data.docs.map((book) => ({
        externalId: book.key.replace("/works/", ""),
        title: book.title,
        author: book.author_name?.[0] ?? "Unknown author",
        year: book.first_publish_year ?? null,
        pageCount: book.number_of_pages_median || null, // 0 also means "we don't know"
        coverUrl: book.cover_i
            ? `https://covers.openlibrary.org/b/id/${book.cover_i}-L.jpg`
            : null,
    }));
}

export function searchBooks(query: string) {
    return askOpenLibrary(query, 12);
}

// Gives back undefined if there's no book with this ID
export async function findBook(externalId: string) {
    const books = await askOpenLibrary(`key:/works/${externalId}`, 1);
    return books.at(0);
}
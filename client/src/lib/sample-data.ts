import type { ShelfBook } from "@/types/book";
import type { ReadingGoals } from "@/types/goal";

// Temporary books so we can see the design. We'll delete this file later.
// The covers come from Open Library. coverId is the number of the cover there.
function sampleBook(
    title: string,
    author: string,
    pageCount: number,
    coverId: number | null
): ShelfBook {
    return {
        id: title,
        title,
        author,
        pageCount,
        coverUrl: coverId ? `https://covers.openlibrary.org/b/id/${coverId}-L.jpg` : null,
    };
}

export const sampleToRead = [
    sampleBook("Middlemarch", "George Eliot", 783, null),
    sampleBook("Moby-Dick", "Herman Melville", 450, 10544254),
    sampleBook("The Time Machine", "H. G. Wells", 120, 9009316),
    sampleBook("Little Women", "Louisa May Alcott", 416, 8775559),
    sampleBook("Persuasion", "Jane Austen", 267, 12824691),
];

export const sampleReading = [
    sampleBook("Frankenstein", "Mary Shelley", 240, 12356249),
    sampleBook("Dracula", "Bram Stoker", 384, 12216503),
];

export const sampleFinished = [
    sampleBook("Emma", "Jane Austen", 512, 15265916),
    sampleBook("Pride and Prejudice", "Jane Austen", 435, 12645114),
    sampleBook("The Secret Garden", "Frances Hodgson Burnett", 256, 12622062),
    sampleBook("Treasure Island", "Robert Louis Stevenson", 250, 13859660),
    sampleBook("Wuthering Heights", "Emily Brontë", 318, 12818862),
    sampleBook("The Odyssey", "Homer", 374, null),
    sampleBook("Dubliners", "James Joyce", 240, 8216412),
    sampleBook("Jane Eyre", "Charlotte Brontë", 484, 8235363),
    sampleBook("Great Expectations", "Charles Dickens", 482, 13322313),
    sampleBook("Walden", "Henry David Thoreau", 352, null),
    sampleBook("Villette", "Charlotte Brontë", 573, null),
    sampleBook("Ulysses", "James Joyce", 730, null),
    sampleBook("The Strange Case of Dr Jekyll and Mr Hyde", "Robert Louis Stevenson", 144, null),
];





export const sampleGoals: ReadingGoals = {
    pages: {
        week: { target: 200, values: [32, 18, 41, 0, 51, null, null] },
        month: { target: 450, values: [80, 64, 85, 142] },
        year: {
            target: 4000,
            values: [210, 180, 260, 190, 240, 300, 320, 280, 250, 230, 270, 371],
        },
    },
    books: {
        week: { target: null, values: [0, 0, 1, 0, 0, null, null] },
        month: { target: 1, values: [0, 0, 0, 1] },
        year: { target: 12, values: [1, 0, 1, 0, 1, 1, 1, 0, 1, 1, 0, 1] },
    },
};
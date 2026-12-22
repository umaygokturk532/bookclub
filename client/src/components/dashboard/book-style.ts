import type { ShelfBook } from "@/types/book";

const colors = [
    "#2F4A46",
    "#6E2430",
    "#24445F",
    "#4A3A66",
    "#7A4A1E",
    "#3E5F45",
    "#8A3F55",
];

// Turns a title into a number, so a book always gets the same colour and height
function getTitleNumber(title: string) {
    let total = 0;
    for (const letter of title) {
        total = (total * 31 + letter.charCodeAt(0)) % 1000;
    }
    return total;
}

// thickness and height are percentages of the shelf's width
export function getBookStyle(book: ShelfBook) {
    const number = getTitleNumber(book.title);
    const pages = book.pageCount ?? 300;

    return {
        color: colors[number % colors.length],
        thickness: Math.min(15, Math.max(8, 6 + pages / 90)),
        height: 43 + (number % 10),
    };
}
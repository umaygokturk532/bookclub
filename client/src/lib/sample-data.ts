import type { ReadingGoals } from "@/types/goal";

// A temporary goal so we can see the design. We'll delete this file later.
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
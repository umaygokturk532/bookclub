// Checks for what people type when they plan a meeting or a poll

const MAX_LOCATION_LENGTH = 200;
// A meeting can be planned at most 2 years ahead
const MAX_AHEAD_MS = 2 * 365 * 24 * 60 * 60 * 1000;

// Checks the date and time. Gives back an error, or the date
export function readStartsAt(value: unknown) {
    const startsAt = new Date(typeof value === "string" ? value : NaN);
    if (Number.isNaN(startsAt.getTime())) return { error: "Pick a date and a time." };
    if (startsAt.getTime() <= Date.now()) return { error: "Pick a time in the future." };
    if (startsAt.getTime() > Date.now() + MAX_AHEAD_MS) return { error: "Pick a date within the next 2 years." };
    return { startsAt };
}

// Checks the place or link. Empty is fine. Gives back an error, or the trimmed text (or null)
export function readLocation(value: unknown) {
    if (value == null || value === "") return { location: null };
    if (typeof value !== "string") return { error: "The place must be text." };
    if (value.trim().length > MAX_LOCATION_LENGTH) {
        return { error: `Keep the place to ${MAX_LOCATION_LENGTH} characters or less.` };
    }
    return { location: value.trim() || null };
}

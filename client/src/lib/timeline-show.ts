// The timing of the "show" on the progress bar: the filled part moves, and every bubble pops
// the moment the filled part reaches it

// How long the filled part takes to move
export const FILL_MS = 1200;
// How long one pop takes, from swelling to the last drop
export const POP_MS = 600;
// When the bubble bursts, after it starts to swell. The line drops at the same moment
export const BURST_AT_MS = 250;
// At least this long between two pops
const POP_GAP_MS = 120;
// The whole show never takes longer than about this
const MAX_SHOW_MS = 3000;

// Starts slowly, speeds up, and ends slowly. t and the answer go from 0 to 1
export function easeInOut(t: number) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

// The other way round: when does the eased movement reach this point? Found by halving the
// range again and again, which is exact enough after 20 steps
function timeToReach(share: number) {
    let low = 0;
    let high = 1;
    for (let step = 0; step < 20; step++) {
        const middle = (low + high) / 2;
        if (easeInOut(middle) < share) low = middle;
        else high = middle;
    }
    return high;
}

// When the filled part reaches each bubble (the moment it bursts), in milliseconds after the show starts. from and to are the filled
// percents, positions are the bubbles' percents. Pops come one after the other, at least
// 0.12 seconds apart, and the last one ends before about 3 seconds
export function getPopTimes(from: number, to: number, positions: number[]) {
    const latest = MAX_SHOW_MS - POP_MS;
    const reached = positions.map((position) => {
        const share = to === from ? 1 : Math.min(1, Math.max(0, (position - from) / (to - from)));
        return timeToReach(share) * FILL_MS;
    });

    // In the order they're reached. With many bubbles the gap gets smaller, so it still fits
    const order = reached.map((time, index) => ({ time, index })).sort((a, b) => a.time - b.time);
    const gap = order.length > 1 ? Math.min(POP_GAP_MS, (latest - order[0].time) / (order.length - 1)) : 0;

    const times = new Array<number>(positions.length);
    let previous = -Infinity;
    for (const { time, index } of order) {
        const at = Math.min(latest, Math.max(time, previous + gap));
        times[index] = at;
        previous = at;
    }
    return times;
}

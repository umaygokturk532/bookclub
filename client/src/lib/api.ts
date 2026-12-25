// Sends a request to our server and gives back the JSON.
// Throws an Error with a message we can show if something goes wrong.
export async function apiRequest<T>(path: string, method = "GET", body?: unknown): Promise<T> {
    const res = await fetch(`/api${path}`, {
        method,
        headers: body ? { "Content-Type": "application/json" } : undefined,
        body: body ? JSON.stringify(body) : undefined,
    }).catch(() => {
        throw new Error("We couldn't reach the server. Check your internet connection.");
    });

    // If the reply isn't JSON (for example, the server is down), use null
    const data = await res.json().catch(() => null);

    if (!res.ok) {
        throw new Error(data?.error ?? "Something went wrong. Please try again.");
    }
    return data as T;
}
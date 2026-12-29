// An error from our server, with its status code. 404 can mean an older server without that route
export class ApiError extends Error {
    status: number;
    constructor(message: string, status: number) {
        super(message);
        this.status = status;
    }
}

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
        throw new ApiError(data?.error ?? "Something went wrong. Please try again.", res.status);
    }
    return data as T;
}
import { Link } from "react-router";

function NotFoundPage() {
    return (
        <div className="mx-auto max-w-md px-6 py-20 text-center">
            <h1 className="mb-4 text-5xl font-bold">404</h1>
            <p className="mb-8 text-stone-600">This page doesn't exist.</p>
            <Link to="/" className="font-medium text-amber-700 hover:underline">
                ← Back home
            </Link>
        </div>
    );
}

export default NotFoundPage;
import { Link } from "react-router";

function LoginPage() {
    return (
        <div className="mx-auto max-w-md px-6 py-20">
            <h1 className="mb-2 text-3xl font-bold">Log in</h1>
            <p className="mb-8 text-stone-600">The login form will go here (Step 5).</p>
            <p className="text-sm text-stone-600">
                Don't have an account?{" "}
                <Link to="/signup" className="font-medium text-amber-700 hover:underline">
                    Sign up
                </Link>
            </p>
        </div>
    );
}

export default LoginPage;
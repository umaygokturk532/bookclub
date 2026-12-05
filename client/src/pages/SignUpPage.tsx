import { Link } from "react-router";

function SignUpPage() {
    return (
        <div className="mx-auto max-w-md px-6 py-20">
            <h1 className="mb-2 text-3xl font-bold">Create your account</h1>
            <p className="mb-8 text-stone-600">The sign-up form will go here (Step 5).</p>
            <p className="text-sm text-stone-600">
                Already have an account?{" "}
                <Link to="/login" className="font-medium text-amber-700 hover:underline">
                    Log in
                </Link>
            </p>
        </div>
    );
}

export default SignUpPage;
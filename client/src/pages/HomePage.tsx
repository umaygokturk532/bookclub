import { Link } from "react-router";
import FeatureCard from "@/components/FeatureCard";

// Example highlights shown in the preview. Quotes are from Pride and Prejudice (public domain).
const sampleHighlights = [
    {
        quote: "I could easily forgive his pride, if he had not mortified mine.",
        chapter: "Chapter 5",
        reader: "Maya",
        comment: "Elizabeth is already my favourite.",
        color: "bg-[#FFE38F]",
    },
    {
        quote: "My good opinion once lost is lost for ever.",
        chapter: "Chapter 11",
        reader: "Leo",
        comment: "He says this like it's a good thing!",
        color: "bg-[#F6B8CB]",
    },
];

const importSteps = [
    {
        title: "Highlight as you read",
        text: "Mark the lines you love on your Kindle, Kobo, or other e-reader, just like you do now.",
    },
    {
        title: "Import your highlights",
        text: "Bring in the highlights and notes saved on your device. No retyping.",
    },
    {
        title: "Share the ones you choose",
        text: "Pick what your club sees, then talk about it. Everything else stays private.",
    },
];

const features = [
    {
        icon: "👥",
        title: "Book clubs",
        description: "Create a club, invite friends with a code, and read several books at once if you like.",
    },
    {
        icon: "📈",
        title: "Reading progress",
        description: "Update your chapter or page and see where everyone else is.",
    },
    {
        icon: "💬",
        title: "Chapter discussions",
        description: "Leave comments on a specific chapter or page, with threaded replies.",
    },
    {
        icon: "🗨️",
        title: "Book chat",
        description: "Every book gets its own chat for everything else.",
    },
    {
        icon: "🔖",
        title: "Bookmarks",
        description: "Save pages and notes from the book you're reading so you can find them later.",
    },
    {
        icon: "📅",
        title: "Meetups",
        description: "Plan your next meeting and see who's coming.",
    },
];

const steps = [
    { number: "1", title: "Create an account", text: "Sign up for free with your email or Google." },
    { number: "2", title: "Start or join a club", text: "Create your own or join one with an invite code." },
    { number: "3", title: "Read together", text: "Pick a book, share your progress, and talk about every chapter." },
];

function HomePage() {
    return (
        <div>
            {/* Hero: the logo is the first thing people see */}
            <section className="mx-auto flex max-w-6xl flex-col items-center px-6 py-16 text-center md:py-20">
                <h1>
                    <img
                        src="/main_logo.svg"
                        alt="Highlight Club"
                        width={403}
                        height={238}
                        className="h-auto w-72 sm:w-96 md:w-[28rem] dark:hidden"
                    />
                    <img
                        src="/main_logo_dark.svg"
                        alt="Highlight Club"
                        width={403}
                        height={238}
                        className="hidden h-auto w-72 sm:w-96 md:w-[28rem] dark:block"
                    />
                </h1>

                <p className="mt-10 font-serif text-2xl font-semibold md:text-3xl">
                    Share your highlights with your book club.
                </p>
                <p className="mt-4 max-w-xl text-lg text-muted-foreground">
                    Read together, keep track of where everyone is, and talk about the lines
                    that stayed with you.
                </p>

                <div className="mt-8 flex flex-wrap justify-center gap-4">
                    <Link
                        to="/signup"
                        className="rounded-lg bg-primary px-6 py-3 font-medium text-primary-foreground shadow-sm hover:bg-primary/90"
                    >
                        Get started for free
                    </Link>
                    <Link
                        to="/login"
                        className="rounded-lg border border-border bg-card px-6 py-3 font-medium hover:bg-accent hover:text-accent-foreground"
                    >
                        Log in
                    </Link>
                </div>
            </section>

            {/* E-reader highlights: the signature feature */}
            <section className="border-y border-border bg-card py-16 md:py-20">
                <div className="mx-auto grid max-w-6xl items-center gap-12 px-6 md:grid-cols-2">
                    <div>
                        <span className="inline-block rounded-full bg-secondary px-3 py-1 text-xs font-medium text-secondary-foreground">
                            Coming soon
                        </span>
                        <h2 className="mt-4 font-serif text-3xl font-bold">
                            Bring the highlights from your{" "}
                            <span className="whitespace-nowrap">e-reader</span>
                        </h2>
                        <p className="mt-3 text-muted-foreground">
                            The best lines shouldn't stay stuck on your device. Import them and
                            read them side by side with your club's.
                        </p>

                        <ol className="mt-8 flex flex-col gap-6">
                            {importSteps.map((step, index) => (
                                <li key={step.title} className="flex gap-4">
                                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-secondary font-serif font-bold text-secondary-foreground">
                                        {index + 1}
                                    </span>
                                    <div>
                                        <h3 className="font-semibold">{step.title}</h3>
                                        <p className="mt-1 text-sm text-muted-foreground">{step.text}</p>
                                    </div>
                                </li>
                            ))}
                        </ol>
                    </div>

                    {/* Preview of shared highlights */}
                    <div className="rounded-xl border border-border bg-background p-6 shadow-sm">
                        <p className="font-serif text-lg font-semibold">Pride and Prejudice</p>
                        <p className="text-sm text-muted-foreground">Highlights from your club</p>

                        <div className="mt-6 flex flex-col gap-6">
                            {sampleHighlights.map((highlight) => (
                                <figure key={highlight.quote}>
                                    <blockquote className="font-serif text-lg leading-loose">
                                        <span
                                            className={`${highlight.color} box-decoration-clone rounded px-1.5 py-1 text-[#4A3F35]`}
                                        >
                                            {highlight.quote}
                                        </span>
                                    </blockquote>
                                    <figcaption className="mt-2 text-sm">
                                        <span className="font-medium">{highlight.reader}</span>
                                        <span className="text-muted-foreground"> · {highlight.chapter}</span>
                                        <p className="mt-1 text-muted-foreground">{highlight.comment}</p>
                                    </figcaption>
                                </figure>
                            ))}
                        </div>
                    </div>
                </div>
            </section>

            {/* Features */}
            <section className="mx-auto max-w-6xl px-6 py-16 md:py-20">
                <h2 className="mb-10 text-center font-serif text-3xl font-bold">
                    Everything your club needs
                </h2>
                <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                    {features.map((feature) => (
                        <FeatureCard
                            key={feature.title}
                            icon={feature.icon}
                            title={feature.title}
                            description={feature.description}
                        />
                    ))}
                </div>
            </section>

            {/* How it works */}
            <section className="border-y border-border bg-card py-16">
                <div className="mx-auto max-w-4xl px-6">
                    <h2 className="mb-10 text-center font-serif text-3xl font-bold">How it works</h2>
                    <div className="grid gap-8 md:grid-cols-3">
                        {steps.map((step) => (
                            <div key={step.number} className="text-center">
                                <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-secondary font-serif text-xl font-bold text-secondary-foreground">
                                    {step.number}
                                </div>
                                <h3 className="mb-2 font-semibold">{step.title}</h3>
                                <p className="text-sm text-muted-foreground">{step.text}</p>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* Final call to action */}
            <section className="mx-auto max-w-6xl px-6 py-20 text-center">
                <h2 className="mb-6 font-serif text-3xl font-bold">Ready to start your club?</h2>
                <Link
                    to="/signup"
                    className="inline-block rounded-lg bg-primary px-6 py-3 font-medium text-primary-foreground shadow-sm hover:bg-primary/90"
                >
                    Create your account
                </Link>
            </section>
        </div>
    );
}

export default HomePage;
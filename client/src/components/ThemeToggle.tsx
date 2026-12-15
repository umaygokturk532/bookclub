import { useState } from "react";
import { Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";

function ThemeToggle() {
    // Start with whatever the script in index.html already set
    const [isDark, setIsDark] = useState(() =>
        document.documentElement.classList.contains("dark")
    );

    function toggleTheme() {
        const next = !isDark;
        document.documentElement.classList.toggle("dark", next);
        try {
            localStorage.setItem("theme", next ? "dark" : "light");
        } catch {
            // storage can be blocked (e.g. private mode), so the toggle still works for this visit
        }
        setIsDark(next);
    }

    return (
        <Button
            variant="ghost"
            size="icon"
            onClick={toggleTheme}
            aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
        >
            {isDark ? <Sun /> : <Moon />}
        </Button>
    );
}

export default ThemeToggle;
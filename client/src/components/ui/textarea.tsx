import type { ComponentProps } from "react";

function Textarea(props: ComponentProps<"textarea">) {
    return (
        <textarea
            className="min-h-24 w-full resize-none rounded-lg border border-input bg-transparent px-2.5 py-2 text-base transition-colors outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm dark:bg-input/30"
            {...props}
        />
    );
}

export { Textarea };
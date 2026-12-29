import type { ComponentProps } from "react";
import { cn } from "cn";

// cn merges a className from outside with ours, so it only changes what it names
function Textarea({ className, ...props }: ComponentProps<"textarea">) {
    return (
        <textarea
            className={cn(
                "min-h-24 w-full resize-none rounded-lg border border-input bg-transparent px-2.5 py-2 text-base transition-colors outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm dark:bg-input/30",
                className
            )}
            {...props}
        />
    );
}

export { Textarea };

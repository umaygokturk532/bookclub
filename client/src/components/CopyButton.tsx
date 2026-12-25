import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";

interface CopyButtonProps {
    text: string;
    label: string;
    className?: string;
}

function CopyButton({ text, label, className }: CopyButtonProps) {
    const [copied, setCopied] = useState(false);

    async function handleCopy() {
        try {
            await navigator.clipboard.writeText(text);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch {
            // The browser blocked copying. There's nothing we can do here
        }
    }

    return (
        <Button type="button" size="lg" variant="outline" className={className} onClick={handleCopy}>
            {copied ? <Check /> : <Copy />}
            {copied ? "Copied!" : label}
        </Button>
    );
}

export default CopyButton;
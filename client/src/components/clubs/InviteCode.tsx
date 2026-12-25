import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";

interface InviteCodeProps {
    code: string;
}

function InviteCode({ code }: InviteCodeProps) {
    const [copied, setCopied] = useState(false);

    async function handleCopy() {
        try {
            await navigator.clipboard.writeText(code);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch {
            // Copying was blocked. The code is still on the screen, so you can select it
        }
    }

    return (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-secondary/50 py-2 pr-2 pl-4">
            <span className="font-mono text-lg font-bold tracking-widest select-all">{code}</span>
            <Button type="button" size="lg" variant="outline" onClick={handleCopy}>
                {copied ? <Check /> : <Copy />}
                {copied ? "Copied!" : "Copy"}
            </Button>
        </div>
    );
}

export default InviteCode;
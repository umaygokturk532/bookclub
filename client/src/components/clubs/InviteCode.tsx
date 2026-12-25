import CopyButton from "@/components/CopyButton";

interface InviteCodeProps {
    code: string;
}

function InviteCode({ code }: InviteCodeProps) {
    // window.location.origin is localhost on your computer and the real address on the live site
    const link = `${window.location.origin}/join/${code}`;

    return (
        <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-secondary/50 py-2 pr-2 pl-4">
                <span className="font-mono text-lg font-bold tracking-widest select-all">
                    {code}
                </span>
                <CopyButton text={code} label="Copy" />
            </div>
            <CopyButton text={link} label="Copy invite link" className="w-full" />
        </div>
    );
}

export default InviteCode;
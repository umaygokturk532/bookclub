import { useEffect, useId, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";

interface ModalProps {
    title: string;
    description?: string;
    // Changes the title's size, for example for a big celebration title
    titleClassName?: string;
    // Changes the box's width, for example for the big "My meetings" calendar
    sizeClassName?: string;
    // Runs before Escape, the X or a click outside closes it. Give back false to keep it open,
    // for example to ask first about unsaved changes
    beforeClose?: () => boolean;
    onClose: () => void;
    children: ReactNode;
}

function Modal({
    title,
    description,
    titleClassName = "text-xl",
    sizeClassName = "w-[calc(100%-2rem)] max-w-md",
    beforeClose,
    onClose,
    children,
}: ModalProps) {
    const dialogRef = useRef<HTMLDialogElement>(null);
    const titleId = useId();

    useEffect(() => {
        const dialog = dialogRef.current!;
        dialog.showModal();
        return () => dialog.close();
    }, []);

    return (
        <dialog
            ref={dialogRef}
            aria-labelledby={titleId}
            className={`m-auto rounded-xl border border-border bg-card text-card-foreground shadow-2xl backdrop:bg-black/50 ${sizeClassName}`}
            onCancel={(event) => {
                // The Escape key
                if (beforeClose && !beforeClose()) event.preventDefault();
            }}
            onClose={(event) => {
                // Runs after the Escape key or dialog.close()
                if (!event.currentTarget.open) onClose();
            }}
            onMouseDown={(event) => {
                // A click on the dark area around the box
                if (event.target === event.currentTarget && (!beforeClose || beforeClose())) {
                    event.currentTarget.close();
                }
            }}
        >
            <div className="p-6">
                <h2 id={titleId} className={`pr-8 font-serif font-bold ${titleClassName}`}>
                    {title}
                </h2>
                {description && (
                    <p className="mt-1 text-sm text-muted-foreground">{description}</p>
                )}
                <div className="mt-5">{children}</div>

                {/* Last in the code, so the first input gets the focus instead */}
                <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="absolute top-4 right-4"
                    aria-label="Close"
                    onClick={() => {
                        if (!beforeClose || beforeClose()) dialogRef.current?.close();
                    }}
                >
                    <X />
                </Button>
            </div>
        </dialog>
    );
}

export default Modal;
import { useState } from "react";
import Modal from "@/components/Modal";
import { Button } from "@/components/ui/button";

interface ConfirmModalProps {
    title: string;
    description: string;
    confirmLabel: string;
    onConfirm: () => Promise<void>;
    onClose: () => void;
}

function ConfirmModal({ title, description, confirmLabel, onConfirm, onClose }: ConfirmModalProps) {
    const [error, setError] = useState("");
    const [working, setWorking] = useState(false);

    async function handleConfirm() {
        setError("");
        setWorking(true);

        try {
            await onConfirm();
        } catch (err) {
            setError((err as Error).message);
            setWorking(false);
        }
    }

    return (
        <Modal title={title} description={description} onClose={onClose}>
            {error && <p className="mb-4 text-sm text-destructive">{error}</p>}
            <div className="flex justify-end gap-2">
                <Button size="lg" variant="ghost" onClick={onClose}>Cancel</Button>
                <Button size="lg" variant="destructive" disabled={working} onClick={handleConfirm}>
                    {confirmLabel}
                </Button>
            </div>
        </Modal>
    );
}

export default ConfirmModal;
import { useState, type FormEvent } from "react";
import Modal from "@/components/Modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { GoalPeriod, GoalUnit } from "@/types/goal";

const MAX_TARGET = 100000;

interface GoalModalProps {
    unit: GoalUnit;
    period: GoalPeriod;
    // null means there's no goal yet
    target: number | null;
    // Gets null to remove the goal
    onSave: (target: number | null) => Promise<void>;
    onClose: () => void;
}

function GoalModal({ unit, period, target, onSave, onClose }: GoalModalProps) {
    // Inputs always hold text, so we turn it into a number when you save
    const [value, setValue] = useState(target ? String(target) : "");
    const [error, setError] = useState("");
    const [saving, setSaving] = useState(false);

    // Saving and removing both wait for the server and show its error
    async function send(newTarget: number | null) {
        setSaving(true);
        try {
            await onSave(newTarget);
        } catch (err) {
            setError((err as Error).message);
            setSaving(false);
        }
    }

    function handleSubmit(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        setError("");

        // Number("abc") is NaN, and isInteger says no to that
        const number = Number(value);

        if (!value.trim()) {
            setError(`Type how many ${unit} you want to read.`);
            return;
        }
        if (!Number.isInteger(number) || number < 1 || number > MAX_TARGET) {
            setError("Type a whole number from 1 to 100,000.");
            return;
        }

        send(number);
    }

    return (
        <Modal title={target ? "Edit goal" : "Set a goal"} onClose={onClose}>
            <form onSubmit={handleSubmit} className="flex flex-col gap-2">
                <Label htmlFor="goal-target">
                    How many {unit} do you want to read each {period}?
                </Label>
                <Input
                    id="goal-target"
                    value={value}
                    onChange={(e) => setValue(e.target.value)}
                    inputMode="numeric"
                    autoComplete="off"
                    className="h-9"
                />
                {error && <p className="text-sm text-destructive">{error}</p>}

                <div className="mt-4 flex flex-wrap justify-end gap-3">
                    {target && (
                        <Button
                            type="button"
                            size="lg"
                            variant="outline"
                            disabled={saving}
                            onClick={() => {
                                setError("");
                                send(null);
                            }}
                        >
                            Remove goal
                        </Button>
                    )}
                    <Button type="submit" size="lg" disabled={saving}>
                        {saving ? "Saving..." : "Save"}
                    </Button>
                </div>
            </form>
        </Modal>
    );
}

export default GoalModal;

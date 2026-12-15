import { passwordRules } from "@/lib/password-rules";

interface PasswordChecklistProps {
    password: string;
}

function PasswordChecklist({ password }: PasswordChecklistProps) {
    return (
        <ul className="flex flex-col gap-1 text-xs">
            {passwordRules.map((rule) => {
                const passed = rule.test(password);
                return (
                    <li
                        key={rule.label}
                        className={passed ? "text-green-600 dark:text-green-500" : "text-muted-foreground"}
                    >
                        {passed ? "✓" : "○"} {rule.label}
                    </li>
                );
            })}
        </ul>
    );
}

export default PasswordChecklist;
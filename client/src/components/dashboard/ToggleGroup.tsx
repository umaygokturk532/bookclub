interface ToggleGroupProps<T extends string> {
    label: string;
    options: T[];
    value: T;
    onChange: (value: T) => void;
}

function ToggleGroup<T extends string>({ label, options, value, onChange }: ToggleGroupProps<T>) {
    return (
        <div role="group" aria-label={label} className="flex rounded-xl bg-secondary p-1">
            {options.map((option) => (
                <button
                    key={option}
                    type="button"
                    aria-pressed={option === value}
                    onClick={() => onChange(option)}
                    className={`cursor-pointer rounded-lg px-3 py-2 text-sm font-semibold capitalize sm:px-3.5 ${option === value
                        ? "bg-card text-card-foreground shadow-sm dark:bg-primary dark:text-primary-foreground"
                        : "text-secondary-foreground hover:bg-card/50"
                        }`}
                >
                    {option}
                </button>
            ))}
        </div>
    );
}

export default ToggleGroup;
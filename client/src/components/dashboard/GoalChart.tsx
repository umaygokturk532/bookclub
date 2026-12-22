import type { GoalPeriod } from "@/types/goal";

const BAR_AREA_HEIGHT = 120;

const barLabels: Record<GoalPeriod, string[]> = {
    week: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
    month: ["Week 1", "Week 2", "Week 3", "Week 4", "Week 5"],
    year: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
};

interface GoalChartProps {
    period: GoalPeriod;
    values: (number | null)[];
}

function GoalChart({ period, values }: GoalChartProps) {
    // "|| 1" avoids dividing by zero when nothing has been read yet
    const highest = Math.max(...values.map((value) => value ?? 0)) || 1;
    // The current day, week or month is the last one that isn't null
    const current = values.findLastIndex((value) => value !== null);

    return (
        <ol className="flex items-end gap-1 sm:gap-2">
            {values.map((value, index) => (
                <li key={index} className="flex min-w-0 flex-1 flex-col items-center gap-1.5">
                    <span className="text-[10px] font-semibold sm:text-xs">{value}</span>
                    <span
                        className={`w-full max-w-10 rounded-t-md transition-[height] duration-500 ${index === current ? "bg-primary" : "bg-primary/35"
                            }`}
                        style={{
                            height: Math.max(3, ((value ?? 0) / highest) * BAR_AREA_HEIGHT),
                        }}
                    />
                    <span className="text-[10px] whitespace-nowrap text-muted-foreground sm:text-[11px]">
                        {barLabels[period][index]}
                    </span>
                </li>
            ))}
        </ol>
    );
}

export default GoalChart;
import { useState, type ReactNode } from "react";
import { Link } from "react-router";
import { ArrowLeft, CalendarSearch } from "lucide-react";
import Modal from "@/components/Modal";
import MeetingList from "@/components/calendar/MeetingList";
import MeetingPanel, { type PanelFrame } from "@/components/calendar/MeetingPanel";
import MonthCalendar from "@/components/calendar/MonthCalendar";
import PlanPanel from "@/components/calendar/PlanPanel";
import DashboardSection from "@/components/dashboard/DashboardSection";
import { Button, buttonVariants } from "@/components/ui/button";
import { dayKey } from "@/lib/calendar";
import { formatMeetingTime } from "@/lib/meetings";
import { useCalendar } from "@/lib/use-calendar";
import type { CalendarMeeting } from "@/types/meeting";

// What's open over the calendar: one meeting, or the form to plan one
type Open = { kind: "meeting"; meeting: CalendarMeeting } | { kind: "plan"; day?: Date } | null;

interface CalendarViewProps {
    // The club's page: only that club's meetings. Leave out for "My meetings"
    clubId?: string;
    // "My meetings" is already a pop-up, so meetings and forms open in its place
    // instead of in another one. onLeave closes it, for "Go to the book"
    inPopup?: boolean;
    onLeave?: () => void;
}

// The calendar with the list next to it (or under it on phones), used on the club's page
// and in "My meetings"
function CalendarView({ clubId, inPopup = false, onLeave }: CalendarViewProps) {
    const calendar = useCalendar(clubId);
    const [selected, setSelected] = useState<Date | null>(null);
    const [open, setOpen] = useState<Open>(null);
    const showClub = !clubId;

    // An older server doesn't have the calendar: the club's page leaves it out
    if (calendar.unsupported && !inPopup) return null;

    const selectedKey = selected ? dayKey(selected) : null;
    const dayMeetings = (calendar.meetings ?? []).filter((m) => dayKey(new Date(m.startsAt)) === selectedKey);
    const close = () => setOpen(null);

    // In "My meetings", a meeting or form replaces the calendar, with a way back.
    // On the club's page it opens in a Modal
    const frame: PanelFrame = inPopup
        ? (title, body) => (
              <div>
                  <Button variant="ghost" size="sm" className="-ml-2 mb-2" onClick={close}>
                      <ArrowLeft aria-hidden="true" />
                      Back to the calendar
                  </Button>
                  <h3 className="mb-4 font-serif text-xl font-bold">{title}</h3>
                  {body}
              </div>
          )
        : (title, body) => (
              <Modal title={title} onClose={close}>
                  {body}
              </Modal>
          );

    const panel =
        open?.kind === "meeting" ? (
            <MeetingPanel
                key={open.meeting.id}
                meeting={open.meeting}
                others={[...(calendar.meetings ?? []), ...(calendar.upcoming ?? [])]}
                frame={frame}
                onClose={close}
                // "Go to the book" leaves the pop-up too
                onGoToBook={onLeave}
            />
        ) : open?.kind === "plan" ? (
            <PlanPanel clubId={clubId} day={open.day} frame={frame} onClose={close} canPoll={calendar.canPoll} />
        ) : null;

    // In the pop-up, the panel takes the calendar's place
    if (inPopup && panel) return panel;

    const planButton = (
        <Button size="lg" variant="outline" onClick={() => setOpen({ kind: "plan" })}>
            Plan a meeting
        </Button>
    );

    const content: ReactNode = (
        // Wide screens: the calendar takes about 2/3, the list stands next to it
        <div className={`grid gap-6 ${inPopup ? "md:grid-cols-[minmax(0,1fr)_260px]" : "lg:grid-cols-3"}`}>
            <div className={inPopup ? "min-w-0" : "min-w-0 lg:col-span-2"}>
                <MonthCalendar
                    month={calendar.month}
                    days={calendar.days}
                    meetings={calendar.meetings}
                    error={calendar.unsupported ? "We couldn't load your meetings." : calendar.error}
                    onRetry={calendar.reload}
                    showClub={showClub}
                    selectedKey={selectedKey}
                    onMonthChange={(month) => {
                        calendar.setMonth(month);
                        setSelected(null);
                    }}
                    onSelectDay={(day) => setSelected(selectedKey === dayKey(day) ? null : day)}
                    onOpenMeeting={(meeting) => setOpen({ kind: "meeting", meeting })}
                    onPlanDay={(day) => setOpen({ kind: "plan", day })}
                />
            </div>
            <div className="min-w-0">
                {/* Open "find a time" polls, above the list */}
                {calendar.polls.length > 0 && (
                    <ul className="mb-5 flex flex-col gap-2" aria-label="Finding a time">
                        {calendar.polls.map((poll) => (
                            <li key={poll.id} className="rounded-lg border border-border p-3">
                                <p className="flex items-center gap-1.5 text-xs font-semibold">
                                    <CalendarSearch className="h-3.5 w-3.5" aria-hidden="true" />
                                    Finding a time
                                </p>
                                <p className="mt-0.5 truncate text-sm font-medium">{poll.book.title}</p>
                                {showClub && <p className="truncate text-xs text-muted-foreground">{poll.club.name}</p>}
                                <Link
                                    to={`/clubs/${poll.club.id}/books/${poll.book.id}#find-a-time`}
                                    onClick={onLeave}
                                    className={`${buttonVariants({ size: "sm", variant: poll.youAnswered ? "outline" : "default" })} mt-2`}
                                >
                                    {poll.youAnswered ? "Change my answers" : "Say when you're free"}
                                </Link>
                            </li>
                        ))}
                    </ul>
                )}
                {selected ? (
                    <MeetingList
                        title={formatMeetingTime(selected.toISOString(), false)}
                        meetings={dayMeetings}
                        showClub={showClub}
                        emptyText="No meetings on this day."
                        onOpen={(meeting) => setOpen({ kind: "meeting", meeting })}
                    />
                ) : (
                    <MeetingList
                        title="Coming up"
                        meetings={calendar.upcoming}
                        showClub={showClub}
                        emptyText="No meetings yet. Plan one with your club."
                        onOpen={(meeting) => setOpen({ kind: "meeting", meeting })}
                    />
                )}
            </div>
        </div>
    );

    if (inPopup) {
        return (
            <div>
                <div className="mb-4 flex justify-end">{planButton}</div>
                {content}
            </div>
        );
    }

    return (
        <DashboardSection title="Meetings" action={planButton}>
            {content}
            {panel}
        </DashboardSection>
    );
}

export default CalendarView;

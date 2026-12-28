"use client";

import { useMemo, useRef, useState } from "react";
import { resolveActiveDay } from "@/lib/day-grid";
import { Icon } from "./card";
import { StepTitle } from "./step-title";
import { dayText, groupByDay, monthGrid, monthOf, monthsOf, monthText, shortMonth, stepMonth, timeText, dayKeyOf } from "./when";

export type Slot = { start: string; end: string };

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/**
 * The prospect's own timezone, read from the browser. Never defaulted to UTC — the
 * incumbents do exactly that when they cannot resolve a zone, and it is the documented
 * cause of people booking calls at 2am.
 */
export function detectZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

/** The line under the calendar: which timezone the times are in, and the switch to UTC. */
export function ZoneLine({ zone, setZone }: { zone: string; setZone: (zone: string) => void }) {
  return (
    <p className="zone">
      <Icon name="globe" />
      <span>Times shown in {zone.replace(/_/g, " ")}.</span>
      <button className="textlink" type="button" onClick={() => setZone(zone === "UTC" ? detectZone() : "UTC")}>
        {zone === "UTC" ? "Use my timezone" : "Show in UTC"}
      </button>
    </p>
  );
}

const describeDay = (list: Slot[], zone: string) =>
  `${list.length} ${list.length === 1 ? "time" : "times"} available on ${dayText(list[0].start, zone)}.`;

/** A month to pick a day from and, beside it, that day's times. */
export function Picker({
  title,
  arrived,
  slots,
  zone,
  now,
  day,
  onDay,
  onPick,
  busy = false,
  before,
  after,
}: {
  title: string;
  arrived: boolean;
  slots: Slot[];
  zone: string;
  now: string;
  /**
   * The day being looked at, by date and not by position: the list is rebuilt when the
   * timezone changes, and a position would then point at a different day. The page keeps it,
   * so that going back returns to the same day.
   */
  day: string | null;
  onDay: (key: string, announcement: string) => void;
  onPick: (slot: Slot) => void;
  busy?: boolean;
  before?: React.ReactNode;
  after?: React.ReactNode;
}) {
  // Grouped on the PROSPECT's dates, not the host's. Their Tuesday may be the host's Monday.
  const days = useMemo(() => groupByDay(slots, zone), [slots, zone]);
  const byKey = useMemo(() => new Map(days), [days]);
  const months = useMemo(() => monthsOf(days.map(([key]) => key)), [days]);
  const timesRef = useRef<HTMLDivElement>(null);
  // The month on show, once the visitor has chosen one. A change of timezone can leave it
  // with no times in it, and then the month of the chosen day is the sensible answer.
  const [turnedTo, setTurnedTo] = useState<string | null>(null);

  const active = days[resolveActiveDay(days, day)];
  if (!active) return null;
  const [activeKey, times] = active;
  const month = turnedTo && months.includes(turnedTo) ? turnedTo : monthOf(activeKey);
  const today = dayKeyOf(now, zone);
  // Room for the busiest day, three to a row on a phone, so that choosing a quieter one does
  // not shift the calendar under the visitor's finger.
  const rows = Math.ceil(Math.max(...days.map(([, list]) => list.length)) / 3);

  const choose = (key: string) => {
    const list = byKey.get(key)!;
    onDay(key, describeDay(list, zone));
  };
  const arrow = (by: 1 | -1) => {
    const to = stepMonth(months, month, by);
    return (
      <button
        className="round"
        type="button"
        disabled={!to || busy}
        aria-label={to ? `Show ${monthText(to)}` : by === 1 ? "No later months" : "No earlier months"}
        onClick={() => {
          if (!to) return;
          setTurnedTo(to);
          choose(days.find(([key]) => monthOf(key) === to)![0]);
        }}
      >
        <Icon name={by === 1 ? "next" : "prev"} />
      </button>
    );
  };

  return (
    <div className="picker">
      <div className="picker__calendar">
        {before}
        <StepTitle className="work__title" arrived={arrived}>{title}</StepTitle>
        <div className="month">
          {arrow(-1)}
          <div className="month__name">{monthText(month)}</div>
          {arrow(1)}
        </div>
        <div className="grid grid--names" aria-hidden="true">
          {WEEKDAYS.map((name) => <span key={name}>{name}</span>)}
        </div>
        <div className="grid" role="group" aria-label="Choose a day">
          {monthGrid(month).map((cell) => {
            const list = byKey.get(cell.key);
            const isToday = cell.key === today ? " is-today" : "";
            if (!list) {
              return (
                <span key={cell.key} className={`off${cell.inMonth ? "" : " off--outside"}${isToday}`} aria-hidden="true">
                  {cell.day}
                </span>
              );
            }
            return (
              <button
                key={cell.key}
                type="button"
                className={`day${isToday}`}
                aria-pressed={cell.key === activeKey}
                aria-label={`${dayText(list[0].start, zone)}, ${list.length} ${list.length === 1 ? "time" : "times"}`}
                disabled={busy}
                onClick={() => {
                  // A day at the edge can belong to the next month. Picking it should not
                  // turn the page under the visitor's finger.
                  setTurnedTo(month);
                  choose(cell.key);
                  // On a small phone the times can sit below the screen.
                  requestAnimationFrame(() => timesRef.current?.scrollIntoView({ block: "nearest" }));
                }}
              >
                {cell.day}
                {cell.inMonth ? null : <small>{shortMonth(cell.key)}</small>}
              </button>
            );
          })}
        </div>
        {after}
      </div>

      <div className="picker__times" ref={timesRef}>
        <h3 className="times__day">{dayText(times[0].start, zone)}</h3>
        <div className="times" role="group" aria-label="Choose a time" key={activeKey} style={{ "--rows": rows } as React.CSSProperties}>
          {times.map((slot) => (
            <button key={slot.start} type="button" className="time" disabled={busy} onClick={() => onPick(slot)}>
              <time dateTime={slot.start}>{timeText(slot.start, zone)}</time>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/** What both booking flows keep track of while someone is choosing. */
export function useChoosing() {
  const [zone, setZone] = useState(detectZone);
  const [day, setDay] = useState<string | null>(null);
  const [chosen, setChosen] = useState<Slot | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  // Sighted users watch the calendar give way to a form. Everyone else gets told.
  const [announcement, setAnnouncement] = useState("");
  // False until the first step has been left, so opening the page does not grab the focus.
  const [arrived, setArrived] = useState(false);

  return {
    zone,
    setZone,
    day,
    chosen,
    notice,
    announcement,
    arrived,
    pickDay(key: string, said: string) {
      setDay(key);
      setAnnouncement(said);
    },
    pick(slot: Slot, said: string) {
      setChosen(slot);
      setNotice(null);
      setAnnouncement(said);
      setArrived(true);
    },
    goBack: () => setChosen(null),
    clearNotice: () => setNotice(null),
    /** A failure the user has to act on: shown, and said out loud. */
    fail(message: string) {
      setNotice(message);
      setAnnouncement(message);
    },
  };
}

/**
 * Kept in the same place by every flow, whatever step it is on. A live region that appears
 * with its words already in it is not reliably read out; one that was there and changes is.
 */
export function Announcer({ children }: { children: string }) {
  return <p className="sr-only" role="status" aria-live="polite">{children}</p>;
}

export function Notice({ children }: { children: string | null }) {
  return children ? <div className="notice" role="alert">{children}</div> : null;
}

export function BackLink({ onClick, disabled, children }: { onClick: () => void; disabled?: boolean; children: string }) {
  return (
    <button className="backlink" type="button" onClick={onClick} disabled={disabled}>
      <Icon name="back" />
      {children}
    </button>
  );
}

/** The step after picking a time. The calendar gives way to it; the rest of the card stays put. */
export function DetailsForm({
  title,
  onSubmit,
  onBack,
  busy,
  notice,
  children,
}: {
  title: string;
  onSubmit: (e: React.FormEvent) => void;
  onBack: () => void;
  busy: boolean;
  notice: string | null;
  children: React.ReactNode;
}) {
  return (
    <form className="details" onSubmit={onSubmit}>
      <BackLink onClick={onBack} disabled={busy}>Pick another time</BackLink>
      <StepTitle className="work__title" arrived>{title}</StepTitle>
      <Notice>{notice}</Notice>
      {children}
    </form>
  );
}

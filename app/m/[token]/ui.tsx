"use client";

import { useState } from "react";
import { Icon, MessageCard, WideCard, type HeaderView } from "../../b/card";
import { Announcer, BackLink, Notice, Picker, type Slot } from "../../b/picker";

export function ManageFlow({
  token,
  header,
  start,
  end,
  tz,
  slots,
  now,
}: {
  token: string;
  header: HeaderView;
  start: string;
  end: string;
  tz: string;
  slots: Slot[];
  now: string;
}) {
  const [phase, setPhase] = useState<"view" | "pick" | "cancelled" | "moved">("view");
  const [current, setCurrent] = useState({ start, end });
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const [day, setDay] = useState<string | null>(null);
  // False until the first step has been left, so opening the page does not grab the focus.
  const [arrived, setArrived] = useState(false);

  const when = { ...current, zone: tz };

  function go(to: typeof phase) {
    setArrived(true);
    setPhase(to);
  }

  async function act(path: string, payload: object) {
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch(path, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, ...payload }),
      });
      const body = (await res.json().catch(() => ({}))) as { error?: string; start?: string; end?: string };
      if (!res.ok) {
        setNotice(body.error ?? "That did not work.");
        return null;
      }
      return body;
    } catch {
      setNotice("We could not reach the server. Please try again.");
      return null;
    } finally {
      setBusy(false);
    }
  }

  let content: React.ReactNode;

  if (phase === "cancelled") {
    content = (
      <MessageCard icon="check" title="Booking cancelled" arrived>
        The call has been removed from the calendar. Reply to the original email if you want to arrange another time.
      </MessageCard>
    );
  } else if (phase === "moved") {
    content = (
      <MessageCard icon="check" good title="Booking moved" arrived header={header} when={when}>
        The calendar invitation has been updated.
      </MessageCard>
    );
  } else if (phase === "pick") {
    const back = (
      <BackLink onClick={() => go("view")} disabled={busy}>Keep my existing time</BackLink>
    );
    const zoneLine = (
      <p className="zone">
        <Icon name="globe" />
        <span>Times shown in {tz.replace(/_/g, " ")}.</span>
      </p>
    );
    content = (
      <WideCard header={header} when={when} whenLabel="Booked for">
        <Notice>{notice}</Notice>
        {slots.length > 0 ? (
          <Picker
            before={back}
            title="Pick a new time"
            arrived
            slots={slots}
            zone={tz}
            now={now}
            day={day}
            onDay={(key, said) => {
              setDay(key);
              setAnnouncement(said);
            }}
            busy={busy}
            onPick={async (slot) => {
              const body = await act("/api/manage/reschedule", { start: slot.start });
              if (body?.start && body?.end) {
                setCurrent({ start: body.start, end: body.end });
                go("moved");
              }
            }}
            after={zoneLine}
          />
        ) : (
          <>
            {back}
            <p className="other">No other times are free at the moment.</p>
          </>
        )}
      </WideCard>
    );
  } else {
    content = (
      <MessageCard
        icon="calendar"
        title="Your booking"
        arrived={arrived}
        header={header}
        when={when}
        actions={
          <>
            <Notice>{notice}</Notice>
            <button className="btn" type="button" onClick={() => go("pick")} disabled={busy}>
              Reschedule
            </button>
            <button
              className="btn btn--quiet"
              type="button"
              disabled={busy}
              onClick={async () => {
                // No confirm dialog: the action is reversible by booking again, and an extra
                // modal on a phone is friction at the exact moment someone is trying to be
                // considerate enough to tell you they cannot make it.
                const body = await act("/api/manage/cancel", {});
                if (body) go("cancelled");
              }}
            >
              {busy ? "Working…" : "Cancel this booking"}
            </button>
          </>
        }
      />
    );
  }

  return (
    <>
      <Announcer>{announcement}</Announcer>
      {content}
    </>
  );
}

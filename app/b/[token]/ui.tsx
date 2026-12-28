"use client";

import { useState } from "react";
import { MessageCard, WideCard, type HeaderView } from "../card";
import { Announcer, DetailsForm, Notice, Picker, ZoneLine, useChoosing, type Slot } from "../picker";

export type { Slot };

export type Lead = { first: string | null; last: string | null; company: string | null; email: string };

/** The flow behind a link sent to one person. We know who they are, so they only confirm. */
export function BookingFlow({
  token,
  header,
  lead,
  slots,
  now,
}: {
  token: string;
  header: HeaderView;
  lead: Lead;
  slots: Slot[];
  now: string;
}) {
  const choosing = useChoosing();
  const { zone, chosen, notice, announcement, arrived, fail, goBack } = choosing;
  const [note, setNote] = useState("");
  const [done, setDone] = useState<Slot | null>(null);
  const [busy, setBusy] = useState(false);

  const leadName = [lead.first, lead.last].filter(Boolean).join(" ").trim();

  async function confirm(e: React.FormEvent) {
    e.preventDefault();
    if (!chosen) return;
    setBusy(true);
    choosing.clearNotice();
    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token,
          start: chosen.start,
          attendeeName: leadName || lead.email,
          attendeeEmail: lead.email,
          attendeeTz: zone,
          note: note.trim() || null,
        }),
      });

      if (res.status === 201) {
        setDone(chosen);
        return;
      }

      // A lost slot returns the prospect to the picker with the reason inline. Replacing the
      // page with an error would lose someone who was one tap from booking.
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      fail(body.error ?? "That did not work. Please try another time.");
      goBack();
    } catch {
      fail("We could not reach the server. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  let content: React.ReactNode;

  if (done) {
    content = <Booked header={header} slot={done} zone={zone} email={lead.email} arrived />;
  } else if (chosen) {
    content = (
      <WideCard header={header} when={{ ...chosen, zone }}>
        <DetailsForm title="Confirm your booking" onSubmit={confirm} onBack={goBack} busy={busy} notice={null}>
          <p className="who">
            Booking as <b>{leadName || lead.email}</b>
            {lead.company ? ` · ${lead.company}` : ""}
            <br />
            {lead.email}
          </p>
          <div className="field field--note">
            <label className="field__label" htmlFor="note">
              Anything useful to know before the call? <span className="field__optional">(optional)</span>
            </label>
            <textarea
              className="input"
              id="note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={2000}
              rows={3}
              placeholder="Roles you're hiring for, timescales, anything relevant."
            />
          </div>
          <button className="btn" type="submit" disabled={busy}>
            {busy ? "Confirming…" : "Confirm booking"}
          </button>
        </DetailsForm>
      </WideCard>
    );
  } else if (slots.length === 0) {
    content = (
      <MessageCard icon="calendar" title="No times available" header={header}>
        There&rsquo;s nothing free in the next couple of weeks. Reply to the email and we&rsquo;ll find a time directly.
      </MessageCard>
    );
  } else {
    content = (
      <WideCard header={header}>
        <Notice>{notice}</Notice>
        <Picker
          title="Choose a day and time"
          arrived={arrived}
          slots={slots}
          zone={zone}
          now={now}
          day={choosing.day}
          onDay={choosing.pickDay}
          onPick={(slot) => choosing.pick(slot, "Time selected. Confirm to finish booking.")}
          after={<ZoneLine zone={zone} setZone={choosing.setZone} />}
        />
      </WideCard>
    );
  }

  return (
    <>
      <Announcer>{announcement}</Announcer>
      {content}
    </>
  );
}

/** The terminal success state. Exported so it can be rendered on its own — otherwise the
 *  only way to see it is to complete a real booking, which is exactly the screen you least
 *  want to be looking at for the first time in production. */
export function Booked({
  header,
  slot,
  zone,
  email,
  arrived = false,
}: {
  header: HeaderView;
  slot: Slot;
  zone: string;
  email: string;
  arrived?: boolean;
}) {
  return (
    <MessageCard icon="check" good title="You’re booked in" arrived={arrived} header={header} when={{ ...slot, zone }}>
      A calendar invitation is on its way to {email}.
    </MessageCard>
  );
}

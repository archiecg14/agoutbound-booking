"use client";

import { useState } from "react";
import { MessageCard, WideCard, type HeaderView } from "../../../b/card";
import { Announcer, DetailsForm, Notice, Picker, ZoneLine, useChoosing, type Slot } from "../../../b/picker";
import { Booked } from "../../../b/[token]/ui";
import { dayText, timeText } from "../../../b/when";

/**
 * The public flow. Same two steps as the per-lead page, with one difference that matters:
 * there is no lead record, so the visitor types their own name and email.
 *
 * Kept to three fields. Every extra one costs bookings, and nothing else here is worth
 * knowing before a first call that a human cannot simply ask during it.
 */
export function PublicBookingFlow({
  clientSlug,
  eventSlug,
  header,
  slots,
  now,
  fallbackUrl,
}: {
  clientSlug: string;
  eventSlug: string;
  header: HeaderView;
  slots: Slot[];
  now: string;
  /** Where to send someone none of the offered days suit. Null renders nothing. */
  fallbackUrl?: string | null;
}) {
  const choosing = useChoosing();
  const { zone, chosen, notice, announcement, arrived, fail, goBack } = choosing;
  // Which ending we reached matters: 201 means booked, 202 means a link is in their inbox
  // and nothing is booked yet. Showing the wrong one produces either a no-show or a
  // duplicate booking.
  const [done, setDone] = useState<{ slot: Slot; confirmed: boolean } | null>(null);
  const [form, setForm] = useState({ name: "", email: "", note: "", company: "" });
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!chosen) return;
    setBusy(true);
    choosing.clearNotice();
    try {
      const res = await fetch(
        `/api/public/bookings?client=${encodeURIComponent(clientSlug)}&event=${encodeURIComponent(eventSlug)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            start: chosen.start,
            name: form.name,
            email: form.email,
            timezone: zone,
            note: form.note || null,
            company: form.company, // honeypot; a human never fills this
          }),
        },
      );
      // 201 = booked outright. 202 = accepted, with a confirmation link sent and nothing
      // booked yet. Saying "you're booked in" for a 202 would be a lie the calendar then
      // contradicts, so the two are never collapsed into one message.
      if (res.status === 201 || res.status === 202) {
        setDone({ slot: chosen, confirmed: res.status === 201 });
        return;
      }
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      fail(body.error ?? "That did not work. Please try again.");
      // A lost slot sends them back to the picker rather than replacing the page. A failed
      // confirmation email does not — the time is fine, the address is what needs fixing.
      if (res.status === 409) goBack();
    } catch {
      fail("We could not reach the server. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const field = (key: keyof typeof form) => ({
    id: key,
    value: form[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm({ ...form, [key]: e.target.value }),
  });

  let content: React.ReactNode;

  if (done) {
    content = done.confirmed ? (
      <Booked header={header} slot={done.slot} zone={zone} email={form.email} arrived />
    ) : (
      // It deliberately does NOT say "you're booked in". Nothing is booked until the link in
      // the email is opened, and a page that claims otherwise produces people who never
      // confirm and then arrive for a call that does not exist.
      <MessageCard icon="mail" title="Check your email" arrived header={header}>
        We&rsquo;ve sent a confirmation link to {form.email}. Open it and {dayText(done.slot.start, zone)} at{" "}
        {timeText(done.slot.start, zone)} is yours.
        <br />
        We&rsquo;ll hold the time for 15 minutes.
      </MessageCard>
    );
  } else if (chosen) {
    content = (
      <WideCard header={header} when={{ ...chosen, zone }}>
        <DetailsForm title="Confirm your booking" onSubmit={submit} onBack={goBack} busy={busy} notice={notice}>
          <div className="fields">
            <div className="field">
              <label className="field__label" htmlFor="name">Your name</label>
              <input className="input" {...field("name")} required autoComplete="name" />
            </div>
            <div className="field">
              <label className="field__label" htmlFor="email">Your email</label>
              <input className="input" type="email" {...field("email")} required autoComplete="email" />
            </div>
          </div>
          <div className="field field--note">
            <label className="field__label" htmlFor="note">
              What would you like to cover? <span className="field__optional">(optional)</span>
            </label>
            <textarea className="input" {...field("note")} rows={3} maxLength={2000} />
          </div>
          {/* Honeypot. Hidden from people, irresistible to bots. aria-hidden and tabIndex keep
              it away from screen readers and keyboard users alike. */}
          <div aria-hidden="true" style={{ position: "absolute", left: "-9999px" }}>
            <label htmlFor="company">Company</label>
            <input {...field("company")} tabIndex={-1} autoComplete="off" />
          </div>
          <button className="btn" type="submit" disabled={busy}>
            {busy ? "Booking…" : "Book this time"}
          </button>
        </DetailsForm>
      </WideCard>
    );
  } else if (slots.length === 0) {
    content = (
      <MessageCard icon="calendar" title="No times available" header={header}>
        There&rsquo;s nothing free at the moment. Try again in a day or two.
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
          onPick={(slot) => choosing.pick(slot, "Time selected. Enter your details to finish booking.")}
          after={
            <>
              <ZoneLine zone={zone} setZone={choosing.setZone} />
              {/*
                The window is deliberately short, so someone away for all of it sees no workable
                time and has no move but to close the tab. target="_top" because this page is
                usually inside a frame on the client's own site: without it the site would
                load inside its own frame.
              */}
              {fallbackUrl ? (
                <p className="other">
                  None of these work? <a href={fallbackUrl} target="_top">Send a message instead</a>
                </p>
              ) : null}
            </>
          }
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

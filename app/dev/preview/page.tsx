import { notFound } from "next/navigation";
import "../../b/booking.css";
import { MessageCard, Stage, type HeaderView } from "../../b/card";
import { Booked, BookingFlow } from "../../b/[token]/ui";
import { ManageFlow } from "../../m/[token]/ui";

/**
 * Visual harness for the booking states. Development only — it renders fixture data with no
 * database, so every state can be seen and screenshotted before anything is connected.
 *
 * It calls notFound() in production. This page must never be reachable on a deployed site:
 * it is not secret, but it is a fake booking page, and a fake booking page on a real domain
 * is exactly the thing that makes a genuine one look untrustworthy.
 */

const header: HeaderView = {
  client: { name: "Acme Recruitment" },
  event: { name: "Intro call", durationMin: 30, description: null },
};
const lead = {
  first: "Jane",
  last: "Okafor",
  company: "Northgate Data Services",
  email: "jane.okafor@example.com",
};
const now = "2026-09-20T12:00:00.000Z";

/** Weekday 09:00–16:30 slots across the next few days, in fixed UTC so shots are stable. */
function fixtureSlots() {
  const out: { start: string; end: string }[] = [];
  const base = Date.UTC(2026, 8, 21, 9, 0, 0); // Mon 21 Sep 2026, 09:00Z
  for (let day = 0; day < 5; day++) {
    for (let i = 0; i < 12; i++) {
      const start = base + day * 86_400_000 + i * 45 * 60_000;
      out.push({ start: new Date(start).toISOString(), end: new Date(start + 1_800_000).toISOString() });
    }
  }
  return out;
}

function Section({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <section data-state={label} style={{ borderTop: "1px dashed var(--line)", paddingTop: "var(--s-5)" }}>
      <p style={{ color: "var(--blue-lite)", fontSize: "var(--t-micro)", letterSpacing: "0.08em", textTransform: "uppercase", margin: "0 0 0 var(--s-5)" }}>
        {label}
      </p>
      {children}
    </section>
  );
}

export default function PreviewPage() {
  if (process.env.NODE_ENV === "production") notFound();
  const flow = { token: "x".repeat(43), header, lead, now };
  const slots = fixtureSlots();

  return (
    <div style={{ width: "100%" }}>
      <Section label="1 — Pick a time (valid link)">
        <Stage><BookingFlow {...flow} slots={slots} /></Stage>
      </Section>

      <Section label="2 — No availability in range">
        <Stage><BookingFlow {...flow} slots={[]} /></Stage>
      </Section>

      <Section label="3 — Booked (the terminal success state)">
        <Stage><Booked header={header} slot={slots[0]} zone="Europe/London" email={lead.email} /></Stage>
      </Section>

      <Section label="4 — Dead link (expired, spent or unknown)">
        <Stage>
          <MessageCard icon="alert" title="This link is no longer valid">
            It may have expired or already been used. Reply to the email and we&rsquo;ll send a fresh one.
          </MessageCard>
        </Stage>
      </Section>

      <Section label="5 — Calendar unavailable">
        <Stage>
          <MessageCard icon="alert" title="Calendar temporarily unavailable" header={header}>
            We can&rsquo;t read availability right now. Please try again shortly.
          </MessageCard>
        </Stage>
      </Section>

      <Section label="6 — Manage a booking (press Reschedule for the new-time picker)">
        <Stage>
          <ManageFlow
            token={"x".repeat(43)}
            header={header}
            start={slots[2].start}
            end={slots[2].end}
            tz="Europe/London"
            slots={slots.slice(14, 38)}
            now={now}
          />
        </Stage>
      </Section>
    </div>
  );
}

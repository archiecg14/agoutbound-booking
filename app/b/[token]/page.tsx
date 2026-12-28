import "../booking.css";
import { serviceClient } from "@/lib/supabase";
import {
  CalendarUnavailable,
  DEFAULT_RANGE_DAYS,
  availabilityFor,
  loadBookingContext,
} from "@/lib/booking-context";
import { MessageCard, Stage, type HeaderView } from "../card";
import { BookingFlow } from "./ui";

/**
 * The booking page. Server-rendered so the first paint already carries real times — a
 * client-side fetch would show an empty skeleton to someone who arrived from an email and
 * has no patience for one.
 *
 * Every failure resolves to a calm terminal state. There is no path here that shows a
 * prospect a stack trace or an empty page.
 */

export default async function Page(props: PageProps<"/b/[token]">) {
  const { token } = await props.params;
  const now = new Date().toISOString();

  let loaded;
  try {
    loaded = await loadBookingContext(serviceClient(), token);
  } catch (err) {
    console.error("[b] context load failed", err);
    return (
      <Stage>
        <MessageCard icon="alert" title="Something went wrong">
          We couldn&rsquo;t load this booking page. Please try again in a moment.
        </MessageCard>
      </Stage>
    );
  }

  // Missing, expired and spent links all render the same thing. The prospect does not need
  // to know which, and telling them would let anyone probe for valid links.
  if (!loaded.ok) {
    return (
      <Stage>
        <MessageCard icon="alert" title="This link is no longer valid">
          It may have expired or already been used. Reply to the email and we&rsquo;ll send a fresh one.
        </MessageCard>
      </Stage>
    );
  }

  const { context } = loaded;

  // Only what the page shows. The flow below is a browser component, so whatever it is
  // handed is printed into the page source; the client's meeting link must never be in it.
  const header: HeaderView = {
    client: { name: context.client.name },
    event: {
      name: context.eventType.name,
      durationMin: context.eventType.durationMin,
      description: context.eventType.description,
    },
  };

  if (context.token.usedAt !== null || Date.parse(context.token.expiresAt) <= Date.parse(now)) {
    return (
      <Stage>
        <MessageCard icon="alert" title="This link has already been used" header={header}>
          If you need to change the booking, reply to the email and we&rsquo;ll sort it out.
        </MessageCard>
      </Stage>
    );
  }

  const to = new Date(Date.parse(now) + DEFAULT_RANGE_DAYS * 86_400_000).toISOString();

  let slots;
  try {
    slots = await availabilityFor(serviceClient(), context, now, to, now);
  } catch (err) {
    if (err instanceof CalendarUnavailable) {
      return (
        <Stage>
          <MessageCard icon="alert" title="Calendar temporarily unavailable" header={header}>
            We can&rsquo;t read availability right now. Please try again shortly.
          </MessageCard>
        </Stage>
      );
    }
    throw err;
  }

  return (
    <Stage>
      <BookingFlow
        token={token}
        header={header}
        lead={{
          first: context.token.leadFirst,
          last: context.token.leadLast,
          company: context.token.leadCompany,
          email: context.token.leadEmail,
        }}
        slots={slots}
        now={now}
      />
    </Stage>
  );
}

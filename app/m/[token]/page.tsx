import "../../b/booking.css";
import { serviceClient } from "@/lib/supabase";
import {
  CalendarUnavailable,
  DEFAULT_RANGE_DAYS,
  availabilityFor,
  loadBookingById,
} from "@/lib/booking-context";
import { canManage, readManageToken } from "@/lib/manage";
import { MessageCard, Stage, type HeaderView } from "../../b/card";
import { ManageFlow } from "./ui";

/**
 * Where an attendee lands from the link in their calendar invite. Alternative times are
 * loaded here rather than on demand, so the reschedule option is a single tap away — the
 * whole point is to make moving a call easier than silently not turning up.
 */

export default async function Page(props: PageProps<"/m/[token]">) {
  const { token } = await props.params;
  const claims = readManageToken(token);
  const now = new Date().toISOString();

  if (!claims) {
    return (
      <Stage>
        <MessageCard icon="alert" title="This link is not valid">
          It may have expired. Reply to the original email and we&rsquo;ll sort it out.
        </MessageCard>
      </Stage>
    );
  }

  const db = serviceClient();
  const booking = await loadBookingById(db, claims.bookingId);
  const allowed = canManage(booking && { status: booking.status, startUtc: booking.startUtc }, now);

  if (!allowed.ok || !booking) {
    const body =
      allowed.ok === false && allowed.reason === "already_cancelled"
        ? "This booking has already been cancelled."
        : "This booking can no longer be changed. Reply to the original email if you need to.";
    return (
      <Stage>
        <MessageCard icon="calendar" title="Nothing to change">{body}</MessageCard>
      </Stage>
    );
  }

  // Alternatives, with this booking's own slot excluded so its buffers do not hide the
  // times either side of it.
  let slots: { start: string; end: string }[] = [];
  try {
    slots = await availabilityFor(
      db,
      booking,
      now,
      new Date(Date.parse(now) + DEFAULT_RANGE_DAYS * 86_400_000).toISOString(),
      now,
      { start: booking.startUtc, end: booking.endUtc },
    );
  } catch (err) {
    // A calendar we cannot read must not block a cancellation — that is the action most
    // likely to be urgent. The page renders with no alternatives instead.
    if (!(err instanceof CalendarUnavailable)) throw err;
    console.error("[m] calendar unavailable, rendering cancel-only", booking.id);
  }

  // Only what the page shows. The flow below is a browser component, so whatever it is
  // handed is printed into the page source; the client's meeting link must never be in it.
  const header: HeaderView = {
    client: { name: booking.clientName },
    event: { name: booking.eventName, durationMin: booking.eventType.durationMin, description: null },
  };

  return (
    <Stage>
      <ManageFlow
        token={token}
        header={header}
        start={booking.startUtc}
        end={booking.endUtc}
        tz={booking.attendeeTz || "UTC"}
        slots={slots.slice(0, 24)}
        now={now}
      />
    </Stage>
  );
}

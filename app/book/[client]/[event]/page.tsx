import { notFound } from "next/navigation";
import "../../../b/booking.css";
import { serviceClient } from "@/lib/supabase";
import { withArticle } from "@/lib/indefinite-article";
import {
  CalendarUnavailable,
  DEFAULT_RANGE_DAYS,
  availabilityFor,
  loadPublicContext,
} from "@/lib/booking-context";
import { MessageCard, Stage, type HeaderView } from "../../../b/card";
import { PublicBookingFlow } from "./ui";

/**
 * The public booking page: /book/<client>/<event>. No token, no lead record — anyone with
 * the URL can book, which is the point.
 *
 * Indexable, unlike the per-lead pages. This one is meant to be found.
 */

export const dynamic = "force-dynamic";

export async function generateMetadata(props: PageProps<"/book/[client]/[event]">) {
  const { client, event } = await props.params;
  const loaded = await loadPublicContext(serviceClient(), client, event);
  if (!loaded.ok) return { title: "Book a call" };
  return {
    title: `Book ${withArticle(loaded.context.eventType.name.toLowerCase())} — ${loaded.context.client.name}`,
    description: loaded.context.eventType.description ?? "Pick a time that suits you.",
    // The root layout sets noindex for every page, which is right for per-lead links sent
    // to one person. This page is meant to be found, so it opts back in explicitly.
    robots: { index: true, follow: true },
  };
}

export default async function Page(props: PageProps<"/book/[client]/[event]">) {
  const { client, event } = await props.params;
  // Inside a frame on the client's own site the surrounding page already says whose
  // calendar this is, so the footer goes and the card is cut down to what the times need -
  // which on a phone is most of the screen. See .stage--embed in booking.css.
  const embedded = (await props.searchParams).embed === "1";
  const now = new Date().toISOString();
  const db = serviceClient();

  const loaded = await loadPublicContext(db, client, event);
  // A page that is not public and a page that does not exist give the same answer, so
  // slug-guessing reveals nothing about which private event types exist.
  if (!loaded.ok) notFound();

  let slots: { start: string; end: string }[] = [];
  let calendarDown = false;
  try {
    slots = await availabilityFor(
      db,
      loaded.context,
      now,
      new Date(Date.parse(now) + DEFAULT_RANGE_DAYS * 86_400_000).toISOString(),
      now,
    );
  } catch (err) {
    if (!(err instanceof CalendarUnavailable)) throw err;
    calendarDown = true;
  }

  // Only what the page shows. The flow below is a browser component, so whatever it is
  // handed is printed into the page source; the client's meeting link must never be in it.
  const header: HeaderView = {
    client: { name: loaded.context.client.name },
    event: {
      name: loaded.context.eventType.name,
      durationMin: loaded.context.eventType.durationMin,
      description: loaded.context.eventType.description,
    },
  };

  return (
    <Stage embedded={embedded}>
      {calendarDown ? (
        <MessageCard icon="alert" title="Calendar temporarily unavailable" header={embedded ? undefined : header}>
          We can&rsquo;t read availability right now. Please try again shortly.
        </MessageCard>
      ) : (
        <PublicBookingFlow
          clientSlug={client}
          eventSlug={event}
          header={header}
          slots={slots}
          now={now}
          fallbackUrl={loaded.context.client.fallbackUrl}
        />
      )}
    </Stage>
  );
}

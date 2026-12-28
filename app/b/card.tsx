/**
 * The pieces every booking page is made of, so that picking a time, confirming it, moving it
 * and being told something went wrong all look like one app.
 *
 * No hooks here: the server pages and the browser flows both use these.
 */

import { StepTitle } from "./step-title";
import { dayText, rangeText } from "./when";

/**
 * What every booking page is told about the business and the appointment. The flows are
 * browser components, so everything passed to them is written into the page's source for
 * anyone to read. Built from the loaded context by the server page, and never with the
 * client's meeting link in it: that link holds the call's passcode.
 */
export type HeaderView = {
  client: { name: string };
  event: { name: string; durationMin: number; description: string | null };
};

const ICONS = {
  clock: <><circle cx="10" cy="10" r="7.25" /><path d="M10 5.75V10l2.75 1.75" /></>,
  video: <><rect x="2.25" y="5.25" width="10.5" height="9.5" rx="2" /><path d="m12.75 8.75 5-2.5v7.5l-5-2.5" /></>,
  calendar: <><rect x="2.75" y="4" width="14.5" height="13" rx="2" /><path d="M2.75 8h14.5M6.5 2.25V5.5M13.5 2.25V5.5" /></>,
  globe: <><circle cx="10" cy="10" r="7.25" /><path d="M2.75 10h14.5M10 2.75c4 4.25 4 10.25 0 14.5-4-4.25-4-10.25 0-14.5Z" /></>,
  mail: <><rect x="2.25" y="4.25" width="15.5" height="11.5" rx="2" /><path d="m2.75 5.5 7.25 5.75 7.25-5.75" /></>,
  check: <path d="m4 10.5 4 4 8-9" />,
  alert: <><circle cx="10" cy="10" r="7.25" /><path d="M10 6v4.75M10 13.75v.01" /></>,
  back: <path d="M16.5 10h-13M9 4.5 3.5 10 9 15.5" />,
  prev: <path d="m12.5 4.5-5.5 5.5 5.5 5.5" />,
  next: <path d="m7.5 4.5 5.5 5.5-5.5 5.5" />,
};
export type IconName = keyof typeof ICONS;

export function Icon({ name }: { name: IconName }) {
  return (
    <svg className="icon" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {ICONS[name]}
    </svg>
  );
}

/** Businesses whose mark we hold, in public/. Anyone else gets the first letter of their name. */
const LOGOS: Record<string, string> = { "AG Outbound": "/ag-mark-gold.png" };

function Brand({ client }: { client: HeaderView["client"] }) {
  const logo = LOGOS[client.name.trim()];
  return (
    <div className="brand">
      {logo ? (
        // eslint-disable-next-line @next/next/no-img-element -- a 2 KB mark; next/image adds nothing here
        <img className="brand__logo" src={logo} alt="" width={24} height={32} />
      ) : (
        <span className="brand__letter" aria-hidden="true">{client.name.trim().charAt(0).toUpperCase()}</span>
      )}
      <span className="brand__name">{client.name}</span>
    </div>
  );
}

function Facts({ header, children }: { header: HeaderView; children?: React.ReactNode }) {
  return (
    <ul className="facts">
      <li><Icon name="clock" /><span>{header.event.durationMin} minutes</span></li>
      {children}
    </ul>
  );
}

export type When = { start: string; end: string; zone: string };

/** The date and time, set apart from everything else because it is the thing to remember. */
function TheTime({ when, label }: { when: When; label?: string }) {
  return (
    <div className="when">
      {label ? <div className="when__label">{label}</div> : null}
      <div className="when__day">{dayText(when.start, when.zone)}</div>
      <time className="when__time" dateTime={when.start}>{rangeText(when.start, when.end, when.zone)}</time>
      <span className="when__zone">{when.zone.replace(/_/g, " ")}</span>
    </div>
  );
}

/** Holds the page. Inside another site's frame it drops its own background, margins and footer. */
export function Stage({ embedded = false, children }: { embedded?: boolean; children: React.ReactNode }) {
  return (
    <main className={embedded ? "stage stage--embed" : "stage"}>
      {children}
      {embedded ? null : <footer className="madeby">Scheduling by AG Outbound</footer>}
    </main>
  );
}

/** What is being booked on the left, the thing to do on the right. */
export function WideCard({
  header,
  when,
  whenLabel,
  children,
}: {
  header: HeaderView;
  /** The time in question, once there is one. */
  when?: When | null;
  whenLabel?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="card card--wide">
      <header className="about">
        <Brand client={header.client} />
        <h1 className="about__event">{header.event.name}</h1>
        <Facts header={header} />
        {header.event.description ? <p className="about__text">{header.event.description}</p> : null}
        {when ? <TheTime when={when} label={whenLabel} /> : null}
      </header>
      <div className="work">{children}</div>
    </div>
  );
}

/** One message and, when there is a booking to show, the booking. */
export function MessageCard({
  icon,
  good = false,
  title,
  arrived = false,
  children,
  header,
  when,
  whenLabel,
  extra,
  actions,
}: {
  icon: IconName;
  good?: boolean;
  title: string;
  arrived?: boolean;
  children?: React.ReactNode;
  header?: HeaderView;
  when?: When;
  whenLabel?: string;
  /** More lines for the booking's details, under the length of the call. */
  extra?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <div className="card card--message">
      <span className={good ? "badge badge--good" : "badge"}><Icon name={icon} /></span>
      <StepTitle as="h1" className="message__title" arrived={arrived}>{title}</StepTitle>
      {children ? <p className="message__text">{children}</p> : null}
      {header ? (
        <section className="receipt" aria-label="Booking details">
          <Brand client={header.client} />
          <div className="receipt__event">{header.event.name}</div>
          {when ? <TheTime when={when} label={whenLabel} /> : null}
          <Facts header={header}>{extra}</Facts>
        </section>
      ) : null}
      {actions ? <div className="message__actions">{actions}</div> : null}
    </div>
  );
}

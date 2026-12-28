"use client";

import { useEffect, useRef } from "react";

/**
 * The heading of a step. When a step replaces the one before it, focus has to follow, or
 * someone using a keyboard or a screen reader is left standing where the last step was. It
 * lands on the heading and not the first field so the step is announced before the field.
 */
export function StepTitle({
  as: Tag = "h2",
  className,
  arrived,
  children,
}: {
  as?: "h1" | "h2";
  className: string;
  /** True when the visitor got here from another step, false when the page opened on it. */
  arrived: boolean;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (!arrived) return;
    window.scrollTo(0, 0);
    ref.current?.focus({ preventScroll: true });
  }, [arrived]);

  return (
    <Tag className={className} ref={ref} tabIndex={-1}>
      {children}
    </Tag>
  );
}

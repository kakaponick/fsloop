// A page-level message (DESIGN.md → Empty State; rules/ui → Conventions 13, 15): what happened, as the page's title
// at the display step, then why and what comes next in one sentence of sm ink-2 under it — an empty root, a run whose
// folder is gone. It stands where the page's content would, on the content edge — the caller's gutter — within the
// reading measure: a message, not a lone centred island.
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface MessageProps {
  /** What happened: «Прогон 077e72d5 не найден». */
  title: string;
  /** Why, and what is left to do. */
  children?: ReactNode;
  /** The title's level in the page's outline: 1 where nothing above names the page, 2 under the run's own h1. */
  level?: 1 | 2;
  className?: string;
}

export function Message({ title, children, level = 2, className }: MessageProps) {
  const Title = `h${level}` as const;
  return (
    <div data-slot="message" className={cn("flex flex-col items-start gap-2 py-8", className)}>
      <Title className="m-0 max-w-measure title-xl text-foreground">{title}</Title>
      {children && <p className="m-0 max-w-measure text-sm text-ink-2">{children}</p>}
    </div>
  );
}

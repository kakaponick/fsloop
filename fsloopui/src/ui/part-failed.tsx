// A part that failed (rules/ui → Conventions 14): a file of the run folder that cannot be read fails in its own
// place — a warning dot, then «<Что> не прочитан: <причина>» — and the rest of the run shows. No box of its own (the
// sheet draws no boxed sections); its line keeps the 28 px a «Повторить» takes, so the button never moves it.
// «Повторить» stands only where a retry can change the result: the caller passes `onRetry` only then.
import { cn } from "@/lib/utils";
import { Button } from "./button.tsx";
import { Dot } from "./status-dot.tsx";

export type Gender = "m" | "f" | "n";

const NOT_READ: Record<Gender, string> = { m: "не прочитан", f: "не прочитана", n: "не прочитано" };

/** «Отчёт critique-3.md не прочитан: нет доступа»; `gender` agrees the verb with `what`. */
export const partFailedText = (what: string, cause: string, gender: Gender = "m"): string => `${what} ${NOT_READ[gender]}: ${cause}`;

export const RETRY = "Повторить";

export interface PartFailedProps {
  /** What failed, as a sentence starts: «Отчёт critique-3.md», «Список юнитов». */
  what: string;
  cause: string;
  gender?: Gender;
  onRetry?: () => void;
  className?: string;
}

export function PartFailed({ what, cause, gender = "m", onRetry, className }: PartFailedProps) {
  const text = partFailedText(what, cause, gender);
  return (
    <div role="alert" data-slot="part-failed" className={cn("flex min-h-7 w-fit max-w-full items-center gap-2 text-sm text-foreground", className)}>
      <Dot tone="warning" />
      {/* whole in its title where a caller cuts it to one line («Окружение агента»'s identity line) */}
      <span title={text} className="min-w-0 break-words">
        {text}
      </span>
      {onRetry && (
        <Button variant="outline" size="sm" onClick={onRetry}>
          {RETRY}
        </Button>
      )}
    </div>
  );
}

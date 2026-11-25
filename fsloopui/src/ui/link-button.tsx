// A button that reads as a link (DESIGN.md → Object Address; p3-verdict-critic-code-verdict-2#code-2): an action that
// stays on the page — a jump inside the report reader (its outline, «Расход токенов»), «показать все» beside a report's
// severity filter, a clamp's «развернуть» / «свернуть», «свернуть» under the run header's «Ждёт вас». ui-sdk's button
// in the link look, underlined at rest like every link — never on hover alone (craft-13) —, in regular weight, with no
// padding of its own, so it sits in the line of text around it; a caller sets its size and ink to that text's.
import { Button as Base } from "@ui-sdk/react/button";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";
import { CONTROL_FOCUS } from "./button.tsx";

/** Every link's look, written once (surfaces/shell.md → WORLD controls): ink-1 with a 1 px ink-3 underline at a 3 px
 * offset, the underline in ink-1 on hover — the link button's, an object's address, a count that links, a link in
 * running text, the app's router links. Never pencil: pencil marks only the operator's own. */
export const LINK_LOOK = "text-foreground underline decoration-muted-foreground decoration-1 underline-offset-3 hover:decoration-foreground";

/** The box that cuts a one-line text holding a link (a heading's label, a row's line): its clip stands 4 px above and
 * below the 16 px line, so the underline 3 px under the text stays inside it, and the line's height holds (craft-3 of
 * «Соглашения»; the data table's glossary header keeps the same 4 px). */
export const LINK_CLIP = "-my-1 py-1";

export function LinkButton({ className, ...props }: ComponentProps<typeof Base> & { className?: string }) {
  return <Base className={cn("h-auto cursor-pointer rounded-sm bg-transparent p-0 text-left text-xs font-normal", CONTROL_FOCUS, LINK_LOOK, className)} {...props} />;
}

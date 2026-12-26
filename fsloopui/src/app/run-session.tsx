// Where the operator acts on what a run asks, «в сессии прогона», drawn one way in the run page's lead and in the
// settings dialogs' lines (improve-6): the words are the control — which session in its title, its id copied on a click,
// the id the operator needs to resume it. A run that recorded no session shows the words alone. A closed run asks
// nothing, so neither place draws the phrase for one.
import type { ReactNode } from "react";
import { AskAfter, copyLabel, copyText, LinkButton } from "../ui/index.ts";
import { COPY_SESSION, IN_RUN_SESSION, SESSION_ID } from "./words.ts";

/** The phrase, after the space that parts it from the verb: it keeps its width in a line (`ASK_LINE`) and takes the
 * type of the text it stands in. `session` — the run's last recorded session. */
export function InRunSession({ session }: { session: string | null }) {
  return (
    <span data-slot="run-session" className="shrink-0 whitespace-pre text-foreground">
      {" "}
      {session === null ? (
        IN_RUN_SESSION
      ) : (
        <LinkButton className="text-[length:inherit] leading-[inherit]" aria-label={COPY_SESSION} title={`${copyLabel(SESSION_ID)}: ${session}`} onClick={() => void copyText(session, SESSION_ID)}>
          {IN_RUN_SESSION}
        </LinkButton>
      )}
    </span>
  );
}

/** What an `ASK_LINE` box holds when a run asks: the cause, which gives way, then the verb and the phrase, which keep
 * their widths. */
export function AskInSession({ cause, ask, session }: { cause: ReactNode; ask: string; session: string | null }) {
  return (
    <>
      <AskAfter cause={cause} ask={ask} />
      <InRunSession session={session} />
    </>
  );
}

// The parts the run's agent-settings dialogs share — «Модели агентов» and «Критики прогона» (surfaces/critics.md →
// BLOCKS «The family's shared part»): the dialog with its reserved description and its reset, a setting's 44 px row,
// the read-only value, the pencil square, a line's launch as a link to its report (`LaunchSince`), the loading box at
// the rows' height, and the optimistic save. Both dialogs are one family because they are built from these: they save
// the same way (at once, reverting with a toast on failure — rules/ui → Conventions 6; ui → Toggles), mark the
// operator's departures from default the same way (DESIGN.md → The Pencil Rule) and say what a setting does on its
// line 2 at rest. Nothing in them moves on a change (rules/ui → Strict 1): rows keep their order and height, a value
// its box.
import { useState, type ReactElement, type ReactNode } from "react";
import { Link } from "react-router-dom";
import type { ServedRun } from "../../shared/model.ts";
import { cn } from "@/lib/utils";
import { AppDialog, ASK_LINE, AskAfter, Button, Dot, GROUP_HEADING, Hint, LINK_CLIP, Loading, MarginCell, notify, OwnMark, RETRY, ROW_RULE, useAnnounce } from "../ui/index.ts";
import { useClock } from "./clock.tsx";
import { LINK_CLASS, objectHref } from "./links.tsx";
import { AskInSession } from "./run-session.tsx";
import { OWN_CHOICE, OWN_LEGEND, OWN_MARK, RESET_ALL, resetArmed, type AroundLaunch, type SettingsWords, type Unread } from "./settings-words.ts";
import { inRunSession } from "./words.ts";

export interface ChoiceTextProps {
  /** The operator's own choice: the pencil square before it, «ваш выбор» in its title (craft-1). */
  own?: boolean;
  /** The default an own choice replaced, in its title where the row's line has no room to name it. */
  byDefault?: string | null;
  children: ReactNode;
}

/** A setting's value, on a trigger or as text: the pencil square before the operator's own, its slot empty before any
 * other, so every value starts in one column and a choice moves no word (craft-22). A screen reader hears the choice
 * from the control's name (`ownLabel`), or — read-only — from the value's own words (`SettingValue`). */
export const ChoiceText = ({ own = false, byDefault, children }: ChoiceTextProps) => (
  <span data-slot="setting-choice" title={own ? (byDefault ? `${OWN_CHOICE}, ${byDefault}` : OWN_CHOICE) : undefined} className="inline-flex min-w-0 items-center gap-1.5">
    {own ? <OwnMark /> : <span data-slot="own-slot" aria-hidden="true" className="size-1.5 shrink-0" />}
    <span className="min-w-0 truncate">{children}</span>
  </span>
);

/** What names a row's control: its word, then — the operator's own choice — «ваш выбор» (the row's hidden words,
 * `SettingRow`), so «исполнитель ваш выбор sonnet» and «отладчик opus» differ to a screen reader too (craft-1). */
export const ownLabel = (wordId: string, own: boolean): string => (own ? `${wordId} ${wordId}-own` : wordId);

/** A value where nothing changes — a closed run, an unread file, a lock's text: the trigger's box, drawn as text. `own`:
 * the operator's choice, said «ваш выбор» to a screen reader as a select's name says it (p3 craft-3). `lock`: the word
 * of a setting that is no choice, in ink-3, quieter than the values the operator can change (craft-28). A value longer
 * than its box is cut with an ellipsis (critics craft-4). */
export function SettingValue({ own = false, byDefault, lock = false, children, className }: ChoiceTextProps & { lock?: boolean; className?: string }) {
  return (
    <span data-slot="setting-value" className={cn("inline-flex h-7 items-center border border-transparent px-2.5 text-sm", lock ? "text-muted-foreground" : "text-foreground", className)}>
      {own && <span className="sr-only">{`${OWN_CHOICE} `}</span>}
      <ChoiceText own={own} byDefault={byDefault}>
        {children}
      </ChoiceText>
    </span>
  );
}

/** A setting's second line: ink-3 at rest, ink-2 after the operator's change — a launch that contradicts it too, the
 * amber dot marking it (two inks, models cand-2, critics f20). */
export type LineInk = "rest" | "changed";
const INK: Record<LineInk, string> = { rest: "text-muted-foreground", changed: "text-ink-2" };

/** The id of a row's second line, from its word's: a row's select is described by it (`CountSelect` → `describedBy`). */
export const lineId = (wordId: string): string => `${wordId}-line`;

/** What a line asks of the operator: the verb, and the run's last recorded session, where he does it (improve-6). */
export interface SessionAsk {
  verb: string;
  session: string | null;
}

/** A row's second line: its ink, its whole text for the title, what it draws, and — a launch that went against the
 * choice — what the operator does about it, kept whole after the part that gives way (improve-14). */
export interface Line {
  ink: LineInk;
  title: string;
  body: ReactNode;
  ask?: SessionAsk;
}
export const textLine = (ink: LineInk, text: string): Line => ({ ink, title: text, body: text });

/** A launch a line names: the words around it, the launch a link to its report — the launch a choice applied from
 * («с запуска u17 · 11:42 МСК», words from `sinceLaunch`), or the one that contradicts it. Following the link
 * leaves the dialog (`onLeave`). */
export function LaunchSince({ run, launch, words, onLeave }: { run: ServedRun; launch: { id: string; name: string }; words: AroundLaunch; onLeave: () => void }) {
  const href = objectHref(run, { kind: "report", id: launch.id });
  return (
    <>
      {words.before}
      {href ? (
        <Link to={href} className={LINK_CLASS} onClick={onLeave}>
          {launch.name}
        </Link>
      ) : (
        launch.name
      )}
      {words.after}
    </>
  );
}

/** A line that names a launch; `verb` — what the operator does about it in the run's session, asked of an open run
 * alone: a closed one has no launch left to change. */
export const launchLine = (ink: LineInk, run: ServedRun, launch: { id: string; name: string }, words: AroundLaunch, onLeave: () => void, verb?: string): Line => {
  const said = `${words.before}${launch.name}${words.after}`;
  const ask = verb && !run.closed ? { verb, session: run.sessions.at(-1)?.id ?? null } : undefined;
  return { ink, title: ask ? `${said} · ${inRunSession(ask.verb)}` : said, body: <LaunchSince run={run} launch={launch} words={words} onLeave={onLeave} />, ask };
};

/** A setting's row, 44 px (DESIGN.md → Layout, Heights); a row whose line 2 runs across it, 52: 4 + 28 + 16 + 4. */
export const SETTING_ROW = 44;
export const SETTING_ROW_ACROSS = 52;

/** The height of a dialog's rows before the run is read, so they land without a shift (rules/ui → Strict 1): its rows,
 * those whose line 2 runs across, its plain and fact-carrying headings — each draws its rules inside its own height. */
export const settingsHeight = ({ rows, acrossRows = 0, headings = 0, factHeadings = 0 }: { rows: number; acrossRows?: number; headings?: number; factHeadings?: number }): number =>
  rows * SETTING_ROW + acrossRows * SETTING_ROW_ACROSS + headings * GROUP_HEADING.height + factHeadings * GROUP_HEADING.withFact;

/** «Загрузка…» in the box the rows will fill (`settingsHeight`). */
export const SettingsLoading = ({ height }: { height: number }) => (
  <div data-slot="settings-loading" style={{ height }}>
    <Loading />
  </div>
);

export interface SettingRowProps {
  /** The setting's key, as the file and the request name it. */
  setting: string;
  word: string;
  /** The id the select is named by, beside its value. */
  wordId?: string;
  /** The word's other name, in its title only — the role's agent id, the lens: one name per row (craft-3, craft-4). */
  alias?: string;
  /** Line 2, the status; `title` its whole text; `ask` what the operator does, kept whole at its end. */
  line: ReactNode;
  title: string;
  ink: LineInk;
  ask?: SessionAsk;
  /** A launch contradicted the choice: the amber dot in the margin. */
  missed: boolean;
  /** The controls take line 1 beside the word and line 2 runs across the row, 52 px: for a row whose controls would
   * leave its line too little room (two selects). */
  across?: boolean;
  /** The select(s), or their values as text. */
  children: ReactNode;
}

/** A setting's row: 44 px on the list row's metrics — the margin holding only the amber dot of a mismatch, with no
 * rule (a list of settings has no row state to rule: p3 design check, critics craft-5), line 1 the word with the
 * control(s) at the right, line 2 the status, one line cut at the end and whole in its title — a link in it underlined
 * inside the clip (`LINK_CLIP`, models craft-1). It rules itself (`ROW_RULE`), the list's last row not, so nothing round
 * the list draws a rule of its own. `across`: the controls on line 1, line 2 under the whole row. */
export function SettingRow({ setting, word, wordId, alias, line, title, ink, ask, missed, across = false, children }: SettingRowProps) {
  const name = (
    <>
      <span id={wordId} data-slot="setting-word" title={alias} className={cn("block h-5 truncate text-sm font-semibold text-foreground", across && "min-w-0 flex-1")}>
        {word}
      </span>
      {wordId && (
        <span id={`${wordId}-own`} hidden>
          {OWN_CHOICE}
        </span>
      )}
    </>
  );
  const second = (
    <span id={wordId && lineId(wordId)} data-slot="setting-line" title={title} className={cn("text-xs", ask ? ASK_LINE : "block truncate", LINK_CLIP, INK[ink], across && "pr-3")}>
      {ask ? <AskInSession cause={line} ask={ask.verb} session={ask.session} /> : line}
    </span>
  );
  const controls = <span className="flex shrink-0 items-center gap-2">{children}</span>;
  return (
    <li data-slot="setting-row" data-key={setting} className={cn("flex min-w-0 items-stretch", ROW_RULE, "last:after:hidden", across ? "h-13" : "h-11")}>
      {/* the dot sits on line 1's centre: 4 + 10 beside a 20 px line, 4 + 14 beside the 28 px controls */}
      <MarginCell data-slot="setting-margin" ruled={false} tone={missed ? "warning" : undefined} className={across ? "py-2" : "py-1"} />
      {across ? (
        <span className="flex min-w-0 flex-1 flex-col py-1 pl-2">
          <span data-slot="setting-head" className="flex h-7 min-w-0 items-center gap-2">
            {name}
            {controls}
          </span>
          {second}
        </span>
      ) : (
        <>
          <span className="flex min-w-0 flex-1 flex-col py-1 pr-3 pl-2">
            {name}
            {second}
          </span>
          {controls}
        </>
      )}
    </li>
  );
}

/** The rows of one group; each row draws its own rule. */
export const SettingList = ({ children, className }: { children: ReactNode; className?: string }) => (
  <ul role="list" className={cn("m-0 list-none p-0", className)}>
    {children}
  </ul>
);

/** The description, one sentence on each of its two reserved lines, so no state of it moves a row: the dialog's own
 * line, then the pencil square's legend (craft-15) — or, a settings file that cannot be read, what failed after the
 * amber dot of a failed part (craft-25) and its cause giving way to the fix (models craft-3). */
function Description({ text }: { text: string | Unread }) {
  if (typeof text !== "string")
    return (
      <span data-slot="settings-description" title={`${text.lead}: ${text.cause} · ${text.ask}`} className="block min-h-10">
        <span className="flex items-center gap-1.5">
          <Dot tone="warning" />
          <span className="min-w-0 truncate">{text.lead}</span>
        </span>
        <span className={ASK_LINE}>
          <AskAfter cause={text.cause} ask={text.ask} />
        </span>
      </span>
    );
  return (
    <span data-slot="settings-description" className="block min-h-10">
      <span className="block">{text}</span>
      <span className="block">
        {/* a box of the line's own 20 px from its top, so the square stands on the line's centre (models craft-8) */}
        <span className="inline-flex h-5 items-center align-top">
          <OwnMark />
        </span>
        <span className="sr-only">{OWN_MARK}</span> {OWN_LEGEND}
      </span>
    </span>
  );
}

/** The description and the reset's reason, each in one order of causes for both dialogs (code-5). The description: a
 * settings file that cannot be read first, closed run or not — its rows show the defaults, not what was chosen
 * (craft-29) —, then a closed run. The reset's reason: a closed run, then the file (models craft-4), then nothing to
 * change. `run` null: not read yet. */
export function settingsCauses(run: { closed: boolean; error: string | null } | null, words: SettingsWords, changes: number): { description: string | Unread; resetReason: string | null } {
  return {
    description: run?.error ? words.unread(run.error, run.closed) : run?.closed ? words.closed : words.description,
    resetReason: run?.closed ? words.closed : run?.error ? words.unreadReset : changes ? null : words.blocked,
  };
}

export interface SettingsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The control that opens the dialog, named by its title; it takes focus back on close. */
  trigger: ReactElement;
  title: string;
  /** The dialog's line over the pencil square's legend, or the unread file's failure. */
  description: string | Unread;
  /** Whether the operator can change the settings now; null — the run is not read yet. The reset appears once the run
   * first reads writable and stays for the rest of the visit; until the run is read its box is reserved, and a box
   * once reserved stays until the dialog closes, so a run that reads unwritable moves nothing (verdict-2 code-1). */
  writable: boolean | null;
  /** The height of every row the dialog can hold: «Загрузка…» stands in it while the run is unread, and the rows that
   * land keep it for the rest of the visit — a run whose rows are fewer (improve-5) moves nothing (Strict 1). */
  loadingHeight: number;
  /** Why «Вернуть все по умолчанию» cannot run now, per cause (models craft-4); null — it can. */
  resetReason: string | null;
  /** The reset armed in place, naming what it discards («Вернуть 2 настройки по умолчанию?»): the first click arms it,
   * the second resets, leaving the button disarms it (ui → Destructive action, inside a modal; craft-10). None — one
   * click resets. */
  resetAsk?: string;
  onReset: () => void;
  /** The body's scroll pad where a heading sticks in it (AppDialog's `scrollPad`). */
  scrollPad?: string;
  className?: string;
  /** The rows, drawn once the run is read. */
  children: ReactNode;
}

export function SettingsDialog({ open, onOpenChange, trigger, title, description, writable, loadingHeight, resetReason, resetAsk, onReset, scrollPad, className, children }: SettingsDialogProps) {
  // the footer of this visit: its box reserved while the run is unread, the reset once it reads writable — never less
  const [footer, setFooter] = useState<"box" | "reset" | null>(null);
  const want = writable ? "reset" : writable === null ? "box" : null;
  if (open && want && footer !== "reset" && footer !== want) setFooter(want);
  // the rows' box of this visit: held at the loading height once the dialog opened on an unread run
  const [held, setHeld] = useState(false);
  if (open && writable === null && !held) setHeld(true);
  const [armed, setArmed] = useState(false);
  if (armed && resetReason) setArmed(false);
  const asking = armed && resetAsk !== undefined;
  useAnnounce(asking ? resetArmed(resetAsk) : null);
  const reset = () => {
    setArmed(resetAsk !== undefined && !armed);
    if (resetAsk === undefined || armed) onReset();
  };
  return (
    <AppDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          setFooter(null);
          setHeld(false);
          setArmed(false);
        }
        onOpenChange(next);
      }}
      trigger={trigger}
      title={title}
      description={<Description text={description} />}
      scrollPad={scrollPad}
      className={className}
      footer={
        (footer !== null || writable === null) && (
          <span data-slot="settings-footer" className="flex h-8 items-center">
            {footer === "reset" && (
              <Hint label={resetReason ?? ""} disabled={!resetReason}>
                <Button variant={asking ? "primary" : "outline"} size="md" disabled={Boolean(resetReason)} onClick={reset} onBlur={() => setArmed(false)}>
                  {asking ? resetAsk : RESET_ALL}
                </Button>
              </Hint>
            )}
          </span>
        )
      }
    >
      {writable === null ? (
        <SettingsLoading height={loadingHeight} />
      ) : (
        <div data-slot="settings-rows" style={held ? { minHeight: loadingHeight } : undefined}>
          {children}
        </div>
      )}
    </AppDialog>
  );
}

/** The keys of the rows a settings dialog draws, taken once as it opens on a read run and held for the visit: a setting
 * the run stops or starts launching under the open dialog neither takes a row away nor brings one (rules/ui → Strict 1).
 * `now` — the keys the run launches as last read; null, not read yet. */
export function useHeldRows<K extends string>(open: boolean, now: readonly K[] | null): readonly K[] {
  const [held, setHeld] = useState<readonly K[] | null>(null);
  const [was, setWas] = useState(open);
  if (was !== open) {
    setWas(open);
    // taken again at the next opening, not on close: the rows stand while the dialog leaves
    if (open) setHeld(now);
  } else if (open && !held && now) setHeld(now);
  return held ?? now ?? [];
}

/** Whether the run has read back a choice: its saved one is as new as the operator's, or newer. */
const readBack = (saved: { at: string } | null | undefined, mine: { at: string }) => Boolean(saved) && Date.parse((saved as { at: string }).at) >= Date.parse(mine.at);

/** The optimistic save of a settings dialog: a change shows at once, as the overlay over the run's saved choices, until
 * the run reads it back (its `at` as new as the operator's) — then the entry is dropped and the run's choice stands; a
 * failed write takes its own entries back — a later choice on the same key keeps its place — and raises the failure's
 * toast, titled by what did not save (models craft-2), with «Повторить». The optimistic `at` is read from the clock at
 * the moment of the choice. */
export function useSettingsSave<Change, C extends { at: string }, K extends string = string>({
  saved,
  choiceOf,
  write,
  failed,
}: {
  /** The run's saved choices by key, as last read. */
  saved: Readonly<Partial<Record<K, C | null>>>;
  choiceOf: (key: K, change: Change, at: string) => C;
  /** The write; it returns the saved choices by key. */
  write: (changes: Partial<Record<K, Change>>) => Promise<Partial<Record<K, C>>>;
  failed: { title: (keys: K[]) => string; cause: (message: string) => string };
}) {
  const clock = useClock();
  const [overlay, setOverlay] = useState<Partial<Record<K, C>>>({});
  const keysOf = <V,>(o: Partial<Record<K, V>>) => Object.keys(o) as K[];

  // an entry the run has read back is dropped as the run's new read renders (React → adjusting state while rendering)
  const gone = keysOf(overlay).filter((key) => readBack(saved[key], overlay[key] as C));
  if (gone.length) {
    const next = { ...overlay };
    for (const key of gone) delete next[key];
    setOverlay(next);
  }

  function save(changes: Partial<Record<K, Change>>) {
    const at = new Date(clock()).toISOString();
    const mine: Partial<Record<K, C>> = {};
    for (const key of keysOf(changes)) mine[key] = choiceOf(key, changes[key] as Change, at);
    const settle = (o: Partial<Record<K, C>>, put: Partial<Record<K, C>> | null) => {
      const next = { ...o };
      for (const key of keysOf(mine)) {
        if (next[key] !== mine[key]) continue;
        const back = put?.[key];
        if (back) next[key] = back;
        else delete next[key];
      }
      return next;
    };
    setOverlay((o) => ({ ...o, ...mine }));
    void (async () => {
      try {
        const saved = await write(changes);
        setOverlay((o) => settle(o, saved));
      } catch (e) {
        setOverlay((o) => settle(o, null));
        notify.error(failed.title(keysOf(changes)), { cause: failed.cause(e instanceof Error ? e.message : String(e)), action: { label: RETRY, onClick: () => save(changes) } });
      }
    })();
  }

  /** The choice a row shows, and whether it is still the operator's own, not yet read back by the run. */
  const shown = (key: K): { choice: C | null; local: boolean } => {
    const mine = overlay[key];
    const run = saved[key] ?? null;
    return mine && !readBack(run, mine) ? { choice: mine, local: true } : { choice: run, local: false };
  };

  return { save, shown };
}

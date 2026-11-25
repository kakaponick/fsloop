// The parts the run's agent-settings dialogs share — «Модели агентов» and «Критики прогона» (surfaces/critics.md →
// BLOCKS «The family's shared part»): the fact row that opens one, the dialog with its reserved description and its
// reset, a setting's 44 px row, the read-only value, the pencil square, a line's launch as a link to its report
// (`LaunchSince`), the loading box at the rows' height, and the optimistic save. Both dialogs are one
// family because they are built from these: they save the same way (at once, reverting with a toast on failure — rules/ui
// → Conventions 6; ui → Toggles) and mark the operator's departures from default the same way (DESIGN.md → The Pencil
// Rule). Nothing in them moves on a change (rules/ui → Strict 1): rows keep their order and height, a value its box.
import { useState, type ReactElement, type ReactNode } from "react";
import { Link } from "react-router-dom";
import type { ServedRun } from "../../shared/model.ts";
import type { Tone } from "../../shared/states.ts";
import { cn } from "@/lib/utils";
import { AppDialog, Button, Dot, GROUP_HEADING, Hint, Loading, MarginCell, notify, OwnMark, PartFailed, partFailedText, RETRY, ROW_RULE } from "../ui/index.ts";
import { useClock } from "./clock.tsx";
import { LINK_CLASS, objectHref } from "./links.tsx";
import { OWN_CHOICE, RESET_ALL, type AroundLaunch } from "./words.ts";

/** A chosen value after the pencil square, «ваш выбор» in its title (craft-1); a screen reader hears it from the
 * control's name (`ownLabel`). */
export const Own = ({ children }: { children: ReactNode }) => (
  <span className="inline-flex min-w-0 items-center gap-1.5">
    <span title={OWN_CHOICE} className="inline-flex">
      <OwnMark />
    </span>
    <span className="truncate">{children}</span>
  </span>
);

/** What names a row's control: its word, then — the operator's own choice — «ваш выбор» (the row's hidden words,
 * `SettingRow`), so «исполнитель ваш выбор sonnet» and «отладчик opus» differ to a screen reader too (craft-1). */
export const ownLabel = (wordId: string, own: boolean): string => (own ? `${wordId} ${wordId}-own` : wordId);

/** A value where nothing changes — a closed run, an unread file, a lock's text: the trigger's box, drawn as text. */
export function SettingValue({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span data-slot="setting-value" className={cn("inline-flex h-7 items-center truncate border border-transparent px-2.5 text-sm text-foreground", className)}>
      {children}
    </span>
  );
}

/** A setting's second line: ink-3 at rest, ink-2 after the operator's change — a launch that contradicts it too, the
 * amber dot marking it (two inks, models cand-2, critics f20). */
export type LineInk = "rest" | "changed";
const INK: Record<LineInk, string> = { rest: "text-muted-foreground", changed: "text-ink-2" };

/** The id of a row's second line, from its word's: a row's select is described by it (`CountSelect` → `describedBy`). */
export const lineId = (wordId: string): string => `${wordId}-line`;

/** A row's second line: its ink, its whole text for the title, what it draws. */
export interface Line {
  ink: LineInk;
  title: string;
  body: ReactNode;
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

export const launchLine = (ink: LineInk, run: ServedRun, launch: { id: string; name: string }, words: AroundLaunch, onLeave: () => void): Line => ({
  ink,
  title: `${words.before}${launch.name}${words.after}`,
  body: <LaunchSince run={run} launch={launch} words={words} onLeave={onLeave} />,
});

/** A setting's row, 44 px (DESIGN.md → Layout, Heights); a row whose line 2 runs across it, 52: 4 + 28 + 16 + 4. */
export const SETTING_ROW = 44;
export const SETTING_ROW_ACROSS = 52;

/** The height of a dialog's rows before the run is read, so they land without a shift (rules/ui → Strict 1): its rows,
 * those whose line 2 runs across, its plain and fact-carrying headings and the list's own borders. */
export const settingsHeight = ({ rows, acrossRows = 0, headings = 0, factHeadings = 0, borders }: { rows: number; acrossRows?: number; headings?: number; factHeadings?: number; borders: number }): number =>
  rows * SETTING_ROW + acrossRows * SETTING_ROW_ACROSS + headings * GROUP_HEADING.height + factHeadings * GROUP_HEADING.withFact + borders;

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
  /** Line 2, the status; `title` its whole text. */
  line: ReactNode;
  title: string;
  ink: LineInk;
  /** A launch contradicted the choice: the amber dot in the margin. */
  missed: boolean;
  /** The controls take line 1 beside the word and line 2 runs across the row, 52 px: for a row whose controls would
   * leave its line too little room (two selects). */
  across?: boolean;
  /** The select(s), or their values as text. */
  children: ReactNode;
}

/** A setting's row: 44 px on the list row's metrics — the margin holding only the amber dot of a mismatch, its rule
 * dropped (it would run down rows that hold nothing: craft-9), line 1 the word with the control(s) at the right, line 2
 * the status, one line cut at the end and whole in its title. It rules itself (`ROW_RULE`), the list's last row not, so
 * nothing round the list draws a rule of its own. `across`: the controls on line 1, line 2 under the whole row. */
export function SettingRow({ setting, word, wordId, alias, line, title, ink, missed, across = false, children }: SettingRowProps) {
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
    <span id={wordId && lineId(wordId)} data-slot="setting-line" title={title} className={cn("block h-4 truncate text-xs", INK[ink], across && "pr-3")}>
      {line}
    </span>
  );
  const controls = <span className="flex shrink-0 items-center gap-2">{children}</span>;
  return (
    <li data-slot="setting-row" data-key={setting} className={cn("flex min-w-0 items-stretch", ROW_RULE, "last:after:hidden", across ? "h-13" : "h-11")}>
      {/* the dot sits on line 1's centre: 4 + 10 beside a 20 px line, 4 + 14 beside the 28 px controls */}
      <MarginCell data-slot="setting-margin" tone={missed ? "warning" : undefined} className={cn("border-r-0", across ? "py-2" : "py-1")} />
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

export interface SettingsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The row's «изменить» / «показать»: it opens the dialog and takes focus back on close. */
  trigger: ReactElement;
  title: string;
  /** One running line, two lines reserved for the longest of its texts, so a closing run's shorter one moves no row. */
  description: string;
  /** Whether the operator can change the settings now; null — the run is not read yet. The reset appears once the run
   * first reads writable and stays for the rest of the visit; until the run is read its box is reserved, and a box
   * once reserved stays until the dialog closes, so a run that reads unwritable moves nothing (verdict-2 code-1). */
  writable: boolean | null;
  /** Why «Вернуть все по умолчанию» cannot run now; null — it can. */
  resetReason: string | null;
  /** The reset armed in place, naming what it discards («Вернуть 2 настройки по умолчанию?»): the first click arms it,
   * the second resets, leaving the button disarms it (ui → Destructive action, inside a modal; craft-10). None — one
   * click resets. */
  resetAsk?: string;
  onReset: () => void;
  /** The body's scroll pad where a heading sticks in it (AppDialog's `scrollPad`). */
  scrollPad?: string;
  className?: string;
  children: ReactNode;
}

export function SettingsDialog({ open, onOpenChange, trigger, title, description, writable, resetReason, resetAsk, onReset, scrollPad, className, children }: SettingsDialogProps) {
  // the footer of this visit: its box reserved while the run is unread, the reset once it reads writable — never less
  const [footer, setFooter] = useState<"box" | "reset" | null>(null);
  const want = writable ? "reset" : writable === null ? "box" : null;
  if (open && want && footer !== "reset" && footer !== want) setFooter(want);
  const [armed, setArmed] = useState(false);
  if (armed && resetReason) setArmed(false);
  const asking = armed && resetAsk !== undefined;
  const reset = () => {
    if (resetReason) return;
    setArmed(resetAsk !== undefined && !armed);
    if (resetAsk === undefined || armed) onReset();
  };
  return (
    <AppDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          setFooter(null);
          setArmed(false);
        }
        onOpenChange(next);
      }}
      trigger={trigger}
      title={title}
      description={
        <span data-slot="settings-description" title={description} className="line-clamp-2 block min-h-10">
          {description}
        </span>
      }
      scrollPad={scrollPad}
      className={className}
      footer={
        (footer !== null || writable === null) && (
          <span data-slot="settings-footer" className="flex h-8 items-center">
            {footer === "reset" && (
              <Hint label={resetReason ?? ""} disabled={!resetReason}>
                <Button variant={asking ? "primary" : "outline"} size="md" aria-disabled={resetReason ? "true" : undefined} onClick={reset} onBlur={() => setArmed(false)}>
                  {asking ? resetAsk : RESET_ALL}
                </Button>
              </Hint>
            )}
          </span>
        )
      }
    >
      {children}
    </AppDialog>
  );
}

/** The fact row's value: what the settings are — «все по умолчанию», the count off default, or the amber count a
 * launch contradicted; a file that cannot be read fails in its place — then « · » and the dialog's own control. One
 * line from the card, so it stands before the run is read; the control keeps its place at the line's end. */
export function SettingsFact({ slot, file, error, summary, dialog }: { slot: string; file: string; error: string | null; summary: { text: string; tone: Tone | null; title: string }; dialog: ReactNode }) {
  return (
    <span className="flex h-5 min-w-0 items-center">
      {error ? (
        <span data-slot={slot} title={partFailedText(file, error)} className="min-w-0 truncate">
          <PartFailed what={file} cause={error} className="min-h-0 max-w-full flex-nowrap [&>span:last-child]:truncate" />
        </span>
      ) : (
        <span data-slot={slot} title={summary.title} className="flex min-w-0 items-center gap-2">
          {summary.tone && <Dot tone={summary.tone} />}
          <span className="min-w-0 truncate">{summary.text}</span>
        </span>
      )}
      <span aria-hidden="true" className="shrink-0 whitespace-pre text-muted-foreground">
        {" · "}
      </span>
      {dialog}
    </span>
  );
}

/** Whether the run has read back a choice: its saved one is as new as the operator's, or newer. */
const readBack = (saved: { at: string } | null | undefined, mine: { at: string }) => Boolean(saved) && Date.parse((saved as { at: string }).at) >= Date.parse(mine.at);

/** The optimistic save of a settings dialog: a change shows at once, as the overlay over the run's saved choices, until
 * the run reads it back (its `at` as new as the operator's) — then the entry is dropped and the run's choice stands; a
 * failed write takes its own entries back — a later choice on the same key keeps its place — and raises the failure's
 * toast with «Повторить». The optimistic `at` is read from the clock at the moment of the choice. */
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
  failed: { title: string; cause: (message: string) => string };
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
        notify.error(failed.title, { cause: failed.cause(e instanceof Error ? e.message : String(e)), action: { label: RETRY, onClick: () => save(changes) } });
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

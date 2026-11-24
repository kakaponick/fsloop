// The parts the run's agent-settings dialogs share — «Модели агентов» and «Критики прогона» (surfaces/critics.md →
// BLOCKS «The family's shared part»): the fact row that opens one, the dialog with its reserved description and its
// reset, a setting's 44 px row, the read-only value, the pencil square, and the optimistic save. Both dialogs are one
// family because they are built from these: they save the same way (at once, reverting with a toast on failure — rules/ui
// → Conventions 6; ui → Toggles) and mark the operator's departures from default the same way (DESIGN.md → The Pencil
// Rule). Nothing in them moves on a change (rules/ui → Strict 1): rows keep their order and height, a value its box.
import { useState, type ReactElement, type ReactNode } from "react";
import type { Tone } from "../../shared/states.ts";
import { cn } from "@/lib/utils";
import { AppDialog, Button, Dot, Hint, notify, PartFailed, partFailedText, RETRY } from "../ui/index.ts";
import { RESET_ALL } from "./words.ts";

/** The operator's own mark before his choice: the pencil square. */
export const OwnMark = () => <span data-slot="own-mark" aria-hidden="true" className="inline-block size-1.5 shrink-0 bg-pencil" />;

/** A chosen value after the pencil square. */
export const Own = ({ children }: { children: ReactNode }) => (
  <span className="inline-flex min-w-0 items-center gap-1.5">
    <OwnMark />
    <span className="truncate">{children}</span>
  </span>
);

/** A value at its default: the value, then a muted «· по умолчанию». */
export const AtDefault = ({ value, word }: { value: ReactNode; word: string }) => (
  <>
    {value} <span className="text-muted-foreground">· {word}</span>
  </>
);

/** A value where nothing changes — a closed run, an unread file, a lock's text: the trigger's box, drawn as text. */
export function SettingValue({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span data-slot="setting-value" className={cn("inline-flex h-7 items-center truncate border border-transparent px-2.5 text-sm text-foreground", className)}>
      {children}
    </span>
  );
}

/** A setting's second line: ink-3 at rest, ink-2 after the operator's change, ink-1 when a launch contradicts it. */
export type LineInk = "rest" | "changed" | "missed";
const INK: Record<LineInk, string> = { rest: "text-muted-foreground", changed: "text-ink-2", missed: "text-foreground" };

export interface SettingRowProps {
  /** The setting's key, as the file and the request name it. */
  setting: string;
  word: string;
  /** The id the select is named by, beside its value. */
  wordId?: string;
  /** Line 2's lead, in mono: the role, the lens. */
  id: string;
  /** Line 2 after the id; `title` its whole text. */
  line: ReactNode;
  title: string;
  ink: LineInk;
  /** A launch contradicted the choice: the amber dot in the margin. */
  missed: boolean;
  /** The select(s), or their values as text. */
  children: ReactNode;
}

/** A setting's row: 44 px on the list row's metrics — the margin holding only the amber dot of a mismatch, line 1 the
 * word with the control(s) at the right, line 2 the id then the status, one line cut at the end and whole in its title. */
export function SettingRow({ setting, word, wordId, id, line, title, ink, missed, children }: SettingRowProps) {
  return (
    <li data-slot="setting-row" data-key={setting} className="flex h-11 min-w-0 items-stretch">
      <span data-slot="setting-margin" className="flex w-margin shrink-0 justify-center border-r border-rule py-1">
        {missed && (
          <span className="flex h-5 items-center">
            <Dot tone="warning" />
          </span>
        )}
      </span>
      <span className="flex min-w-0 flex-1 flex-col py-1 pr-3 pl-2">
        <span id={wordId} data-slot="setting-word" className="block h-5 truncate text-sm font-semibold text-foreground">
          {word}
        </span>
        <span data-slot="setting-line" title={`${id} · ${title}`} className={cn("block h-4 truncate text-xs", INK[ink])}>
          <span className="font-mono">{id}</span> · {line}
        </span>
      </span>
      <span className="flex shrink-0 items-center gap-2">{children}</span>
    </li>
  );
}

/** The rows of one group, ruled. */
export const SettingList = ({ children, className }: { children: ReactNode; className?: string }) => (
  <ul role="list" className={cn("m-0 list-none divide-y divide-border p-0", className)}>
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
  /** Whether the operator can change the settings now; the footer stays for the whole visit it opened writable on. */
  writable: boolean;
  /** Why «Вернуть все по умолчанию» cannot run now; null — it can. */
  resetReason: string | null;
  onReset: () => void;
  className?: string;
  children: ReactNode;
}

export function SettingsDialog({ open, onOpenChange, trigger, title, description, writable, resetReason, onReset, className, children }: SettingsDialogProps) {
  const [footer, setFooter] = useState(false);
  return (
    <AppDialog
      open={open}
      onOpenChange={(next) => {
        if (next) setFooter(writable);
        onOpenChange(next);
      }}
      trigger={trigger}
      title={title}
      description={
        <span data-slot="settings-description" title={description} className="line-clamp-2 block min-h-10">
          {description}
        </span>
      }
      className={className}
      footer={
        footer && (
          <Hint label={resetReason ?? ""} disabled={!resetReason}>
            <Button variant="outline" size="md" aria-disabled={resetReason ? "true" : undefined} onClick={() => !resetReason && onReset()}>
              {RESET_ALL}
            </Button>
          </Hint>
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

/** The optimistic save of a settings dialog: a change shows at once, as the overlay over the run's saved choices, until
 * the run reads it back; a failed write takes its own entries back — a later choice on the same key keeps its place —
 * and raises the failure's toast with «Повторить». */
export function useSettingsSave<Change, C extends { at: string }>({
  now,
  choiceOf,
  write,
  failed,
}: {
  now: number;
  choiceOf: (key: string, change: Change, at: string) => C;
  /** The write; it returns the saved choices by key. */
  write: (changes: Record<string, Change>) => Promise<Record<string, C>>;
  failed: { title: string; cause: (message: string) => string };
}) {
  const [overlay, setOverlay] = useState<Record<string, C>>({});

  function save(changes: Record<string, Change>) {
    const at = new Date(now).toISOString();
    const mine = Object.fromEntries(Object.entries(changes).map(([key, change]) => [key, choiceOf(key, change, at)]));
    const settle = (o: Record<string, C>, put: Record<string, C> | null) => {
      const next = { ...o };
      for (const key of Object.keys(mine)) {
        if (next[key] !== mine[key]) continue;
        if (put?.[key]) next[key] = put[key];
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

  /** The choice a row shows: the operator's newer one until the run reads it back. */
  const shown = (key: string, saved: C | null): C | null => {
    const mine = overlay[key];
    if (!mine) return saved;
    return !saved || Date.parse(saved.at) <= Date.parse(mine.at) ? mine : saved;
  };

  return { save, shown };
}

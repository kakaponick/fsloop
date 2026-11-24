// «Модели агентов» (surfaces/models.md → CHOSEN O1): one dialog over the run page holding the nine agent roles of the
// run, each with its model — the default, or the operator's own choice after the pencil square — and the line that
// says from which launch the choice acts. A choice saves at once, like the verdict (rules/ui → Conventions 6; ui →
// Toggles): the trigger shows it before the write, a failed write puts the saved value back and raises a toast with
// «Повторить». The roles keep one order and every row its 44 px; a trigger keeps one width, so nothing moves on a
// change (rules/ui → Strict 1). A closed run, and a models.json that cannot be read, show the same rows read-only.
import { useId, useState, type ReactElement, type ReactNode } from "react";
import { Link } from "react-router-dom";
import type { ServedRun } from "../../shared/model.ts";
import { after, MODEL_WORDS, SETUP_ROLES, SETUP_STAGE, type Choice, type ModelWord, type RoleKey, type RoleModels } from "../../shared/models.ts";
import { useApi } from "@/api";
import { cn } from "@/lib/utils";
import { AppDialog, Button, CountSelect, Dot, Hint, Loading, notify, RETRY, type CountOption } from "../ui/index.ts";
import { LINK_CLASS, objectHref } from "./links.tsx";
import {
  appliedFrom,
  DEFAULT_MODEL,
  launchesByModel,
  missedText,
  MODEL_SAVE_FAILED,
  modelFailedCause,
  MODELS_CLOSED,
  MODELS_DESCRIPTION,
  MODELS_LABEL,
  modelsUnread,
  PENDING,
  RESET_ALL,
  RESET_ALL_BLOCKED,
  runningOn,
  SETUP_PASSED,
} from "./words.ts";

/** One width for every trigger and read-only value: the widest form, «sonnet · по умолчанию» (Strict 1). */
const VALUE_BOX = "w-52 justify-between";
const DEFAULT = "default";

/** The operator's own mark before his choice: the pencil square (DESIGN.md → The Pencil Rule). */
const OwnMark = () => <span data-slot="own-mark" aria-hidden="true" className="inline-block size-1.5 shrink-0 bg-pencil" />;

/** What a role's value reads: «sonnet» after the pencil square, or «opus · по умолчанию». */
function ValueText({ choice, fallback }: { choice: Choice | null; fallback: ModelWord | null }) {
  if (choice?.model)
    return (
      <span className="inline-flex items-center gap-1.5">
        <OwnMark />
        {choice.model}
      </span>
    );
  return fallback ? (
    <>
      {fallback}{" "}
      <span className="text-muted-foreground">· {DEFAULT_MODEL}</span>
    </>
  ) : (
    <>{DEFAULT_MODEL}</>
  );
}

type Overlay = Partial<Record<RoleKey, Choice>>;

/** The choice the row shows: the operator's newer one until the run reads it back. */
function shownChoice(role: RoleModels, overlay: Overlay): Choice | null {
  const mine = overlay[role.key];
  if (!mine) return role.choice;
  return !role.choice || Date.parse(role.choice.at) <= Date.parse(mine.at) ? mine : role.choice;
}

/** The row's second line: at rest the launches by model; after a change from which launch it acts; the mismatch. */
function RoleLine({ role, choice, local, run, now, onLeave }: { role: RoleModels; choice: Choice | null; local: boolean; run: ServedRun; now: number; onLeave: () => void }) {
  let ink = "text-muted-foreground";
  let title: string;
  let body: ReactNode;
  if (!choice) body = title = launchesByModel(role);
  else if (!local && role.missed && choice.model) {
    ink = "text-foreground";
    body = title = missedText(choice.model, role.missed.name, role.missed.family);
  } else if (!local && role.applied) {
    ink = "text-ink-2";
    const { before, after: tail } = appliedFrom(choice.model, role.applied.startedAt, now);
    const href = objectHref(run, { kind: "report", id: role.applied.id });
    title = `${before}${role.applied.name}${tail}`;
    body = (
      <>
        {before}
        {href ? (
          <Link to={href} className={LINK_CLASS} onClick={onLeave}>
            {role.applied.name}
          </Link>
        ) : (
          role.applied.name
        )}
        {tail}
      </>
    );
  } else {
    ink = "text-ink-2";
    const before = role.running.filter((r) => !after(r, choice.at)).map((r) => r.name);
    body = title = [PENDING, before.length ? runningOn(before) : null].filter(Boolean).join(" · ");
  }
  return (
    <span data-slot="role-line" title={`${role.key} · ${title}`} className={cn("block h-4 truncate text-xs", ink)}>
      <span className="font-mono">{role.key}</span> · {body}
    </span>
  );
}

function RoleRow({ role, choice, local, run, now, writable, blocked, onChoose, onLeave }: { role: RoleModels; choice: Choice | null; local: boolean; run: ServedRun; now: number; writable: boolean; blocked: boolean; onChoose: (model: ModelWord | null) => void; onLeave: () => void }) {
  const wordId = useId();
  const missed = !local && Boolean(role.missed && choice?.model);
  const options: CountOption[] = [{ value: DEFAULT, label: DEFAULT_MODEL, detail: role.default ?? undefined }, ...MODEL_WORDS.map((w) => ({ value: w, label: w, count: role.byModel[w] ?? 0 }))];
  const value = <ValueText choice={choice} fallback={role.default} />;
  return (
    <li data-slot="model-row" className="flex h-11 min-w-0 items-stretch">
      <span data-slot="model-margin" className="flex w-margin shrink-0 justify-center border-r border-rule py-1">
        {missed && (
          <span className="flex h-5 items-center">
            <Dot tone="warning" />
          </span>
        )}
      </span>
      <span className="flex min-w-0 flex-1 flex-col py-1 pr-3 pl-2">
        <span id={wordId} data-slot="role-word" className="block h-5 truncate text-sm font-semibold text-foreground">
          {role.word}
        </span>
        <RoleLine role={role} choice={choice} local={local} run={run} now={now} onLeave={onLeave} />
      </span>
      <span className="flex shrink-0 items-center">
        {writable ? (
          <CountSelect
            label={role.word}
            labelledBy={wordId}
            display={value}
            blocked={blocked ? SETUP_PASSED : undefined}
            value={choice?.model ?? DEFAULT}
            options={options}
            onValueChange={(next) => onChoose(next === DEFAULT ? null : (next as ModelWord))}
            className={VALUE_BOX}
          />
        ) : (
          <span data-slot="model-value" className={cn("inline-flex h-7 items-center truncate border border-transparent px-2.5 text-sm text-foreground", VALUE_BOX)}>
            {value}
          </span>
        )}
      </span>
    </li>
  );
}

export interface ModelsDialogProps {
  /** The run as read; the rows wait for it, the trigger does not. */
  run: ServedRun | null;
  now: number;
  /** The row's «изменить» / «показать»: it opens the dialog and takes focus back on close. */
  trigger: ReactElement;
}

export function ModelsDialog({ run, now, trigger }: ModelsDialogProps) {
  const api = useApi();
  const [open, setOpen] = useState(false);
  const [overlay, setOverlay] = useState<Overlay>({});
  /** Whether the dialog opened on a run the operator could change: its footer stays for the whole visit (Strict 1). */
  const [footer, setFooter] = useState(false);
  const writable = Boolean(run && !run.closed && !run.models.error);
  const setupPassed = run?.now?.stage != null && run.now.stage !== SETUP_STAGE;

  function save(changes: Partial<Record<RoleKey, ModelWord | null>>) {
    if (!run) return;
    const at = new Date(now).toISOString();
    const mine: Overlay = Object.fromEntries(Object.entries(changes).map(([role, model]) => [role, { model, at }]));
    // settles this write's own entries only: a later choice on the same role keeps its place
    const settle = (o: Overlay, put: Overlay | null): Overlay => {
      const next = { ...o };
      for (const role of Object.keys(mine) as RoleKey[]) {
        if (next[role] !== mine[role]) continue;
        if (put?.[role]) next[role] = put[role];
        else delete next[role];
      }
      return next;
    };
    setOverlay((o) => ({ ...o, ...mine }));
    void (async () => {
      try {
        const saved = await api.models({ run: run.key, models: changes });
        setOverlay((o) => settle(o, saved.models));
      } catch (e) {
        setOverlay((o) => settle(o, null));
        notify.error(MODEL_SAVE_FAILED, { cause: modelFailedCause(e instanceof Error ? e.message : String(e)), action: { label: RETRY, onClick: () => save(changes) } });
      }
    })();
  }

  const roles = run?.models.roles ?? [];
  const shown = roles.map((role) => ({ role, choice: shownChoice(role, overlay) }));
  const off = shown.filter(({ choice }) => choice?.model).map(({ role }) => role.key);
  const resetAll = () => {
    if (off.length && writable) save(Object.fromEntries(off.map((key) => [key, null])));
  };
  const choose = (key: RoleKey, from: Choice | null, model: ModelWord | null) => {
    if ((from?.model ?? null) !== model) save({ [key]: model });
  };

  const description = !run ? MODELS_DESCRIPTION : run.closed ? MODELS_CLOSED : run.models.error ? modelsUnread(run.models.error) : MODELS_DESCRIPTION;
  const resetReason = !writable ? MODELS_CLOSED : off.length ? null : RESET_ALL_BLOCKED;

  return (
    <AppDialog
      open={open}
      onOpenChange={(next) => {
        if (next) setFooter(writable);
        setOpen(next);
      }}
      trigger={trigger}
      title={MODELS_LABEL}
      description={
        // two lines held for the longest of its texts, so a closing run's shorter one moves no row (Strict 1)
        <span data-slot="models-description" title={description} className="line-clamp-2 block min-h-10">
          {description}
        </span>
      }
      className="max-w-160"
      footer={
        footer && (
          <Hint label={resetReason ?? ""} disabled={!resetReason}>
            <Button variant="outline" size="md" aria-disabled={resetReason ? "true" : undefined} onClick={resetAll}>
              {RESET_ALL}
            </Button>
          </Hint>
        )
      }
    >
      {run ? (
        <ul role="list" className="m-0 list-none divide-y divide-border border-y border-border p-0">
          {shown.map(({ role, choice }) => (
            <RoleRow
              key={role.key}
              role={role}
              choice={choice}
              local={choice !== role.choice}
              run={run}
              now={now}
              writable={writable}
              blocked={setupPassed && SETUP_ROLES.includes(role.key)}
              onChoose={(model) => choose(role.key, choice, model)}
              onLeave={() => setOpen(false)}
            />
          ))}
        </ul>
      ) : (
        // the nine rows' height, 9 × 44 px, so the rows land without a shift
        <Loading className="h-99" />
      )}
    </AppDialog>
  );
}

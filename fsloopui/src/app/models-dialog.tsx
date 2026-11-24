// «Модели агентов» (surfaces/models.md → CHOSEN O1): one dialog over the run page holding the nine agent roles of the
// run, each with its model — the default, or the operator's own choice after the pencil square — and the line that
// says from which launch the choice acts. Built from the parts it shares with «Критики прогона» (agent-settings.tsx):
// a choice saves at once, a failed write puts the saved value back and raises a toast with «Повторить». The roles keep
// one order and every row its 44 px; a trigger keeps one width, so nothing moves on a change (rules/ui → Strict 1). A
// closed run, and a models.json that cannot be read, show the same rows read-only.
import { useId, useState, type ReactElement, type ReactNode } from "react";
import { Link } from "react-router-dom";
import type { ServedRun } from "../../shared/model.ts";
import { after, MODEL_WORDS, SETUP_ROLES, SETUP_STAGE, type Choice, type ModelWord, type RoleKey, type RoleModels } from "../../shared/models.ts";
import { useApi } from "@/api";
import { CountSelect, Loading, type CountOption } from "../ui/index.ts";
import { AtDefault, Own, SettingList, SettingRow, SettingsDialog, SettingValue, useSettingsSave, type LineInk } from "./agent-settings.tsx";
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
  RESET_ALL_BLOCKED,
  runningOn,
  SETUP_PASSED,
} from "./words.ts";

/** One width for every trigger and read-only value: the widest form, «sonnet · по умолчанию» (Strict 1). */
const VALUE_BOX = "w-52 justify-between";
const DEFAULT = "default";

/** What a role's value reads: «sonnet» after the pencil square, or «opus · по умолчанию». */
function ValueText({ choice, fallback }: { choice: Choice | null; fallback: ModelWord | null }) {
  if (choice?.model) return <Own>{choice.model}</Own>;
  return fallback ? <AtDefault value={fallback} word={DEFAULT_MODEL} /> : <>{DEFAULT_MODEL}</>;
}

/** The row's second line: at rest the launches by model; after a change from which launch it acts; the mismatch. */
function roleLine(role: RoleModels, choice: Choice | null, local: boolean, run: ServedRun, now: number, onLeave: () => void): { ink: LineInk; title: string; body: ReactNode } {
  if (!choice) {
    const text = launchesByModel(role);
    return { ink: "rest", title: text, body: text };
  }
  if (!local && role.missed && choice.model) {
    const text = missedText(choice.model, role.missed.name, role.missed.family);
    return { ink: "missed", title: text, body: text };
  }
  if (!local && role.applied) {
    const { before, after: tail } = appliedFrom(choice.model, role.applied.startedAt, now);
    const href = objectHref(run, { kind: "report", id: role.applied.id });
    return {
      ink: "changed",
      title: `${before}${role.applied.name}${tail}`,
      body: (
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
      ),
    };
  }
  const before = role.running.filter((r) => !after(r, choice.at)).map((r) => r.name);
  const text = [PENDING, before.length ? runningOn(before) : null].filter(Boolean).join(" · ");
  return { ink: "changed", title: text, body: text };
}

function RoleRow({ role, choice, local, run, now, writable, blocked, onChoose, onLeave }: { role: RoleModels; choice: Choice | null; local: boolean; run: ServedRun; now: number; writable: boolean; blocked: boolean; onChoose: (model: ModelWord | null) => void; onLeave: () => void }) {
  const wordId = useId();
  const options: CountOption[] = [{ value: DEFAULT, label: DEFAULT_MODEL, detail: role.default ?? undefined }, ...MODEL_WORDS.map((w) => ({ value: w, label: w, count: role.byModel[w] ?? 0 }))];
  const value = <ValueText choice={choice} fallback={role.default} />;
  const line = roleLine(role, choice, local, run, now, onLeave);
  return (
    <SettingRow setting={role.key} word={role.word} wordId={wordId} id={role.key} line={line.body} title={line.title} ink={line.ink} missed={line.ink === "missed"}>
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
        <SettingValue className={VALUE_BOX}>{value}</SettingValue>
      )}
    </SettingRow>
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
  const writable = Boolean(run && !run.closed && !run.models.error);
  const setupPassed = run?.now?.stage != null && run.now.stage !== SETUP_STAGE;
  const { save, shown } = useSettingsSave<ModelWord | null, Choice>({
    now,
    choiceOf: (_, model, at) => ({ model, at }),
    write: async (models) => (await api.models({ run: run?.key ?? "", models: models as Partial<Record<RoleKey, ModelWord | null>> })).models as Record<string, Choice>,
    failed: { title: MODEL_SAVE_FAILED, cause: modelFailedCause },
  });

  const roles = run?.models.roles ?? [];
  const rows = roles.map((role) => ({ role, choice: shown(role.key, role.choice) }));
  const off = rows.filter(({ choice }) => choice?.model).map(({ role }) => role.key);
  const description = !run ? MODELS_DESCRIPTION : run.closed ? MODELS_CLOSED : run.models.error ? modelsUnread(run.models.error) : MODELS_DESCRIPTION;

  return (
    <SettingsDialog
      open={open}
      onOpenChange={setOpen}
      trigger={trigger}
      title={MODELS_LABEL}
      description={description}
      writable={writable}
      resetReason={!writable ? MODELS_CLOSED : off.length ? null : RESET_ALL_BLOCKED}
      onReset={() => save(Object.fromEntries(off.map((key) => [key, null])))}
      className="max-w-160"
    >
      {run ? (
        <SettingList className="border-y border-border">
          {rows.map(({ role, choice }) => (
            <RoleRow
              key={role.key}
              role={role}
              choice={choice}
              local={choice !== role.choice}
              run={run}
              now={now}
              writable={writable}
              blocked={setupPassed && SETUP_ROLES.includes(role.key)}
              onChoose={(model) => (choice?.model ?? null) !== model && save({ [role.key]: model })}
              onLeave={() => setOpen(false)}
            />
          ))}
        </SettingList>
      ) : (
        // the nine rows' height, 9 × 44 px, so the rows land without a shift
        <Loading className="h-99" />
      )}
    </SettingsDialog>
  );
}

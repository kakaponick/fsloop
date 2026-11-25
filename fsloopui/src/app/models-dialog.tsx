// «Модели агентов» (surfaces/models.md → CHOSEN O1): one dialog over the run page holding the nine agent roles of the
// run, each named once, with its model — at its default the value alone and «по умолчанию» on line 2, the operator's
// own choice after the pencil square — and the line that says from which launch the choice acts. Built from the parts
// it shares with «Критики прогона» (agent-settings.tsx): a choice saves at once, a failed write puts the saved value
// back and raises a toast with «Повторить». The roles keep one order and every row its 44 px; every value keeps one
// box, so nothing moves on a change (rules/ui → Strict 1). A closed run, and a models.json that cannot be read, show
// the same rows read-only; a setup role past its stage shows its value as text.
import { useId, useState, type ReactElement } from "react";
import type { ServedRun } from "../../shared/model.ts";
import { after, MODEL_WORDS, ROLES, SETUP_ROLES, SETUP_STAGE, type Choice, type ModelWord, type RoleKey, type RoleModels } from "../../shared/models.ts";
import { useApi } from "@/api";
import { CountSelect, Dash, type CountOption } from "../ui/index.ts";
import { launchLine, lineId, Own, ownLabel, SettingList, SettingRow, SettingsDialog, settingsHeight, SettingsLoading, SettingValue, textLine, useSettingsSave, type Line } from "./agent-settings.tsx";
import {
  atDefault,
  BY_DEFAULT,
  defaultDetail,
  inRoleRow,
  missedLaunch,
  MODEL_SAVE_FAILED,
  modelFailedCause,
  MODELS_CLOSED,
  MODELS_DESCRIPTION,
  MODELS_LABEL,
  modelsResetAsk,
  modelsUnread,
  otherLaunches,
  PENDING,
  RESET_ALL_BLOCKED,
  runningOn,
  SETUP_LINE,
  sinceLaunch,
} from "./words.ts";

/** One box for every trigger and read-only value, sized to the widest real value — «■ sonnet» — and the chevron
 * (craft-4), so a change moves nothing (Strict 1). */
const VALUE_BOX = "w-25 justify-between";
const DEFAULT = "default";
/** The rows before the run is read: nine of them; the rows rule themselves. */
const LOADING_HEIGHT = settingsHeight({ rows: ROLES.length, borders: 0 });

/** What a role's value reads: «sonnet» after the pencil square, or at its default the value alone, «opus» — one form
 * of a default with «Критики прогона» (craft-11); a role whose agent names no model, «—». */
function ValueText({ choice, fallback }: { choice: Choice | null; fallback: ModelWord | null }) {
  if (choice?.model) return <Own>{choice.model}</Own>;
  return fallback ?? <Dash />;
}

/** The row's second line (craft-2): at rest «по умолчанию», then only what the trigger does not say — launches on
 * another model, launches running; after a change from which launch it acts; the mismatch; a setup role past its
 * stage, that it no longer launches. A launch is named without the role word the row already reads. */
function roleLine(role: RoleModels, choice: Choice | null, local: boolean, blocked: boolean, run: ServedRun, now: number, onLeave: () => void): Line {
  if (blocked) return textLine("rest", SETUP_LINE);
  const names = (rs: readonly { name: string }[]) => rs.map((r) => inRoleRow(r.name, role.word));
  if (!choice) return textLine("rest", atDefault([otherLaunches(role, role.default), role.running.length ? runningOn(names(role.running), { already: false }) : null].filter(Boolean).join(" · ") || null));
  const named = (l: { id: string; name: string }) => ({ id: l.id, name: inRoleRow(l.name, role.word) });
  // the amber dot marks the mismatch; its line keeps the changed ink — one step for a changed state (cand-2)
  if (!local && role.missed && choice.model) return launchLine("changed", run, named(role.missed), missedLaunch(role.missed.family), onLeave);
  const own = (text: string) => (choice.model ? text : atDefault(text, " "));
  if (!local && role.applied) {
    const words = sinceLaunch(role.applied.startedAt, now);
    return launchLine("changed", run, named(role.applied), { ...words, before: own(words.before) }, onLeave);
  }
  const before = names(role.running.filter((r) => !after(r, choice.at)));
  return textLine("changed", [own(PENDING), before.length ? runningOn(before) : null].filter(Boolean).join(" · "));
}

function RoleRow({ role, choice, local, run, now, writable, blocked, onChoose, onLeave }: { role: RoleModels; choice: Choice | null; local: boolean; run: ServedRun; now: number; writable: boolean; blocked: boolean; onChoose: (model: ModelWord | null) => void; onLeave: () => void }) {
  const wordId = useId();
  const options: CountOption[] = [{ value: DEFAULT, label: BY_DEFAULT, detail: defaultDetail(role.default) }, ...MODEL_WORDS.map((w) => ({ value: w, label: w, count: role.byModel[w] ?? 0 }))];
  const value = <ValueText choice={choice} fallback={role.default} />;
  const line = roleLine(role, choice, local, blocked, run, now, onLeave);
  const missed = !local && Boolean(role.missed && choice?.model) && !blocked;
  return (
    <SettingRow setting={role.key} word={role.word} wordId={wordId} alias={role.key} line={line.body} title={line.title} ink={line.ink} missed={missed}>
      {writable && !blocked ? (
        <CountSelect label={role.word} labelledBy={ownLabel(wordId, Boolean(choice?.model))} describedBy={lineId(wordId)} display={value} value={choice?.model ?? DEFAULT} options={options} onValueChange={(next) => onChoose(next === DEFAULT ? null : (next as ModelWord))} className={VALUE_BOX} />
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
  const roles = run?.models.roles ?? [];
  const { save, shown } = useSettingsSave<ModelWord | null, Choice, RoleKey>({
    saved: Object.fromEntries(roles.map((role) => [role.key, role.choice])),
    choiceOf: (_, model, at) => ({ model, at }),
    write: async (models) => (await api.models({ run: run?.key ?? "", models })).models,
    failed: { title: MODEL_SAVE_FAILED, cause: modelFailedCause },
  });

  const rows = roles.map((role) => ({ role, ...shown(role.key) }));
  const off = rows.filter(({ choice }) => choice?.model).map(({ role }) => role.key);
  const description = !run ? MODELS_DESCRIPTION : run.closed ? MODELS_CLOSED : run.models.error ? modelsUnread(run.models.error) : MODELS_DESCRIPTION;

  return (
    <SettingsDialog
      open={open}
      onOpenChange={setOpen}
      trigger={trigger}
      title={MODELS_LABEL}
      description={description}
      writable={run ? writable : null}
      resetReason={!writable ? MODELS_CLOSED : off.length ? null : RESET_ALL_BLOCKED}
      resetAsk={modelsResetAsk(off.length)}
      onReset={() => save(Object.fromEntries(off.map((key) => [key, null])))}
      className="max-w-160"
    >
      {run ? (
        <SettingList>
          {rows.map(({ role, choice, local }) => (
            <RoleRow
              key={role.key}
              role={role}
              choice={choice}
              local={local}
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
        <SettingsLoading height={LOADING_HEIGHT} />
      )}
    </SettingsDialog>
  );
}

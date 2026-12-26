// «Модели агентов» (surfaces/models.md → CHOSEN O1): one dialog over the run page holding the agent roles the run can
// still launch, each named once, with its model — at its default the value alone, the operator's own choice after the
// pencil square, the description saying which is which once — and the line that says what the role does at rest and,
// after a change, from which launch the choice acts. Built from the parts it shares with «Критики прогона»
// (agent-settings.tsx): a choice saves at once, a failed write puts the saved value back and raises a toast naming the
// role, with «Повторить». The roles keep one order and every row its 44 px; every value keeps one box, so nothing moves
// on a change (rules/ui → Strict 1). A closed run, and a models.json that cannot be read, show the same rows read-only;
// a setup role past its stage, and on a closed run, has no row (improve-5, p3 craft-2: it launches no more), the rows
// taken once as the dialog opens.
import { useId, useState, type ReactElement } from "react";
import type { ServedRun } from "../../shared/model.ts";
import { after, MODEL_WORDS, ROLES, SETUP_ROLES, SETUP_STAGE, type Choice, type ModelWord, type RoleKey, type RoleModels } from "../../shared/models.ts";
import { useApi } from "@/api";
import { CountSelect, Dash, type CountOption } from "../ui/index.ts";
import { ChoiceText, launchLine, lineId, ownLabel, settingsCauses, SettingList, SettingRow, SettingsDialog, settingsHeight, SettingValue, textLine, useHeldRows, useSettingsSave, type Line } from "./agent-settings.tsx";
import {
  BY_DEFAULT,
  DEFAULT_PENDING,
  defaultDetail,
  defaultModel,
  inRoleRow,
  launchCount,
  missedLaunch,
  MODEL_UNRECORDED,
  modelFailedCause,
  MODELS_SETTINGS,
  modelSaveFailed,
  modelsResetAsk,
  NOT_ACTED,
  otherLaunches,
  PENDING,
  ROLE_DOES,
  runningOn,
  SETUP_PASSED,
  sinceLaunch,
  TELL_THE_RUN,
  type AroundLaunch,
} from "./settings-words.ts";
import { MODELS_LABEL } from "./words.ts";

/** One box for every trigger and read-only value, sized to the widest real value — «■ sonnet» — and the chevron
 * (craft-4), so a change moves nothing (Strict 1). */
const VALUE_BOX = "w-25 justify-between";
const DEFAULT = "default";
/** Every role's row, the box the rows keep while the run is read and after. */
const LOADING_HEIGHT = settingsHeight({ rows: ROLES.length });
const wordOf = (key: RoleKey): string => ROLES.find((r) => r.key === key)?.word ?? key;

const parts = (...said: (string | null)[]): string => said.filter(Boolean).join(" · ");

/** The row's second line: at rest what the role does (critics craft-2: one form across the family), then only what
 * the trigger does not say — launches on another model, launches running; after a change from which launch it acts and
 * the default it would return to (p3 craft-3), after a return to the default at rest again once a launch has followed
 * (craft-19); the mismatch, its ask kept whole (improve-14) and taking the default's room, which then stands in the
 * value's title. On a closed run each state says what became of the choice: nothing is still to launch, run or be asked
 * (p3 craft-1). A launch is named without the role word the row already reads. */
function roleLine(role: RoleModels, choice: Choice | null, local: boolean, run: ServedRun, now: number, gone: boolean, onLeave: () => void): Line {
  const names = (rs: readonly { name: string }[]) => rs.map((r) => inRoleRow(r.name, role.word));
  const running = run.closed ? [] : role.running;
  const rest = () => textLine("rest", parts(ROLE_DOES[role.key], otherLaunches(role, role.default), running.length ? runningOn(names(running), { already: false }) : null));
  // a setup role held past its stage launches no more; a closed run's rows say it all by the description
  const past = gone && !run.closed ? textLine("rest", SETUP_PASSED) : null;
  if (!choice || (!choice.model && !local && role.applied)) return past ?? rest();
  const named = (l: { id: string; name: string }) => ({ id: l.id, name: inRoleRow(l.name, role.word) });
  const byDefault = defaultModel(role.default, choice.model);
  const then = (words: AroundLaunch): AroundLaunch => (byDefault ? { ...words, after: `${words.after} · ${byDefault}` } : words);
  // the amber dot marks the mismatch; its line keeps the changed ink — one step for a changed state (cand-2)
  if (!local && role.missed && choice.model) {
    const words = missedLaunch(role.missed.family);
    return launchLine("changed", run, named(role.missed), run.closed ? then(words) : words, onLeave, TELL_THE_RUN);
  }
  if (!local && role.applied) return launchLine("changed", run, named(role.applied), then(sinceLaunch(role.applied.startedAt, now)), onLeave);
  if (run.closed) {
    // back at the default with no launch since: nothing differs from it
    if (!choice.model) return rest();
    const followed = run.launches.some((l) => l.agent === role.key && after(l, choice.at));
    return textLine("changed", parts(followed ? MODEL_UNRECORDED : NOT_ACTED, byDefault));
  }
  if (past) return past;
  const before = names(running.filter((r) => !after(r, choice.at)));
  return textLine("changed", parts(choice.model ? PENDING : DEFAULT_PENDING, byDefault, before.length ? runningOn(before) : null));
}

function RoleRow({ role, choice, local, run, now, gone, writable, onChoose, onLeave }: { role: RoleModels; choice: Choice | null; local: boolean; run: ServedRun; now: number; /** The role launches no more. */ gone: boolean; writable: boolean; onChoose: (model: ModelWord | null) => void; onLeave: () => void }) {
  const wordId = useId();
  // the launches so far with their noun, a model the role never ran on alone (p3 craft-4)
  const options: CountOption[] = [{ value: DEFAULT, label: BY_DEFAULT, detail: defaultDetail(role.default, Boolean(run.models.fast)) }, ...MODEL_WORDS.map((w) => ({ value: w, label: w, detail: launchCount(role.byModel[w]) }))];
  const line = roleLine(role, choice, local, run, now, gone, onLeave);
  const missed = !local && Boolean(role.missed && choice?.model);
  // the chosen model, else the default alone, «—» where the agent names none (craft-11); the default a choice replaced
  // stands in its title where the ask takes its room on the line
  const own = Boolean(choice?.model);
  const value = { own, byDefault: line.ask ? defaultModel(role.default, choice?.model ?? null) : null, children: choice?.model ?? role.default ?? <Dash /> };
  return (
    <SettingRow setting={role.key} word={role.word} wordId={wordId} alias={role.key} line={line.body} title={line.title} ink={line.ink} ask={line.ask} missed={missed}>
      {writable && !gone ? (
        <CountSelect label={role.word} labelledBy={ownLabel(wordId, own)} describedBy={lineId(wordId)} display={<ChoiceText {...value} />} value={choice?.model ?? DEFAULT} options={options} onValueChange={(next) => onChoose(next === DEFAULT ? null : (next as ModelWord))} className={VALUE_BOX} />
      ) : (
        <SettingValue {...value} className={VALUE_BOX} />
      )}
    </SettingRow>
  );
}

export interface ModelsDialogProps {
  /** The run as read; the rows wait for it, the trigger does not. */
  run: ServedRun | null;
  now: number;
  /** The control that opens the dialog, named by its title; it takes focus back on close. */
  trigger: ReactElement;
}

export function ModelsDialog({ run, now, trigger }: ModelsDialogProps) {
  const api = useApi();
  const [open, setOpen] = useState(false);
  const writable = Boolean(run && !run.closed && !run.models.error);
  // a closed run has no stage and launches no setup role either (p3 craft-2)
  const setupPassed = Boolean(run?.closed) || (run?.now?.stage != null && run.now.stage !== SETUP_STAGE);
  const gone = (key: RoleKey) => setupPassed && SETUP_ROLES.includes(key);
  const kept = useHeldRows(open, run && ROLES.map((r) => r.key).filter((key) => !gone(key)));
  const roles = (run?.models.roles ?? []).filter((role) => kept.includes(role.key));
  const { save, shown } = useSettingsSave<ModelWord | null, Choice, RoleKey>({
    saved: Object.fromEntries(roles.map((role) => [role.key, role.choice])),
    choiceOf: (_, model, at) => ({ model, at }),
    write: async (models) => (await api.models({ run: run?.key ?? "", models })).models,
    failed: { title: (keys) => modelSaveFailed(keys.map(wordOf)), cause: modelFailedCause },
  });

  const rows = roles.map((role) => ({ role, ...shown(role.key) }));
  const off = rows.filter(({ role, choice }) => choice?.model && !gone(role.key)).map(({ role }) => role.key);
  const { description, resetReason } = settingsCauses(run && { closed: Boolean(run.closed), error: run.models.error }, MODELS_SETTINGS, off.length);

  return (
    <SettingsDialog
      open={open}
      onOpenChange={setOpen}
      trigger={trigger}
      title={MODELS_LABEL}
      description={description}
      writable={run ? writable : null}
      loadingHeight={LOADING_HEIGHT}
      resetReason={resetReason}
      resetAsk={modelsResetAsk(off.length)}
      onReset={() => save(Object.fromEntries(off.map((key) => [key, null])))}
      className="max-w-160"
    >
      {run && (
        <SettingList>
          {rows.map(({ role, choice, local }) => (
            <RoleRow
              key={role.key}
              role={role}
              choice={choice}
              local={local}
              run={run}
              now={now}
              gone={gone(role.key)}
              writable={writable}
              onChoose={(model) => (choice?.model ?? null) !== model && save({ [role.key]: model })}
              onLeave={() => setOpen(false)}
            />
          ))}
        </SettingList>
      )}
    </SettingsDialog>
  );
}

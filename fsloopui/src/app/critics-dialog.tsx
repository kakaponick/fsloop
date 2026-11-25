// «Критики прогона» (surfaces/critics.md → CHOSEN O1): the sibling of «Модели агентов», built from the parts the two
// share (agent-settings.tsx). Every critic launch the run can still make, by stage in the run's order — each with its
// default, the operator's own choice after the pencil square, and as text with its reason on line 2 where a gate needs
// it («обязателен») — and last how the design critic runs its reviews A and B. A lens the run never launches has no
// row, and a stage left with none no heading (improve-5, improve-6). At rest line 2 says what the critic does, then
// how often it ran (craft-1). Nothing is folded (ui → Glossary: a setting stays in view); the stage headings stick in
// the dialog's scroller. A choice saves at once and says from which stage it acts; a closed run and a critics.json that
// cannot be read show the same rows read-only.
import { useId, useState, type ReactElement, type ReactNode } from "react";
import {
  abChanged,
  ASSESSMENTS,
  launchedLenses,
  LENSES,
  lockText,
  MODES,
  modesOf,
  passOf,
  resetKeys,
  STAGES,
  stageOf,
  type AssessmentChoice,
  type AssessmentKey,
  type AssessmentRow,
  type LensChoice,
  type LensKey,
  type LensRow,
  type Mode,
} from "../../shared/critics.ts";
import type { ServedRun } from "../../shared/model.ts";
import { after, MODEL_WORDS, type ModelWord } from "../../shared/models.ts";
import { useApi, type CriticsBody } from "@/api";
import { CountSelect, GROUP_HEADING, GroupHeading, type CountOption } from "../ui/index.ts";
import { launchLine, lineId, Own, ownLabel, SettingList, SettingRow, SettingsDialog, settingsHeight, SettingValue, textLine, useSettingsSave, type Line } from "./agent-settings.tsx";
import {
  AB_DOES,
  AB_GROUP,
  AB_PENDING,
  abMissed,
  abSpend,
  BY_DEFAULT,
  CRITICS_CLOSED,
  CRITICS_DESCRIPTION,
  CRITICS_TITLE,
  CRITICS_UNREAD_RESET,
  criticsFailedCause,
  criticsResetAsk,
  criticsSaveFailed,
  criticsUnread,
  INLINE_LINE,
  inlineModel,
  LENS_DOES,
  LENS_LOCKED,
  LENS_OFF,
  LENS_RUN,
  lensLaunches,
  lensMissed,
  MODE_LABEL,
  MODE_WORD,
  MODEL_LABEL,
  offSince,
  RESET_ALL_CRITICS_BLOCKED,
  runningOn,
  sinceLaunch,
  TELL_THE_RUN,
} from "./words.ts";

/** One width per control at its widest form, so a change moves nothing (Strict 1): a lens's «■ не запускать», its
 * «обязателен» as text; the assessment's «■ в контексте критика», its model «как у критика · sonnet» as text. */
const LENS_BOX = "w-36 justify-between";
const MODE_BOX = "w-48 justify-between";
const MODEL_BOX = "w-44 justify-between";
/** The lens select's values; the model's when the agent file names no default. */
const RUN = "run";
const OFF = "off";
const DEFAULT = "default";

type AbChange = { mode: Mode | null; model: ModelWord | null };
type Change = false | null | AbChange;
type Choice = LensChoice | AssessmentChoice;
type Key = LensKey | AssessmentKey;

/** A row's line 2, and whether a launch went against the choice (the amber dot). */
type RowLine = Line & { missed?: boolean };
const text = textLine;

/** Every row the dialog can hold — every lens, and the assessments with their line across, under the six stage headings
 * and the A/B heading with its fact, the list ruled below —: the box the rows keep while the run is read and after. */
const LOADING_HEIGHT = settingsHeight({ rows: LENSES.length, acrossRows: ASSESSMENTS.length, headings: STAGES.length, factHeadings: 1, borders: 1 });
const wordOf = (key: Key): string => LENSES.find((l) => l.key === key)?.word ?? ASSESSMENTS.find((a) => a.key === key)?.word ?? key;

/** A lens's second line: why it is fixed; at rest what it does and its launches, if any (craft-1, improve-4); after a
 * change from which stage it acts, with a critic still running on the old setup; once applied the pass or the launch;
 * the mismatch, its ask kept whole (improve-14). */
function lensLine(row: LensRow, choice: LensChoice | null, local: boolean, run: ServedRun, now: number, onLeave: () => void): RowLine {
  if (row.locked) return text("rest", lockText(row.locked));
  if (!choice) return text("rest", [LENS_DOES[row.key].does, lensLaunches(row.launches)].filter(Boolean).join(" · "));
  const off = choice.run === false;
  if (!local && off && row.missed) return { ...launchLine("changed", run, row.missed, lensMissed, onLeave, TELL_THE_RUN), missed: true };
  if (!local && off && row.applied?.kind === "stage") return text("changed", offSince(passOf(row.applied.stage), row.applied.at, now));
  if (!local && !off && row.applied?.kind === "launch") return launchLine("changed", run, row.applied, sinceLaunch(row.applied.startedAt, now), onLeave);
  const stage = stageOf(row.stage);
  const running = row.running.filter((r) => !after(r, choice.at)).map((r) => r.name);
  return text("changed", [off ? `${stage.next} — ${LENS_DOES[row.key].lost}` : stage.next, running.length ? runningOn(running) : null].filter(Boolean).join(" · "));
}

const LENS_OPTIONS: CountOption[] = [
  { value: RUN, label: LENS_RUN, detail: BY_DEFAULT },
  { value: OFF, label: LENS_OFF },
];

function LensRowView({ row, choice, local, run, now, writable, onChoose, onLeave }: { row: LensRow; choice: LensChoice | null; local: boolean; run: ServedRun; now: number; writable: boolean; onChoose: (run: false | null) => void; onLeave: () => void }) {
  const wordId = useId();
  const off = choice?.run === false;
  const value = off ? <Own>{LENS_OFF}</Own> : LENS_RUN;
  const line = lensLine(row, choice, local, run, now, onLeave);
  let control: ReactNode;
  if (row.locked) control = <SettingValue className={LENS_BOX}>{LENS_LOCKED}</SettingValue>;
  else if (writable)
    control = <CountSelect label={row.word} labelledBy={ownLabel(wordId, off)} describedBy={lineId(wordId)} display={value} value={off ? OFF : RUN} options={LENS_OPTIONS} onValueChange={(next) => onChoose(next === OFF ? false : null)} className={LENS_BOX} />;
  else control = <SettingValue className={LENS_BOX}>{value}</SettingValue>;
  return (
    <SettingRow setting={row.key} word={row.word} wordId={wordId} alias={row.lens} line={line.body} title={line.title} ink={line.ink} ask={line.ask} missed={line.missed === true}>
      {control}
    </SettingRow>
  );
}

/** An assessment's second line: at rest what it does (craft-1); in context, what that costs; after a change from
 * which launch it acts; the mismatch the recorded sub-agents show, its ask kept whole. */
function abLine(row: AssessmentRow, choice: AssessmentChoice | null, local: boolean, run: ServedRun, now: number, onLeave: () => void): RowLine {
  if (!choice || (!local && !abChanged(choice))) return text("rest", AB_DOES[row.key]);
  if (!local && row.missed) return { ...launchLine("changed", run, row.missed, abMissed(row.missed), onLeave, TELL_THE_RUN), missed: true };
  if (choice.mode === "inline") return text("changed", INLINE_LINE);
  if (!local && row.applied) return launchLine("changed", run, row.applied, sinceLaunch(row.applied.startedAt, now), onLeave);
  return text("changed", AB_PENDING);
}

function AssessmentRowView({
  row,
  choice,
  local,
  run,
  now,
  writable,
  abDefault,
  criticModel,
  onChoose,
  onLeave,
}: {
  row: AssessmentRow;
  choice: AssessmentChoice | null;
  local: boolean;
  run: ServedRun;
  now: number;
  writable: boolean;
  abDefault: ModelWord | null;
  criticModel: ModelWord | null;
  onChoose: (change: AbChange) => void;
  onLeave: () => void;
}) {
  const wordId = useId();
  const modeId = useId();
  const modelId = useId();
  const word = wordOf(row.key);
  const mode = choice?.mode ?? null;
  const model = choice?.model ?? null;
  // craft-6: the default is a marked value, never a second entry beside it; A offers no «не запускать» it cannot take
  const modeOptions: CountOption[] = modesOf(row.key).map((m) => ({ value: m, label: MODE_WORD[m], ...(m === "isolated" ? { detail: BY_DEFAULT } : {}) }));
  const modelOptions: CountOption[] = [...(abDefault ? [] : [{ value: DEFAULT, label: BY_DEFAULT }]), ...MODEL_WORDS.map((w) => ({ value: w, label: w, ...(w === abDefault ? { detail: BY_DEFAULT } : {}) }))];
  const modeValue = mode ? <Own>{MODE_WORD[mode]}</Own> : MODE_WORD.isolated;
  const modelValue = model ? <Own>{model}</Own> : (abDefault ?? BY_DEFAULT);
  // each select named by the row's word, its field and — the operator's own — «ваш выбор» (craft-7: the values alone)
  const named = (field: string, own: boolean) => `${wordId} ${field}${own ? ` ${wordId}-own` : ""}`;
  const line = abLine(row, choice, local, run, now, onLeave);

  let modelBox: ReactNode;
  if (mode === "inline") modelBox = <SettingValue className={MODEL_BOX}>{inlineModel(criticModel)}</SettingValue>;
  else if (mode === "off") modelBox = <SettingValue className={MODEL_BOX}>—</SettingValue>;
  else if (writable)
    modelBox = (
      <CountSelect
        label={MODEL_LABEL}
        labelledBy={named(modelId, model !== null)}
        describedBy={lineId(wordId)}
        display={modelValue}
        value={model ?? abDefault ?? DEFAULT}
        options={modelOptions}
        onValueChange={(next) => onChoose({ mode, model: next === abDefault ? null : (MODEL_WORDS.find((w) => w === next) ?? null) })}
        className={MODEL_BOX}
      />
    );
  else modelBox = <SettingValue className={MODEL_BOX}>{modelValue}</SettingValue>;

  return (
    <SettingRow setting={row.key} word={word} wordId={wordId} line={line.body} title={line.title} ink={line.ink} ask={line.ask} missed={line.missed === true} across>
      <span id={modeId} hidden>
        {MODE_LABEL}
      </span>
      <span id={modelId} hidden>
        {MODEL_LABEL}
      </span>
      {writable ? (
        <CountSelect
          label={MODE_LABEL}
          labelledBy={named(modeId, mode !== null)}
          describedBy={lineId(wordId)}
          display={modeValue}
          value={mode ?? "isolated"}
          options={modeOptions}
          onValueChange={(next) => onChoose({ mode: next === "isolated" ? null : (MODES.find((m) => m === next) ?? null), model })}
          className={MODE_BOX}
        />
      ) : (
        <SettingValue className={MODE_BOX}>{modeValue}</SettingValue>
      )}
      {modelBox}
    </SettingRow>
  );
}

export interface CriticsDialogProps {
  /** The run as read; the rows wait for it, the trigger does not. */
  run: ServedRun | null;
  now: number;
  /** The control that opens the dialog, named by its title; it takes focus back on close. */
  trigger: ReactElement;
}

const lensChoice = (c: Choice | null): LensChoice | null => (c && "run" in c ? c : null);
const abChoice = (c: Choice | null): AssessmentChoice | null => (c && "mode" in c ? c : null);

export function CriticsDialog({ run, now, trigger }: CriticsDialogProps) {
  const api = useApi();
  const [open, setOpen] = useState(false);
  const writable = Boolean(run && !run.closed && !run.critics.error);
  const critics = run?.critics;
  const { save, shown } = useSettingsSave<Change, Choice, Key>({
    saved: Object.fromEntries([...(critics?.lenses ?? []), ...(critics?.assessments ?? [])].map((row) => [row.key, row.choice])),
    choiceOf: (_, change, at) => (change ? { ...change, at } : { run: change, at }),
    write: async (changes) => {
      const body: CriticsBody = { run: run?.key ?? "" };
      for (const { key } of LENSES) {
        const change = changes[key];
        if (change === false || change === null) body.lenses = { ...body.lenses, [key]: change };
      }
      for (const { key } of ASSESSMENTS) {
        const change = changes[key];
        if (change) body.assessments = { ...body.assessments, [key]: change };
      }
      const saved = await api.critics(body);
      return { ...saved.critics.lenses, ...saved.critics.assessments };
    },
    failed: { title: (keys) => criticsSaveFailed(keys.map(wordOf)), cause: criticsFailedCause },
  });

  const lenses = launchedLenses(critics?.lenses ?? []).map((row) => ({ row, ...shown(row.key) }));
  const assessments = (critics?.assessments ?? []).map((row) => ({ row, ...shown(row.key) }));
  // improve-15: the reset counts and writes only what it changes — never a locked lens's stale «off»
  const discards = resetKeys(
    lenses.map(({ row, choice }) => ({ ...row, choice: lensChoice(choice) })),
    assessments.map(({ row, choice }) => ({ ...row, choice: abChoice(choice) })),
  );
  const changed = Object.fromEntries(discards.map((key): [Key, Change] => [key, key === "A" || key === "B" ? { mode: null, model: null } : null]));
  const description = run?.closed ? CRITICS_CLOSED : run?.critics.error ? criticsUnread(run.critics.error) : CRITICS_DESCRIPTION;
  const resetReason = run?.closed ? CRITICS_CLOSED : run?.critics.error ? CRITICS_UNREAD_RESET : discards.length ? null : RESET_ALL_CRITICS_BLOCKED;
  const critic = run?.models.roles.find((r) => r.key === "fsloop-critic");
  const criticModel = critic ? (critic.choice?.model ?? critic.default) : null;
  const onLeave = () => setOpen(false);

  return (
    <SettingsDialog
      open={open}
      onOpenChange={setOpen}
      trigger={trigger}
      title={CRITICS_TITLE}
      description={description}
      writable={run ? writable : null}
      loadingHeight={LOADING_HEIGHT}
      resetReason={resetReason}
      resetAsk={criticsResetAsk(discards.length)}
      onReset={() => save(changed)}
      // the A/B heading is the tallest that sticks: a row focused under any heading lands below it
      scrollPad={GROUP_HEADING.scrollPad.withFact}
      className="max-w-180"
    >
      {run && critics && (
        <div data-slot="critics-body" className="border-b border-border">
          {/* craft-11: a group is no landmark of its own — its h3 names it */}
          {STAGES.map((stage) => {
            const mine = lenses.filter(({ row }) => row.stage === stage.key);
            return (
              mine.length > 0 && (
                <section key={stage.key}>
                  <GroupHeading label={stage.word} ground="raised" ruled={false} />
                  <SettingList>
                    {mine.map(({ row, choice, local }) => (
                      <LensRowView key={row.key} row={row} choice={lensChoice(choice)} local={local} run={run} now={now} writable={writable} onChoose={(next) => (lensChoice(choice)?.run ?? null) !== next && save({ [row.key]: next })} onLeave={onLeave} />
                    ))}
                  </SettingList>
                </section>
              )
            );
          })}
          <section>
            <GroupHeading label={AB_GROUP} fact={abSpend(critics.spend.assessments, critics.spend.tokens)} ground="raised" ruled={false} />
            <SettingList>
              {assessments.map(({ row, choice, local }) => (
                <AssessmentRowView
                  key={row.key}
                  row={row}
                  choice={abChoice(choice)}
                  local={local}
                  run={run}
                  now={now}
                  writable={writable}
                  abDefault={critics.abDefault}
                  criticModel={criticModel}
                  onChoose={(next) => (next.mode !== (abChoice(choice)?.mode ?? null) || next.model !== (abChoice(choice)?.model ?? null)) && save({ [row.key]: next })}
                  onLeave={onLeave}
                />
              ))}
            </SettingList>
          </section>
        </div>
      )}
    </SettingsDialog>
  );
}

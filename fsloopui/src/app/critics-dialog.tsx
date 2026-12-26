// «Критики прогона» (surfaces/critics.md → CHOSEN O1): the sibling of «Модели агентов», built from the parts the two
// share (agent-settings.tsx). Every critic launch the run can still make, by stage in the run's order — each with its
// default, the operator's own choice after the pencil square, and as text with its reason on line 2 where a gate needs
// it («обязателен») — and last how the design critic runs its reviews A and B. A lens the run never launches has no
// row, and a stage left with none no heading (improve-5, improve-6) — as the dialog opens: the rows hold for the visit,
// one whose lens stops launching meanwhile turning read-only and saying why (rules/ui → Strict 1). At rest line 2 says what the critic does, then
// how often it ran (craft-1). Nothing is folded (ui → Glossary: a setting stays in view); every heading sticks at the top
// of the dialog's scroller, none at its foot: the first view ends inside the list, under its overflow cue (craft-2). A
// choice saves at once and says from which stage it acts; a closed run and a critics.json that cannot be read show the
// same rows read-only.
import { useId, useState, type ReactElement, type ReactNode } from "react";
import {
  AB_LENSES,
  abChanged,
  ASSESSMENTS,
  launchedLenses,
  LENSES,
  lockText,
  MODES,
  modesOf,
  neverText,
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
import { ChoiceText, launchLine, lineId, ownLabel, settingsCauses, SettingList, SettingRow, SettingsDialog, settingsHeight, SettingValue, textLine, useHeldRows, useSettingsSave, type Line } from "./agent-settings.tsx";
import {
  AB_DOES,
  AB_GROUP,
  AB_LOST,
  AB_PENDING,
  abFact,
  abMissed,
  BY_DEFAULT,
  CRITICS_SETTINGS,
  criticsFailedCause,
  criticsResetAsk,
  criticsSaveFailed,
  inlineModel,
  launchCount,
  LENS_DOES,
  LENS_LOCKED,
  LENS_OFF,
  LENS_RUN,
  lensMissed,
  MODE_LABEL,
  MODE_WORD,
  MODEL_LABEL,
  NOT_ACTED,
  offLine,
  offSince,
  runningOn,
  sinceLaunch,
  TELL_THE_RUN,
  withLost,
} from "./settings-words.ts";
import { CRITICS_TITLE } from "./words.ts";

/** One width per control at its widest form, so a change moves nothing (Strict 1): a lens's «■ не запускать», its
 * «обязателен» as text; the assessment's «■ в контексте критика», its model «как у критика · sonnet» as text. */
const LENS_BOX = "w-36 justify-between";
const MODE_BOX = "w-48 justify-between";
const MODEL_BOX = "w-46 justify-between";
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
 * and the A/B heading with its fact —: the box the rows keep while the run is read and after. */
const LOADING_HEIGHT = settingsHeight({ rows: LENSES.length, acrossRows: ASSESSMENTS.length, headings: STAGES.length, factHeadings: 1 });
const wordOf = (key: Key): string => LENSES.find((l) => l.key === key)?.word ?? ASSESSMENTS.find((a) => a.key === key)?.word ?? key;

/** A lens's second line: why it is fixed; at rest what it does and its launches, if any (craft-1, improve-4); after a
 * change from which stage it acts, with a critic still running on the old setup; turned off and applied, the pass; turned
 * back on, at rest again once a launch has followed (craft-19); the mismatch, its ask kept whole (improve-14). On a
 * closed run each state says what became of the choice: no stage is still to come, no critic running, nothing asked
 * (design-5). A lens that stopped launching under the open dialog keeps its row and says why; turned off, it keeps from
 * when that acted. */
function lensLine(row: LensRow, choice: LensChoice | null, local: boolean, run: ServedRun, now: number, onLeave: () => void): RowLine {
  const never = row.never ? text("rest", neverText(row.never)) : null;
  if (never && choice?.run !== false) return never;
  if (!never && row.locked) return text("rest", lockText(row.locked, row.key));
  const rest = () => text("rest", [LENS_DOES[row.key].does, launchCount(row.launches)].filter(Boolean).join(" · "));
  if (!choice) return rest();
  const off = choice.run === false;
  if (!local && off && row.missed) return { ...launchLine("changed", run, row.missed, lensMissed, onLeave, TELL_THE_RUN), missed: true };
  if (!local && off && row.applied?.kind === "stage") return text("changed", offLine(row.key, offSince(passOf(row.applied.stage), row.applied.at, now)));
  if (!local && !off && row.applied) return rest();
  if (never) return never;
  if (run.closed) return off ? text("changed", NOT_ACTED) : rest();
  const stage = stageOf(row.stage);
  const running = row.running.filter((r) => !after(r, choice.at)).map((r) => r.name);
  return text("changed", [off ? offLine(row.key, stage.next) : stage.next, running.length ? runningOn(running) : null].filter(Boolean).join(" · "));
}

const LENS_OPTIONS: CountOption[] = [
  { value: RUN, label: LENS_RUN, detail: BY_DEFAULT },
  { value: OFF, label: LENS_OFF },
];

function LensRowView({ row, choice, local, run, now, writable, onChoose, onLeave }: { row: LensRow; choice: LensChoice | null; local: boolean; run: ServedRun; now: number; writable: boolean; onChoose: (run: false | null) => void; onLeave: () => void }) {
  const wordId = useId();
  const off = choice?.run === false;
  const value = off ? LENS_OFF : LENS_RUN;
  const line = lensLine(row, choice, local, run, now, onLeave);
  let control: ReactNode;
  // launches no more: no value left but the operator's own «off»
  if (row.never && !off) control = <SettingValue className={LENS_BOX}>—</SettingValue>;
  else if (row.locked && !row.never)
    control = (
      <SettingValue lock className={LENS_BOX}>
        {LENS_LOCKED}
      </SettingValue>
    );
  else if (writable && !row.never)
    control = <CountSelect label={row.word} labelledBy={ownLabel(wordId, off)} describedBy={lineId(wordId)} display={<ChoiceText own={off}>{value}</ChoiceText>} value={off ? OFF : RUN} options={LENS_OPTIONS} onValueChange={(next) => onChoose(next === OFF ? false : null)} className={LENS_BOX} />;
  else
    control = (
      <SettingValue own={off} className={LENS_BOX}>
        {value}
      </SettingValue>
    );
  return (
    <SettingRow setting={row.key} word={row.word} wordId={wordId} alias={row.lens} line={line.body} title={line.title} ink={line.ink} ask={line.ask} missed={line.missed === true}>
      {control}
    </SettingRow>
  );
}

/** An assessment's second line: at rest what it does (craft-1); after a change from which launch it acts, then what the
 * run goes without (craft-26) — but at rest while no critic is left to run it (`idle`), where the heading says the
 * choice changes nothing (craft-27); the mismatch the recorded sub-agents show, its ask kept whole. On a closed run the
 * launch the choice acted from, or that none did (design-5). */
function abLine(row: AssessmentRow, choice: AssessmentChoice | null, local: boolean, idle: boolean, run: ServedRun, now: number, onLeave: () => void): RowLine {
  const rest = text("rest", AB_DOES[row.key]);
  if (!choice || (!local && !abChanged(choice))) return rest;
  if (!local && row.missed) return { ...launchLine("changed", run, row.missed, abMissed(row.missed), onLeave, TELL_THE_RUN), missed: true };
  const lost = AB_LOST[choice.mode ?? "isolated"];
  if (!local && row.applied) {
    const since = sinceLaunch(row.applied.startedAt, now);
    return launchLine("changed", run, row.applied, { ...since, after: withLost(since.after, lost) }, onLeave);
  }
  if (run.closed) return text("changed", NOT_ACTED);
  return idle ? rest : text("changed", withLost(AB_PENDING, lost));
}

function AssessmentRowView({
  row,
  choice,
  local,
  idle,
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
  /** No critic is left to run the reviews. */
  idle: boolean;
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
  const modeValue = { own: mode !== null, children: MODE_WORD[mode ?? "isolated"] };
  const modelValue = { own: model !== null, children: model ?? abDefault ?? BY_DEFAULT };
  // each select named by the row's word, its field and — the operator's own — «ваш выбор» (craft-7: the values alone)
  const named = (field: string, own: boolean) => `${wordId} ${field}${own ? ` ${wordId}-own` : ""}`;
  const line = abLine(row, choice, local, idle, run, now, onLeave);

  let modelBox: ReactNode;
  if (mode === "inline") modelBox = <SettingValue className={MODEL_BOX}>{inlineModel(criticModel)}</SettingValue>;
  else if (mode === "off") modelBox = <SettingValue className={MODEL_BOX}>—</SettingValue>;
  else if (writable)
    modelBox = (
      <CountSelect
        label={MODEL_LABEL}
        labelledBy={named(modelId, model !== null)}
        describedBy={lineId(wordId)}
        display={<ChoiceText {...modelValue} />}
        value={model ?? abDefault ?? DEFAULT}
        options={modelOptions}
        onValueChange={(next) => onChoose({ mode, model: next === abDefault ? null : (MODEL_WORDS.find((w) => w === next) ?? null) })}
        className={MODEL_BOX}
      />
    );
  else modelBox = <SettingValue {...modelValue} className={MODEL_BOX} />;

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
          display={<ChoiceText {...modeValue} />}
          value={mode ?? "isolated"}
          options={modeOptions}
          onValueChange={(next) => onChoose({ mode: next === "isolated" ? null : (MODES.find((m) => m === next) ?? null), model })}
          className={MODE_BOX}
        />
      ) : (
        <SettingValue {...modeValue} className={MODE_BOX} />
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

  const kept = useHeldRows(open, critics ? launchedLenses(critics.lenses).map((row) => row.key) : null);
  const lenses = (critics?.lenses ?? []).filter((row) => kept.includes(row.key)).map((row) => ({ row, ...shown(row.key) }));
  const assessments = (critics?.assessments ?? []).map((row) => ({ row, ...shown(row.key) }));
  // improve-15: the reset counts and writes only what it changes — never a locked lens's stale «off»
  const discards = resetKeys(
    lenses.map(({ row, choice }) => ({ ...row, choice: lensChoice(choice) })),
    assessments.map(({ row, choice }) => ({ ...row, choice: abChoice(choice) })),
  );
  const changed = Object.fromEntries(discards.map((key): [Key, Change] => [key, key === "A" || key === "B" ? { mode: null, model: null } : null]));
  const { description, resetReason } = settingsCauses(run && { closed: Boolean(run.closed), error: run.critics.error }, CRITICS_SETTINGS, discards.length);
  const critic = run?.models.roles.find((r) => r.key === "fsloop-critic");
  const criticModel = critic ? (critic.choice?.model ?? critic.default) : null;
  const onLeave = () => setOpen(false);
  // the critics whose launches run A and B, as the operator has them now — a locked one launches over a stale «off»
  const reviewers = lenses.filter(({ row }) => AB_LENSES.includes(row.key) && !row.never);
  const reviewing = reviewers.filter(({ row, choice }) => row.locked || lensChoice(choice)?.run !== false).map(({ row }) => row.word);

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
      // the A/B heading is the tallest that sticks: a row focused under it lands clear of it
      scrollPad={GROUP_HEADING.scrollPad.withFact}
      className="max-w-180"
    >
      {run && critics && (
        <div data-slot="critics-body">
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
            <GroupHeading label={AB_GROUP} fact={abFact({ on: reviewing, off: reviewers.length > 0, n: critics.spend.assessments, spend: critics.spend.tokens })} ground="raised" ruled={false} />
            <SettingList>
              {assessments.map(({ row, choice, local }) => (
                <AssessmentRowView
                  key={row.key}
                  row={row}
                  choice={abChoice(choice)}
                  local={local}
                  idle={!reviewing.length}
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

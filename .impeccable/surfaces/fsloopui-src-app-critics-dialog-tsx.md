---
version: 1
slug: "fsloopui-src-app-critics-dialog-tsx"
primary_target: "fsloopui/src/app/critics-dialog.tsx"
related_targets: []
---

LENS: shape
SHAPE:
- ANSWERS: «Which critics does this run launch at each stage, which of them did I turn off, which can't be turned off and why, and how does the design critic run its reviews A and B?» Source: `common.md` → `## Reading`, the «полная кастомизация управления агентами критики» line (j36). The surface is a dialog over the run page, sibling to u13's «Модели агентов». The unit adds it to `PRODUCT.md` → Surfaces as «Критики прогона (диалог)» with this question. It also amends the lines that name the product's writes: `PRODUCT.md` → Product Purpose and `rules/ui` → Scope, so that `critics.json` is the third write, beside the verdicts and `models.json`.
- WALK: (1) Open run. At the tab strip's free right end, beside «Модели агентов», stands the `LinkButton` «Критики прогона» (the strip stays one 40 px row; «Подробнее» holds no row for it). When a launch went against a choice, the lead's wait and the control name it («Критики прогона: 1 настройка не сработала»). (2) The control opens `AppDialog`, titled «Критики прогона». A reserved description in sm ink-2 opens with the legend «■ — ваш выбор, без него — по умолчанию.», then reads «Выбор сохраняется сразу и действует со следующего запуска критика». Under it stand the stage groups the run still has a row for, in the run's order (карта, декомпозиция, ревью, проверка исправлений, приёмка, интеграция), each a `GroupHeading` with the stage word. Each holds its lens rows, and last comes the group «разборы A и B критика дизайна», its heading sticking at the scroller's foot until its rows are reached. A lens the run never launches has no row, and a stage left with no row has no heading. The rows are taken as the dialog opens and hold for the visit: a lens that stops launching meanwhile turns read-only and says why. Nothing is folded (`ui` → Glossary: a setting stays in view). (3) Turning off: the operator sets «работа системы» under «ревью» to «не запускать». The save is optimistic, like the verdict and u13 (`ui` → Toggles; `rules/ui` → Conventions 6). The trigger shows a 6 px pencil square before «не запускать» (Pencil Rule). Line 2 reads «со следующего ревью — без проверки серверной части юнитов», naming the consequence (`ux 1`: what changes; `ux 4`). (4) Save: `POST /api/critics`. On 200 nothing moves; the server re-reads and broadcasts. (5) A critic already running keeps its setup: line 2 adds «запуск u4 уже работает» (`runningOn`). (6) Applied: when the stage after `at` passes, line 2 becomes «с прохода 2 · 10:42 МСК», or for a lens turned back on, «с запуска p2-review-critic-craft · 10:42 МСК», the launch a link to that report in «Отчёты». The dialog stays open through live updates (Live data 3). (7) Not applied (amber margin dot, same as u13's mismatch). The run's skill ignored the file: the lens is off, but a launch started after `at` was recorded. Or A/B ran in a mode or on a model other than the one chosen, which shows in the recorded `children` count (isolated → 2 per surface, in context → 0) and their recorded models. Line 2 reads in ink-2 «запуск «<launch>» всё равно прошёл · сообщите о нём в сессии прогона»: the launch part gives way at a narrow width, the ask keeps its own, «в сессии прогона» copies the session's id (`AskInSession`), and the launch name is a link (`rules/ui` → Conventions 2; `ux 8`). On a closed run the line ends on what the launch did. (8) A required lens has no select: its value box reads «обязателен» as text in the same box, and line 2 is the reason whole, in plain words with no «гейт» (LAW below). The server still refuses a change with 409, and the dialog is never inert in silence (`ui` → Blocked action: the reason is on screen). (9) A lens that never runs in this run (no `source`, so no parity; no `N`, so no «приёмка»; a stage already past; or a free `assess.improve` no Assess asks for) has no row. The server refuses turning it off with its reason («ни одна приёмка прогона его не ждёт»). (10) Reviews A and B: each row has two selects, named by the row's word and the field («Запуск», «Модель»), whose triggers show the values alone: A's «отдельным агентом» / «в контексте критика», B's those two and «не запускать»; the model «по умолчанию — <model>», «opus», «sonnet», «haiku», «fable». With «в контексте критика», the model select becomes the text «как у критика · sonnet» in the same box, and line 2 reads «разбор без независимого взгляда — отчёт помечается DEGRADED». With B «не запускать», the model shows «—». A's list holds only the two modes it can take, because without A the design critic has no critique score. Line 2 at rest says what each review does (`AB_DOES`). The group's second line names the critics that run the reviews and what they spent: «у критиков «исходный дизайн», «дизайн», «дизайн вслепую» · 6 разборов · 6,3 млн токенов», or that the choice changes nothing (facts the operator decides by, `ux 9`). (11) A save fails (refusal, server down): the trigger and its line go back to the saved value. A toast «Настройка не сохранилась: <настройка>» with «Повторить» stays until closed; a reset's reads «Критики не сохранились: 3 настройки» (`ux 4`; `ui` → Toast). (12) Back to default: each select lists its default marked «— по умолчанию»; line 2 says «по умолчанию» only after a return. For all rows at once, the footer button «Вернуть все по умолчанию» arms in place (`ui` → Destructive action, inside a modal): the first click asks «Вернуть 2 настройки по умолчанию?», counting and writing only what it will change (a lens turned off that the operator may still turn on, never a required one), the second writes them in one request. While nothing differs, the button is blocked with `Hint`, its reason per cause: «Менять нечего — всё, что ещё можно изменить, по умолчанию», «Прогон закрыт — критики больше не меняются», or the unread file's (`ux goal`: back to the defaults in one step). (13) The run closes while the dialog is open: selects become text in the same boxes, and the description reads «Прогон закрыт — критики больше не меняются». A write in flight gets 409 back, which reverts it and raises the toast. (14) Closed run: the same control opens the dialog read-only, showing what ran per stage and what was off from when, with no footer; it promises and asks nothing, and a choice nothing followed reads «выбор не успел подействовать». (15) `critics.json` cannot be read: the description reads «critics.json в папке прогона не прочитан — критики запускаются по умолчанию», its cause giving way to «исправьте или удалите файл»; the dialog shows the defaults read-only, and writes are refused with 409, so a hand edit is never overwritten. (16) Esc, ✕ or the overlay closes the dialog, and focus returns to the control. No loading state: `critics.json` arrives with the run model; a dialog opened before the run is read holds the rows' box at the loading height until it closes.
- RANGES: measured 24.11.2026 over the 70 run folders under `C:/Users/kakaponick/Desktop/dev`.
  - Rows: at most 13 lens rows in 6 groups, plus 2 review rows (A, B), fixed; a run shows the rows it can still launch.
  - Saved choices: no `critics.json` exists anywhere, so every row starts at its default.
  - This run (N=4, no `source`, Reading sets a bar): 6 rows free, 5 locked, 2 never run (parity ×2, no row). Critic launches so far: 9 (6 `craft` baselines, 1 design check, 2 shapes).
  - Empty: an early run has 0 critic launches, and no row names a count.
  - Typical: critic launches per run have median 11, p25 8, p75 23. Typical changes: 1–3 rows (assumed).
  - Volume, launches: the largest run, 00558d48 (113 launches), made 38 critic launches — shape 4, design 2, review code 2 · runtime 2 · craft 4, craft verdict 16, code verdict 7, improve 1. The most critic launches in any run is 47 (tgtrigger f1e9b903, 986 sub-agents). All 15 rows changed is possible.
  - Volume, spend: critics took 6.9 G of the 26.3 G tokens of all launches (26 %), and their sub-agents 1.7 G, a quarter of the critics' spend.
  - A/B spend in this run: 15 sub-agents, 4.2 M tokens against 15.0 M of their own (22 %).
  - Verdicts launched sub-agents although they run no lens: in 00558d48, 53 sub-agents across 16 craft verdicts.
- LEADS: in the dialog the reader takes in, in this order: the stage headings in run order, the pencil squares (his changes), the word «обязателен» on locked rows, any amber margin dot, then the A/B group's spend line. The row word in sm ink-1 leads each row. The order never changes live (Strict 1).
- ACTIONS:
  - Page main actions: none (`ui` → Page chrome; the run page has no toolbar).
  - The page's own control: the `LinkButton` «Критики прогона» at the tab strip's free right end, on an open run and a closed one.
  - In the dialog: one select per open lens row, 2 per review row; «Вернуть все по умолчанию»; the link to the launch a choice applied from; ✕.
  - Row and selection actions: none.
  - Destructive actions: none. Turning a critic off deletes nothing and is undone in one click, so `rules/ui` → Scope's «no destructive action» still holds; the reset arms in place because it is a bulk change inside a modal.
- ENTRY: the `LinkButton` «Критики прогона» at the tab strip's free right end, beside «Модели агентов», on open and closed runs. It is named by the dialog's title, so a control and its dialog say one word (`ux 1`). No tab, no sidebar control, no nav group, no row in «Подробнее».
- BLOCKS:
  - **The family's shared part.** u13 built the models dialog's row and shell first, so u14 extracted them; the second consumer made them shared (`code` → No duplication; `ui` → Existing component first). It lives in one `src/app/agent-settings.tsx`, used by both dialogs:
    - `SettingsDialog`, on `AppDialog`: the title, a reserved description, a body that scrolls inside the 85 vh cap, the read-only mode, the footer reset as the blocked action through `Hint` and armed in place, and the failure toast through `notify`;
    - `SettingRow`: 44 px on `ListRow`'s metrics, the margin holding only the amber `Dot` on a mismatch and no rule (`ruled={false}`: a list of settings), line 1 the word with the control(s) at the right, line 2 the status line (ink-3 at rest, ink-2 after a change and on a mismatch), one line cut at the end and whole in its title; the lens id is the word's title, never a mono lead.
  - **Groups:** `GroupHeading` inside the dialog's scroller (sticky, its height passed as `scroll-padding-top`), with no rule (`ruled={false}`). The A/B group uses the 48 px form with the spend line, through `tokens()`.
  - **Controls:** `CountSelect` everywhere.
    - A lens row: «запускать» — the skill's own condition, marked «— по умолчанию» (count: its launches in this run) — and «не запускать» (count: the stages it was skipped). A required lens shows «обязателен» as text in the same box.
    - The review rows' triggers show values alone; each select is named by the row's word and its field («Запуск», «Модель»), because two selects share a row.
    - Each trigger has a fixed width at its widest form (Strict 1).
  - **Code:**
    - `src/app/critics-dialog.tsx`;
    - `shared/critics.ts`: the 13 keys, their words and conditions, the A/B modes, and the applied and mismatch facts, computed once by the server (Conventions 3); `shared/states.ts` stays closed (j16);
    - `server/critics.ts`, the write beside `verdict.ts` and `models.ts`;
    - the words in `src/app/settings-words.ts`.
  - **Row words** (`shared/states.ts` → `LENS_WORDS`):
    - карта: «исходный дизайн»;
    - декомпозиция: «форма новой поверхности», «дизайн брифов»;
    - ревью: «код», «работа системы», «дизайн», «перенос из старой системы»;
    - проверка исправлений: «исправления дизайна», «исправления кода»;
    - приёмка: «дизайн вслепую», «перенос вслепую», «поиск улучшений»;
    - интеграция: «дизайн после слияния»;
    - reviews, in the group «разборы A и B критика дизайна» — «разбор», never «оценка», the operator's word: «разбор A», with the line 2 «ставит интерфейсу баллы по правилам дизайна», and «разбор B», with «ищет дефекты автопроверкой и по кадрам страниц».
- OPTIONS:
  - (O1) A sibling control «Критики прогона» opening its own `AppDialog`, built from the parts it shares with the models dialog. Serves heuristic 4 (one settings family, one write pattern) and `ux 0` (each dialog answers one question). It leaves j29's settled title untouched and keeps one layer (`ux 7`). It costs no height: the controls share the tab strip's free end.
  - (O2) One «Агенты прогона» dialog with tabs «Модели · Критики». It reopens j29's settled label and title. It adds a second navigation level inside a modal, and a count on each tab would be noise (`ux 2`). It is compact by one control.
  - (O3) The models dialog grows a «Критики» section: about 24 rows, about 1,400 px in a 765 px cap at 900. The title no longer covers its content (`ux 1`), and the content outgrows the modal (`ux 7`).
  - (O4) A run settings page or tab. It breaks Layout 4 (the tabs are the run's product) and adds a route for a run-local setting.
- CHOSEN: O1. It is the only structure that keeps the models dialog's settled decision, gives each dialog one question, keeps the header within its budget and the run page a reading page, and still shows every critic launch of every stage at once. The two dialogs read as one family because they are built from one set of parts, save the same way (optimistic, revert and toast on failure) and mark the operator's departures from default the same way (the pencil square). Measured on these 15 rows: about 1,020 px against the 765 px cap, so the body scrolls inside the dialog under sticky stage headings (`ui` → A dialog fits its viewport).
CONTRACT:
- **The file.** `<run folder>/critics.json` holds `{"version":1,"lenses":{"review.runtime":{"run":false,"at":"2026-11-24T10:40:12.345Z"},"map.craft-assess":{"run":null,"at":"…"}},"assessments":{"A":{"mode":"inline","model":null,"at":"…"},"B":{"mode":"off","model":null,"at":"…"}}}`.
  - The 13 keys: `map.craft-assess`, `decompose.shape`, `decompose.design`, `review.code`, `review.runtime`, `review.craft`, `review.parity`, `verdict.craft-verdict`, `verdict.code-verdict`, `assess.craft-assess`, `assess.parity-assess`, `assess.improve`, `integrate.craft-verdict`.
  - `run` is `false` or `null`; `null` means the skill's own condition (`loop.md`, `ui.md`, `assess.md`, `integrate.md`).
  - `mode` is `isolated|inline|off|null`, where `null` means `isolated`, and `off` is valid for B only.
  - `model` is `opus|sonnet|haiku|fable|null`, where `null` means the default `agents/fsloop-critic.md` names (read, never copied); an `inline` review runs on the critic's model (the models dialog's).
  - Only the latest choice per key is kept.
- **Locks, computed once.** `fsl.mjs build` writes them into `run.json` → `critics`: `{locked:{<key>:<reason>}, never:{<key>:<reason>}}`. It uses the same rules the gates check, so the page and the gate never disagree (Conventions 3).
- **The request.** `POST /api/critics` with `content-type: application/json`, under the verdict's host and origin checks.
  - The body is `{"run":"<project>/<id>","lenses":{…},"assessments":{"A":{…}}}`, partial. It is all or nothing, written atomically (a temp file, then rename), serially with the store tick.
  - 200 returns the whole file and `at`, then a re-read and a broadcast.
- **Refusals.** Each is `{"error"}`; the toast's title names the setting («Настройка не сохранилась: <настройка>») and its description is the cause below:
  - 415 «Тело запроса — не JSON: нужен content-type application/json»
  - 413 (too large)
  - 403 (host or origin)
  - 404 «Прогон <id> не найден»
  - 409 «Прогон <id> закрыт — критики не меняются»
  - 409 «critics.json не прочитан: <причина> — исправьте или удалите файл»
  - 400 «Настройка <x> неизвестна: <the 13 keys, A, B>»
  - 400 «Значение <x> для <key> неизвестно: <allowed>»
  - 409 «<Критик> на этапе «<stage>» обязателен: <reason>»
  - 409 «<Критик> в этом прогоне не запускается: <reason>» (the reason of a lens the run never launches, «ни одна приёмка прогона его не ждёт» among them)
  - 400 «Разбор A нельзя выключить: без него нет баллов critique»
  - 500 «Критики не сохранились: <причина>»
- **The skill's read.**
  - Before each critic launch, the orchestrator reads `critics.json`.
  - A lens that is off is skipped, with one journal row: «критик <lens> не запущен — выключен оператором, critics.json <at>».
  - A/B travels in the craft critic's prompt as one line, `ASSESSMENTS: A isolated sonnet · B off`, and `agents/fsloop-critic.md` lens 4 follows it. A/B applies to lens 4 launches only; the verdicts run no lens.
  - A missing or unreadable file means the defaults, plus a journal row.
  - The unit also changes `loop.md`, `assess.md`, `integrate.md` and `ui.md`, so that each «Done when» honours a lens the operator turned off.
- **What the page shows** per row:
  - the state: «запускать», off with the pencil square, or «обязателен»;
  - what the critic checks (`LENS_DOES`), then « · N запусков» only above 0;
  - «со следующего <stage> — без …», what the run goes without, until it applies;
  - once applied: the first launch after `at`, or the first stage gated after `at` with no launch of the lens — «с прохода k · HH:MM МСК»;
  - the amber mismatch when a launch after `at` contradicts the choice.
LAW: the critic launches a setting may not turn off. Each has no select: its value box reads «обязателен» and line 2 gives the reason whole, in plain words — a rule with no tense that names its own check (`shared/critics.ts` → `lockText`) —, and the server refuses a change with 409.
- (1) Ревью · «код» (`LENS: code`), always. `gate p<p>-review` needs a saved critic report (`fsl.mjs:1964`) and, with `source`, `critic code` by name (`fsl.mjs:1771`); `loop.md` step 5 says «LENS: code always». The page says «без отчёта критика кода ревью не пройти».
- (2) Проверка исправлений · «исправления дизайна» and «исправления кода» (`craft verdict`, `code verdict`), always. `gate p<p>-verdict` needs a VERDICT line for every fixed finding (`fsl.mjs:1978–1984`), and `gate integrate` holds the push on a fix nothing has checked (`fsl.mjs:2009–2022`). The page says «без проверки исправлений дизайна этап не пройти», «… кода …».
- (3) Ревью · «перенос из старой системы» and Приёмка · «перенос вслепую», when `run.json` has `source` (`checkParityCritics`, `fsl.mjs:1745–1772`). The page says «без сверки со старой системой ревью не пройти», «без слепой сверки со старой системой приёмку не пройти».
- (4) Приёмка · «поиск улучшений» (`improve`), when `N` > 1 (`gate p<p>-assess`, `fsl.mjs:1986–1997`). The page says «когда находки закрыты, новый проход строится из улучшений» (and «проход 2 доделывает находки прохода 1 и на приёмке ищет улучшения» when the pass carries findings over).
- (5) Приёмка · «дизайн вслепую» (`craft assess`), when `## Reading` sets a craft score bar, as this run's does (`assess.md` → Passes: «the Assess that ends the passes judges it»). The page says «цель прогона меряется баллами слепого критика дизайна».
- (6) разбор A: never «не запускать», because critique's score is A's (the impeccable `critique` reference requires A, and this run's measure and the report read the score). Its list holds only «отдельным агентом» and «в контексте критика»; the server refuses «Разбор A нельзя выключить: без него нет баллов critique».
- Free, because no gate requires them: Карта `craft assess`, both Декомпозиция checks, Ревью `runtime` and `craft`, Интеграция's merge critic, and B.
JUDGED:
- —
ASSUMPTIONS:
- Mode and how much to invent: Operate. This extends the run page with one dialog inside «Поля» (new-work §3, «Extend an existing surface»): no concept tournament, no `concept-seed`, and no decision page (unattended, `IMPECCABLE_QUESTION_DISABLED=1`). Source: `law/ui.md` → Precedence, `common.md` → The law.
- Round 1 (purpose, user, success): the operator of an open run sees every critic launch per stage with its default, turns one off or changes A/B for the next stage, and sees from which launch it applied. Source: `## Reading` (j36), `PRODUCT.md` → Users.
- Round 2 (material and ranges): as in RANGES. Source: measured in `launches.md` across all run folders.
- FORK: structure. Chosen: O1, a sibling control and dialog. Not chosen: one «Агенты прогона» dialog, which reopens j29's settled label and title and nests tabs inside a modal. Why: one question per dialog, and a family through shared parts. The user can overrule this for O2.
- FORK: how far one A/B setting reaches. Chosen: one A/B setting for every design-critic critique (карта, ревью, приёмка). Not chosen: an A/B setting per stage, which triples the selects to 12. Why: `ux goal` (a setting answers a real difference); per stage is a later improvement if the spend facts show one.
- FORK: whether A can be off. «не запускать» is offered for B only; A takes its two modes. Why: the user said «whether they run», but without A no critique score exists, and the report and this run's bar read it. A list with a disabled option would be a control that cannot act (`ux 2`).
- FORK: what a lens setting can do. Default or off only, with no «запускать всегда». Why: forcing a lens with no object (runtime on a UI-only run) judges nothing (`ux 0` rung 2).
- FORK: a lens that cannot change has text, not a blocked select, and a lens the run never launches has no row. Why: a select that offers nothing is noise, and the reason on line 2 answers the new user's question where he looks (`ux 0`, `ux goal` → Compact). Source: passes 2 and 3 (f20, u21), j49/j51.
- FORK: how far a choice reaches. It applies to every later stage of every later pass, not per pass. Per-surface baselines are not offered either. Why: no word of the user asks for either, and both multiply rows.
- The locks come from `fsl.mjs build` into `run.json` → `critics`, so the gate and the page read one source. Source: assumed (Conventions 3).
- The lock of (5) needs a machine-readable mark: a `Bar:` head line the orchestrator writes in `common.md` when `## Reading` sets a craft score bar. Source: assumed; prose cannot be parsed reliably.
- A/B's model mismatch needs the sub-agents' models: `fsl.mjs save` records them in a `children models` column, since `childSpend` already opens their transcripts. Until then, only the mode mismatch (by `children` count) is shown. Source: assumed.
- Verdicts run no A/B (`fsloop-critic` → Verdicts, «with no lens run»), so the A/B setting says it applies to карта, ревью and приёмка. Source: the agent file; the measured 53 verdict sub-agents break it.
- The merge critic at интеграция, the shapes and the design check are free. `ui.md` and `loop.md` describe them, but no gate requires them; the unit rewrites those «Done when» lines. Source: `fsl.mjs` gate code.
- The control's label is «Критики прогона», the dialog's title; a count of settings stays in the lead's wait («1 настройка не сработала»). Source: assumed; `cold-read` checks the words.
- Turning a critic off is not destructive and is not armed; the reset is, as a bulk change inside a modal. Source: `ui` → Destructive action.
- The other 5 open runs on the root run skills that do not read `critics.json`, so a choice there shows its miss only after their next stage. Source: as u13 (j28).
CANDIDATES:
- In 00558d48, Review's code critic launched 4 sub-agents (16 M tokens), and the 70 run folders show 956 code-critic sub-agents (565 M tokens). The critic's lens 2 now says to «run none of its process», so a check in `fsl.mjs save` that flags a code critic or a verdict with children would catch the drift.
- The sidebar row's line 3 could add «критики изменены» when `critics.json` differs from default (`PRODUCT.md` → Success criteria 3).
- The «Отчёты» rail could show a skipped critic as a one-line row in its stage group («критик runtime выключен оператором»), so the launches list explains a missing report.
- When `shared/states.ts` reopens, the lens words could move there beside the launch-name map, and `shared/critics.ts` would read them (`code` → No duplication).

I read these files: `C:/Users/kakaponick/Desktop/dev/fsloop/.claude/fsloop/runs/a64b4978/common.md`, `surfaces/models.md`, `units/u13/brief.md`, `journal.md`; `C:/Users/kakaponick/Desktop/dev/fsloop/skills/fsloop/loop.md`, `assess.md`, `fsl.mjs` (gate, `checkParityCritics`, `childSpend`), `run.md` → Models; `C:/Users/kakaponick/Desktop/dev/fsloop/agents/fsloop-critic.md`; `C:/Users/kakaponick/.claude_hasanfallahdost/skills/fsloop/ui.md`, `law/ui.md`, `law/ux.md`; impeccable's `shape.md`, `new-work.md` §1–3, `critique.md`; `C:/Users/kakaponick/Desktop/dev/fsl/a64b4978/PRODUCT.md`, `DESIGN.md`, `.claude/rules/ui.md`; and the 70 `launches.md` files under `C:/Users/kakaponick/Desktop/dev/*/.claude/fsloop/runs/`.

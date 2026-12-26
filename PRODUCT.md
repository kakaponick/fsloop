# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

One person: the operator who starts fsloop runs in several projects on this machine and leaves them running unattended. He opens fsloopUI to see, across projects, which runs are working, which went silent and which closed, with the settings and the state of each, and to read in comfort everything a run's critics found and what the run did about it. The interface speaks Russian. It is local and single-user: no sign-in, no roles.

In his words: «можешь написать прототип интерфейса для работающего прогона fsloop? я например хочу в удобном виде читать все находки критиков прогона»; «сделай чтобы интерфейс обновлялся в Live режиме»; «нам нужен сайдбар где мы будем видеть карточки запущенных прогонов. карточка содержит: 1. проект 2. выбранные настройки текущего прогона 3. состояние текущего прогона».

## Product Purpose

fsloopUI is the reading interface of fsloop runs, and of the agent's environment on this machine. It reads the run folders under a root of projects (`.claude/fsloop/runs/<id>/` in each), and shows them live, without a reload:

- **Прогоны** — a sidebar of run cards across projects: the project, the run's settings, its state and liveness.
- **Прогон** — one run's page: what it is, where it stands, and what it produced, in its views «Находки», «Юниты», «Отчёты», «Соглашения», «Журнал».
- **Окружение агента** — the agent's environment on this machine, read-only and outside any run: whether everything an fsloop launch needs — fsloop itself, impeccable, the mattpocock-skills plugin, ui-sdk, ai-socket, the hooks the settings register — is installed, where each part resolves from and at what version; and the `skills`, `agents` and `hooks` folders of the user's config folders, the projects and the plugins, each file readable, links shown as links. Settings files, credentials and session data stay out of it, and a value shaped like a secret is masked.

It writes three things, all the operator's own: his verdict on a finding («оценка»), to the run's `human.jsonl`; on a running run, the model each fsloop agent role runs on from its next launch («Модели агентов»), to the run's `models.json`, which the orchestrator reads before each launch; and, on a running run, which critic launches the run makes at each stage and how the design critic runs its assessments A and B («Критики»), to the run's `critics.json`, which the orchestrator reads before each critic launch — a critic a gate needs stays on. Success is reading every finding of a run, with the run's decision on it, in comfort, and knowing at a glance what each running run is doing — without opening a run folder.

## Brand Personality

A working instrument, not a site: **clear, calm, dense**. A first-time reader meets no question about what is happening (`ux 0`); every element carries a fact, an action or the answer to a question. The voice is plain Russian, business register; what fsloop or a critic wrote is shown as written, English included, identifiers in mono (`rules/ui` → Copy 1). Numbers go with their nouns («3 находки»), times are Moscow time with the zone named («19:41 МСК»). The emotional goal is *trust*: «работает» means a fresh write, «закоммичен» means the run's own record says so.

## Anti-references

- **False states** — a guessed value, a positive word without the record behind it; an unknown field reads «не записано» with a neutral dot (`rules/ui` → Conventions 4).
- **Layout shift** — anything that moves because something else loaded, arrived or changed (`rules/ui` → Strict 1).
- **Skeletons** — a loading state is «Загрузка…» with a spinner, centred in a region already at its final size (`rules/ui` → Strict 2).
- **Coloured status badges** — a state's colour is a dot beside a plain word; work in progress is neutral, amber and red only for what waits on the operator (`rules/ui` → Conventions 2).
- **A toast for an event the operator did not start**, a tooltip holding content, a side panel holding an object.
- **The prototype's A/B/C switcher** — the three variants are the views of one interface.

## Glossary

One word per concept on every surface (`rules/ui` → Copy 2). State words come from one map each, in `fsloopui/shared/` (`states.ts`, `liveness.ts`); this table holds their meanings.

| Term | Meaning |
|---|---|
| прогон | One fsloop run: a goal, its folder `.claude/fsloop/runs/<id>/`, its passes |
| проход | One round of a run's stages; a run makes up to N of them («проход 2 из 3») |
| этап | A stage of a pass: настройка проекта, карта, разведка, декомпозиция, юниты в работе, ревью, исправление, проверка исправлений, приёмка, интеграция, завершение. The words a new reader asks about («Журнал»'s caption explains them, the `STAGE` map's `meaning`): карта — обзор и замеры проекта перед работой над целью; разведка — изучение внешнего сервиса или формата, нужного для цели; декомпозиция — разбивка цели прохода на юниты; приёмка — оценка итога прохода: прогон решает, нужен ли ещё проход |
| юнит | One piece of work a run cuts from its goal, with a brief, an implementer and a commit |
| находка | One defect a critic or an implementer reported, with its rule, observation and fix |
| отчёт критика | What a critic launch wrote: its findings, scores and the other parts of the report («части отчёта»: «Не проверено», «Идеи», «План правок», «Допущения» …) |
| отчёт запуска | What any other agent launch wrote: the map, an implementer's result, research |
| запуск агента | One agent the run started: a critic, an implementer, the map, research |
| кадр | A screenshot of a surface the run took for its critics (`shots/*.png`) |
| соглашение прогона | A design decision the run's design check fixed once for every unit; on screen «решение по дизайну, принятое один раз для всех юнитов прогона» |
| проверка дизайна | The critic launch that writes the conventions; on screen «до начала работы агент сверяет задания юнитов друг с другом» |
| итоговый отчёт прогона | What the run wrote about itself as it finished (`report.md`): its proofs, the deploy, the spend, the decisions — against «отчёт критика» and «отчёт запуска», which one launch wrote; it is no launch and is in no count of them |
| журнал решений | The run's own decisions taken without the operator, with why (`journal.md`); each entry is one «решение», by its number («решение #12») |
| оценка | The operator's verdict on a finding: согласен, не согласен, не та серьёзность, ложная находка; «с возражением» — every verdict but «согласен», the operator disputes the finding |
| решение прогона | What the run decided about a finding: в исправление, кандидат, открыта, дубликат, отклонена, отброшена, без решения |
| сессия прогона | The Claude Code session the run works in; the run takes the operator's decisions there — fsloopUI writes none of them («решите в сессии прогона»). Where the interface sends the operator there, the phrase copies the id of the run's last recorded session, for resuming it |
| разбор | One of the design critic's two parts of its critique: разбор A — heuristics and scores, разбор B — detector and frames; never «оценка», which is the operator's |
| навык | An fsloop skill, a folder `skills/<name>` («навык impeccable») |
| программа | impeccable's own `impeccable` command, which its scripts run, versioned by `scripts/VERSION` — a scale apart from the skill's version; it stands behind «Подробнее» in the reader of «Окружение агента» («Программа») |
| балл, баллы | impeccable's audit and critique scores of a surface («аудит 17 из 20»); never «оценка», which is the operator's |
| планка | The bar a surface's scores are held to in «Отчёты»: the one the run recorded, else impeccable's floor of «отлично» (audit from 18 of 20, critique from 36 of 40) — one word in the lead, the headings and the «Баллы» glossary, which says whose bar it is |
| critical | A finding that breaks work or data: read first |
| major | A finding that breaks a rule so that the user will notice |
| minor | A small breach of a rule, fixed when convenient |

State words:

- **Юнит** — черновик · готов к работе · пишется · проверяется · отладка · вливается · закоммичен · заблокирован · не записано.
- **Находка** — без решения · кандидат · ждёт юнита · исправляется · заблокирована · исправлена · закрыта · не исправлена · повторилась · открыта · дубликат · отклонена · отброшена.
- **Запуск агента** — работает · завершён · нет отчёта.
- **Проход** — следующий проход (the findings it took to fix go to the next pass) · нечего исправлять (it took no finding to fix: the run makes no more passes) · предел проходов (the run's last pass: the findings left stay open) · без продвижения (the critical and major findings did not fall since the pass before: the run makes no more passes).
- **Активность прогона** — работает (a write in the last 5 minutes) · тихо (5–30 minutes) · молчит (over 30 minutes; amber up to a day, past a day neutral — nothing left to check) · закрыт · не записано.
- **Окружение агента** (`shared/env.ts`) — установлен (a launch finds it in every place) · устарел (works, but a newer version is out, or a project's copy is older than the account's) · задвоен (works, but a project keeps a copy of its own, which it does not need: only that the copy is there is checked) · сбой (a hook a settings file registers whose script is missing: it fails on its events) · нет ни одного (no settings file registers a hook: the login sessions runs saved are unprotected) · не проверены (hooks are registered, but no command holds a path to a script file, so fsloopUI cannot check them; neutral) · не установлен (fsloop does not work without it; neutral where it is optional) · сломан (a launch finds it but cannot use it).
- **Absent values** — «—» (no value exists), «не найден» (an id the folder does not hold), «не записано» (a field the folder lacks).

## Surfaces

| Surface | What it answers |
|---|---|
| Прогоны (боковая панель) | Which of my fsloop runs across projects are working, silent or closed, with what settings and in what state |
| Прогон (страница) | What this run is, where it stands now and what it produced |
| Находки | What this run's critics found, what the run decided on each finding, and which ones I disagree with |
| Юниты | Which units are committed and with what commit, which are in work and for how long, which wait and for whom, which are blocked and why, and which findings each one closes |
| Отчёты | What each agent launch of this run wrote, and the run's own final report, and what follows from it: findings, scores, result |
| Соглашения | Which shared design solutions this run agreed for its interface |
| Журнал | What the run decided without me, why, and on what basis |
| Модели агентов (диалог) | Which model does each fsloop agent role of this run use now, which of those did I choose instead of the default — the agent's own model, or in a fast run the run's family (common.md → `Fast:`) —, and from which launch does my choice apply |
| Критики прогона (диалог) | Which critics does this run still launch at each stage, what each checks, which of them did I turn off, which can't be turned off and why, and how does the design critic run its reviews A and B (разборы) |
| Окружение агента | Всё ли, что нужно fsloop, установлено на этой машине и откуда берётся; что лежит в папках skills, agents и hooks |
| Набор компонентов (`/kit`, dev) | How each shared part of fsloopUI looks and behaves in its states, at production's sizes |

## Success criteria

- Every finding of a run reads in comfort — with its text, the run's decision and the operator's verdict — without opening the run folder.
- The interface updates live, without a reload, and never moves what the operator reads.
- The sidebar shows, for every run across projects, its project, its settings and its state.

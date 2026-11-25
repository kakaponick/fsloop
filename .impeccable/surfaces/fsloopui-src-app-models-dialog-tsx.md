---
version: 1
slug: "fsloopui-src-app-models-dialog-tsx"
primary_target: "fsloopui/src/app/models-dialog.tsx"
related_targets: []
---

LENS: shape
SHAPE:
- ANSWERS: «Which model does each fsloop agent role of this run use now, which of those did I choose instead of the default, and from which launch does my choice apply?». This comes from `common.md` → `## Reading`, last line (j28). The surface is a dialog over the run page, opened from the page's fact list. The unit adds it to `PRODUCT.md` → Surfaces as «Модели агентов (диалог)». The same unit amends two lines that say there is one write: `PRODUCT.md` → Product Purpose («Its one write…») and `rules/ui` → Scope («one write», «the product has no settings»). Both now name `models.json` as the second write, as j28 decided. Once Scope no longer voids it, `ux 1`'s rule on a setting's name applies again.
- WALK: (1) Open run, «Подробнее» closed. The operator opens it; the fold's state is kept as last left. Right after «Настройки» stands the row «Модели агентов: все по умолчанию · изменить». (2) «изменить» opens `AppDialog`, titled «Модели агентов». A reserved one-line description in sm ink-2 reads «Выбор действует со следующего запуска роли; запуск, который уже идёт, доработает на прежней модели». Then 9 role rows, each with its select, and nothing folded (`ui` → Glossary: a setting stays in view). (3) Choose: the operator picks «sonnet» on «исполнитель». The save is optimistic, like the verdict (`ui` → Toggles; `rules/ui` → Conventions 6). The trigger reads «sonnet» at once, after a 6 px pencil square, because this is the operator's own choice (Pencil Rule). The row's second line reads «со следующего запуска». The header row reads «1 роль не по умолчанию». (4) Save: POST `/api/models`. On 200 nothing on screen moves. The server re-reads the run and broadcasts it, so another tab updates in place too. (5) A launch already running: when a role has one in flight, the second line adds «u4 · исполнитель уже работает — доработает на прежней модели». `run.json` → `running` records no model, so the page names none (Conventions 4, no false state). (6) The next launch picks the choice up: when its record lands, the line becomes «sonnet с запуска u14 · исполнитель · 10:42 МСК». The launch name is a link to that report in «Отчёты», and its reader shows `claude-sonnet-5-5` as recorded. Live data 3 keeps the dialog open while this happens. (7) Not applied: a launch that started after the save and recorded another model puts an amber dot in the row's margin. Its line reads in ink-1: «выбран sonnet, запуск u14 · исполнитель ушёл на opus». The header row takes the same dot and «1 роль не на выбранной модели». The operator should check it (`rules/ui` → Conventions 2; `ux 8`). (8) A save fails (refusal, server down, lost connection): the trigger and the line go back to the saved value. An error toast «Модель не сохранилась: <причина>» with «Повторить» stays until closed (`ux 4`; `ui` → Toast; Conventions 6). (9) Back to default: one step per role, the option «по умолчанию — opus». For every role at once, the footer button «Вернуть все по умолчанию» does it in one write. While nothing differs it is the blocked action: focusable, with `Hint` «Все роли уже по умолчанию — менять нечего» (`ux goal`: back to the defaults in one step). (10) Rows that can no longer act: once the run is past «настройка проекта», `fsloop-shots` and `shots-proof` will not launch again in this run. Their selects become the blocked action, `Hint` «Этап «настройка проекта» пройден — роль в прогоне больше не запускается» (`ux 2`; `ui` → Blocked action). (11) The run closes while the dialog is open: each select becomes its value as text in the same box (Strict 1). The description line reads «Прогон закрыт — модели больше не меняются». A write still in flight gets the 409 back, which reverts it and raises the toast. (12) Closed run: the row reads «Модели агентов: все по умолчанию · показать». The dialog opens read-only: models as text with the pencil square where the operator chose, the launches by model, and no footer. (13) `models.json` cannot be read (a broken hand edit): the header row shows `PartFailed`, «models.json не прочитан: <причина>». The dialog shows the defaults read-only, and a write is refused (409), so nothing the operator wrote by hand is overwritten. (14) Esc, ✕ or the overlay closes the dialog, and focus returns to «изменить» / «показать». No loading state: `models.json` arrives with the run model.
- RANGES: measured on the real root on 24.11.2026.
  - Roles: 9, fixed. Models: 4 (`opus`, `sonnet`, `haiku`, `fable`) plus «по умолчанию».
  - Runs: 6 of 70 are open and writable, 64 closed and read-only. The 3 folders without `run.json` have no row.
  - Saved choices: 0 `models.json` files exist on the root today, so every row is «по умолчанию».
  - Open runs hold 3–28 launches. By role and model: `fsloop-implement` 16 · opus, `fsloop-critic` 9 · opus, `spike-researcher` 2–3 · opus, `Explore` 1–2 · sonnet, `fsloop-shots` 1 · opus, `shots-proof` 1 · sonnet. The recorded ids are `claude-opus-5-5` and `claude-sonnet-5-5`.
  - Empty: an early run has 6 of 9 roles with no launch, which read «запусков не было» in ink-3.
  - Typical: 1–3 roles changed (assumed).
  - Volume: all 9 changed; one role with about 100 launches (the largest run holds 113); 3 of one role running at once (K = 3).
  - One `general-purpose · sonnet` launch exists; it is not a role here.
- LEADS: the header row's value comes first: «все по умолчанию», or «N ролей не по умолчанию», or the amber dot with «N роль не на выбранной модели». In the dialog, the reader takes in each trigger's model, then the rows whose trigger carries the pencil square (his choices), then any amber margin dot. The role word in sm ink-1 leads each row. The rows keep a fixed order by how often the role launches: исполнитель, критик, отладчик, карта, разведка, проверка текстов, проверка продакшена, рецепт кадров, проверка кадров. The order never changes live (Strict 1).
- ACTIONS:
  - Page main actions: none, unchanged (`ui` → Page chrome; the run page has no toolbar).
  - The row's own control: the `LinkButton` «изменить» on an open run, «показать» on a closed one.
  - In the dialog: one select per role; «Вернуть все по умолчанию»; the link to the launch a choice applied from; ✕.
  - Row or selection actions: none. Destructive actions: none. The reset is not armed: it deletes nothing and the work goes on (`ui` → Destructive action), so `rules/ui` → Scope's «no destructive action» still holds.
- ENTRY — the one entry point in u3's header: a `FactList` fact row labelled «Модели агентов», inside «Подробнее», directly after «Настройки», on both open and closed runs. u13 adds it to `facts.tsx` after u3 lands.
  - u3 reserves nothing. The label (14 characters) is no wider than «Запуски агентов», so the fold's label column keeps its width and opening it moves no value (Strict 1).
  - The models part leaves the page's «Настройки» value, because the new row now carries that fact (`ux 2`). The sidebar row's line 3 keeps the models (`PRODUCT.md` → Success criteria 3).
  - Nothing else links here: no tab, no sidebar control, no nav group.
- BLOCKS:
  - **Header row:** a `FactList` row; its value is plain text with the full list in its title («fsloop-implement — sonnet; fsloop-debug — haiku»), then « · » and a `LinkButton`. On a mismatch, `StatusDot` is drawn before the text with the warning tone. On a read failure, `PartFailed`.
  - **Dialog shell:** `AppDialog` (u2 moves it onto ui-sdk `dialog`): the title, the description line, the body scrolling inside the 85 vh cap, and the footer with one outline button. The «Вернуть все по умолчанию» button is the blocked action through `Hint`. Width is the smallest that fits, about 40 rem, so it fits at 900.
  - **Body list:** 9 rows of 44 px on `ListRow`'s metrics: the 24 px margin with its `rule`, the margin holding only the amber `Dot` on a mismatch; hairline rules between rows.
    - Line 1: the role word in sm ink-1, left. On the right a `CountSelect` (u2's, on ui-sdk `select`), 28 px.
    - Line 2: the agent id in mono, ink-3 (`fsloop-implement`), then « · » and the launches or status line: ink-3 at rest, ink-2 after a change, ink-1 on a mismatch. One line, cut at the end, whole in its title.
  - **`CountSelect` generalised by props:** the trigger is named by its row (`aria-labelledby`) instead of a visible «Поле:» repeated 9 times (`ux 2`). The trigger has one fixed width, the widest form «по умолчанию · sonnet», so changing the value moves nothing (Strict 1).
  - **Select options:** «по умолчанию» with detail «opus», then «opus», «sonnet», «haiku», «fable». Each option's count is this role's launches on that model in this run (the count slot). The trigger reads «opus · по умолчанию», or the chosen word after the pencil square.
  - **Other parts:** `notify` for the failure toast, `launchName()` for launch names, `mskTime` for times.
  - **New code:**
    - `src/app/models-dialog.tsx`, a product part composing the parts above (Components 2).
    - `shared/models.ts`, the one map: role → word, default and model words; launch → role; the «applied from» and mismatch facts. The server computes them once (Conventions 3). The 4 kinds `agentKind` already knows take its words. The other 5 get words of their own, because `shared/states.ts` is closed this pass (j16).
    - `server/models.ts`, the write beside `verdict.ts`.
    - The words in `src/app/words.ts`.
  - **Where defaults come from:** read from `agents/*.md` frontmatter, never copied. The one exception is `Explore`'s `sonnet`, named in `run.md` → Models.
- OPTIONS:
  - (O1) A fact row in «Подробнее» opens one `AppDialog` holding all 9 roles, each choice saved as it is made. Serves `ux goal` (careful defaults in view, a change in two clicks, back to defaults in one), `ux 7` (one layer), `rules/ui` → Layout 3.4 (settings are facts in the fold), Layout 2 (a setting, not an object, so the modal holds no address), and u3's header budget.
  - (O2) Nine inline selects in «Подробнее». Strains `ux 9` and Layout 3, because the fact list turns into a form. It adds 252 px to the header and 9 controls to a read page (`ux goal`, compact), and folds settings, which `ui` → Glossary forbids.
  - (O3) A popover from «Настройки». It nests 9 select popups inside a popover (layered focus and Escape, `ux 7`), puts content in a popover (`PRODUCT.md` anti-references), and is cramped at 28 rem.
  - (O4) A sixth tab «Модели». Breaks Layout 4: the tabs are the run's product. It adds a tab that would carry the same «9» forever (`ux 2`), and it widens the strip.
- CHOSEN: O1. It is the only one that keeps the header within u3's budget and the run page a reading page, while still showing all 9 roles at once. The dialog is one layer (`ux 7`) on parts that exist (`AppDialog`, `CountSelect`, `FactList`, `LinkButton`, `notify`). It saves the way the verdict already saves: optimistic, revert and toast on failure, so the product has one write pattern (heuristic 4, consistency). And every row shows the default, the operator's choice and the launch it took effect from (`ux 0`, `ux 3`).
- CONTRACT:
  - **The file.** `<run folder>/models.json` holds `{"version":1,"roles":{"fsloop-implement":{"model":"sonnet","at":"2026-11-24T10:40:12.345Z"},"fsloop-debug":{"model":null,"at":"…"}}}`.
    - The key is the agent type exactly as launched, `Explore` included.
    - `model` is one of `opus|sonnet|haiku|fable`, or `null`.
    - «по умолчанию» stores `null` with its `at`, so the page can still say from which launch the return to default applies.
    - `null` or a missing role means the default: the agent's frontmatter, or the per-launch choice `run.md` makes (sonnet for Map, sonnet for a mechanical unit, opus for a spike).
    - An explicit model overrides every per-launch choice for that role.
    - Only the latest choice per role is kept; the launches' recorded `model` is the history.
  - **The request.** `POST /api/models` with `content-type: application/json`, under the verdict's host and origin checks (127.0.0.1 only). The body is `{"run":"<project>/<id>","models":{"<role>":"<model>"|null, …}}`: one key from a select, every changed key from the reset. Every role and model must be valid or nothing is written. The write is atomic (a temp file, then rename) and runs serially with the store tick.
    - 200 returns `{"models":{…the whole roles map},"at":"…"}`, then a re-read and a broadcast.
  - **Refusals.** Each is `{"error"}`, shown in the toast as «Модель не сохранилась: <error>»:
    - 415 «Тело запроса — не JSON: нужен content-type application/json»
    - 413 (too large)
    - 403 (host or origin)
    - 404 «Прогон <id> не найден»
    - 409 «Прогон <id> закрыт — модели не меняются»
    - 409 «models.json не прочитан: <причина> — исправьте или удалите файл»
    - 400 «Роль <x> неизвестна: <the 9>»
    - 400 «Модель <x> неизвестна: opus, sonnet, haiku, fable»
    - 500 «Модель не сохранилась: <причина>»
  - **What the page shows** for each role: the model in force (the choice, or «по умолчанию · <default>»); its launches in this run by recorded model («16 запусков на opus · 1 работает»); «со следующего запуска» until the first launch of the role that started after `at` is recorded, then «с запуска <launchName> · HH:MM МСК»; and the amber mismatch when that launch's recorded id does not contain the chosen word. Ids are matched to models by family word: `claude-sonnet-5-5` ↔ `sonnet`.
JUDGED:
- —
ASSUMPTIONS:
- Mode, and how much to invent: Operate. This extends an existing surface (the run page) with one dialog inside the «Поля» world, so no concept tournament and no `concept-seed`; the run is unattended and the question tool is disabled. Source: new-work §3, `common.md` → The law, `law/ui.md` → Precedence.
- Phase 1, Round 1 (purpose, user, success). The operator of an open run changes a role's model mid-run, sees each role's model and default, and sees the next launch carry the change. Source: `## Reading`, last line; j28; `PRODUCT.md` → Users.
- Phase 1, Round 2 (content and ranges). As in RANGES. Source: measured on the real root.
- Why the entry is behind «Подробнее» and not a visible row: a visible 28 px row breaks u3's done-criterion (header with tabs ≤ 230 px at 1440). Source: assumed, from `units/u3/brief.md`.
- Why a choice saves at once instead of a draft and «Сохранить»: the operator alone writes it, and the verdict already saves that way. Source: assumed, from `ui` → Toggles and `rules/ui` → Conventions 6.
- What «по умолчанию» stores: `null` with `at`, not a deleted key. Source: assumed, so the page can say from which launch it applies.
- How far an explicit choice reaches: it overrides `run.md`'s per-launch choices for that role (a mechanical unit's sonnet, the spike's opus), and «по умолчанию» keeps them. Source: assumed, from the user's «выбор модели для агентов».
- How `cold-read`'s choice reaches it: `cold-read` is launched by `fsloop-implement`, not by the orchestrator, so its model has to travel through the implementer's prompt. Source: assumed; it belongs to the unit's skill side (`fsloop/ui.md` → Sub-agents).
- What is left out of the dialog: the craft critic's Assessments A and B, and ad hoc `general-purpose` launches. Source: assumed; `## Reading` lists nine roles.
- Row order: fixed, by how often a role launches, never re-sorted live. Source: assumed (Strict 1, `ux 6`).
- How an alias maps to a recorded id: by its family word in the id. `fable`'s recorded id was not seen on this root, so its match is not checked. Source: assumed.
- What a running launch shows: `run.json` → `running` records no model, so «доработает на прежней модели» names none. Source: measured.
- Which roles are blocked after setup: `fsloop-shots` and `shots-proof` launch only at «настройка проекта» (`init.md` steps 35–36; real runs `af8fa984`, `ad5c4a39`), so past that stage their selects are blocked. Source: assumed from those records.
- A `models.json` that cannot be read is never overwritten by a write. Source: assumed, protecting a hand edit (j28).
- The reset is not armed: it deletes nothing and stops no work. Source: `ui` → Destructive action.
- A mismatch is amber because the operator should check it. Source: `rules/ui` → Conventions 2, assumed to cover this case.
- The 5 other open runs on the root run skills that do not read `models.json`. A choice there shows its miss only after their next launch. Source: assumed, from j28 (only `main` after Integrate reads it).
- Role words for the 5 kinds `agentKind` does not know: «отладчик», «проверка текстов», «проверка продакшена», «рецепт кадров», «проверка кадров». Source: assumed; `cold-read` checks them (`ux 1`).
CANDIDATES:
- `run.json` could record whether its orchestrator reads `models.json`. The page could then block the choice up front on a run whose skill ignores it, instead of showing the miss after a launch.
- The «Отчёты» rail row could carry the launch's model on line 2, so the launches list shows what ran without opening each report.
- When `shared/states.ts` reopens, `KIND_WORDS` could take the five new role words, and `shared/models.ts` would read them from there (`code` → No duplication).

REVERSED (pass 2, f19, j49/j51 — the code and `DESIGN.md` → Run Settings rule over the text above):
- Line 2 is the status alone: the agent id is the role word's title, never a mono lead. At rest «по умолчанию», then only what the value does not say («по умолчанию · 1 запуск на opus», «запуск u19 работает»); a change «со следующего запуска», then «с запуска u17 · 11:42 МСК»; a return «по умолчанию со следующего запуска». Two inks: ink-3 at rest, ink-2 after a change and on a mismatch, which reads «запуск «u18» ушёл на opus — сообщите в сессии прогона» beside the amber dot.
- The value box is 100 px («■ sonnet» and the chevron); the operator's own value after the pencil square titled «ваш выбор»; a default as its value alone, «по умолчанию» on line 2.
- A setup role past «настройка проекта» has no blocked select: its model reads as text, line 2 «после настройки проекта не запускается».
- The margin keeps its 24 px without the rule; each row draws its own hairline, the last none. The footer box, once reserved, stays until the dialog closes; the reset arms in place — «Вернуть 1 роль по умолчанию?», then the reset.

REVERSED (pass 3, u16, u21 — the code and `DESIGN.md` → Run Settings rule over the text above and the pass 2 block):
- The dialog opens from «Модели агентов» at the tab strip's free right end; «Подробнее» holds no fact row for it (`SettingsFact` is gone).
- The description: the legend «■ — ваш выбор, без него — по умолчанию.», then «Выбор сохраняется сразу и действует со следующего запуска роли; уже идущий запуск закончит на прежней модели». An unread models.json: «models.json в папке прогона не прочитан — модели не меняются», then its cause giving way to «исправьте или удалите файл».
- Line 2 at rest says the role's work (`ROLE_DOES`), then only what the value does not say; no «по умолчанию» at rest — «по умолчанию со следующего запуска» only after a return. A mismatch reads «запуск «u18» ушёл на opus · сообщите в сессии прогона», the launch part giving way, the ask at its width; line 2's link keeps its underline inside the clip (`LINK_CLIP`).
- A setup role past «настройка проекта» has no row — no «после настройки проекта не запускается».
- The margin passes `ruled={false}`. The reset's blocked reason is per cause: «Прогон закрыт — модели больше не меняются», «models.json не прочитан — исправьте или удалите его: без файла всё по умолчанию», «Все роли уже по умолчанию — менять нечего». A failed save's toast «Модель не сохранилась: <роль>», a reset's «Модели не сохранились: 3 роли».

Files read: `C:/Users/kakaponick/Desktop/dev/fsloop/.claude/fsloop/runs/a64b4978/common.md`, `.../surfaces/shell.md`, `.../units/u3/brief.md`, `.../journal.md` (j28), `C:/Users/kakaponick/Desktop/dev/fsl/a64b4978/DESIGN.md`, `PRODUCT.md`, `.claude/rules/ui.md`, `fsloopui/src/app/facts.tsx`, `fsloopui/src/app/settings.tsx`, `fsloopui/server/verdict.ts`, `fsloopui/server/http.ts`, `fsloopui/src/ui/dialog.tsx`, `fsloopui/src/ui/select.tsx`, `fsloopui/shared/states.ts`, `C:/Users/kakaponick/Desktop/dev/fsloop/agents/*.md`, `C:/Users/kakaponick/Desktop/dev/fsloop/skills/fsloop/run.md`.

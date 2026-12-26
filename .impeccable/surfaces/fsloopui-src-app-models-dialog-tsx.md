---
version: 1
slug: "fsloopui-src-app-models-dialog-tsx"
primary_target: "fsloopui/src/app/models-dialog.tsx"
related_targets: []
---

LENS: shape
SHAPE:
- ANSWERS: «Which model does each fsloop agent role of this run use now, which of those did I choose instead of the default, and from which launch does my choice apply?». This comes from `common.md` → `## Reading`, last line (j28). The surface is a dialog over the run page, opened from a control at the free right end of the page's tab strip. The unit adds it to `PRODUCT.md` → Surfaces as «Модели агентов (диалог)». The same unit amends two lines that say there is one write: `PRODUCT.md` → Product Purpose («Its one write…») and `rules/ui` → Scope («one write», «the product has no settings»). Both now name `models.json` as the second write, as j28 decided. Once Scope no longer voids it, `ux 1`'s rule on a setting's name applies again.
- WALK: (1) Open run. At the tab strip's free right end stands the `LinkButton` «Модели агентов» (the strip stays one 40 px row; «Подробнее» holds no row for it). When a launch went against a choice, the lead's wait and the control name it («Модели агентов: 1 роль не на выбранной модели»). (2) The control opens `AppDialog`, titled «Модели агентов». A reserved description in sm ink-2 opens with the legend «■ — ваш выбор, без него — по умолчанию.», then reads «Выбор сохраняется сразу и действует со следующего запуска роли». Then one row per role the run can still launch (up to 8), taken as the dialog opens and held for the visit, each with its select, and nothing folded (`ui` → Glossary: a setting stays in view). (3) Choose: the operator picks «sonnet» on «исполнитель». The save is optimistic, like the verdict (`ui` → Toggles; `rules/ui` → Conventions 6). The trigger reads «■ sonnet» at once — the 6 px pencil square, titled «ваш выбор», before the operator's own value (Pencil Rule); a default shows its value alone. Line 2 reads «со следующего запуска · по умолчанию opus», the default it replaced. (4) Save: POST `/api/models`. On 200 nothing on screen moves. The server re-reads the run and broadcasts it, so another tab updates in place too. (5) A launch already running: line 2 adds «запуск u4 уже работает» (`runningOn`). `run.json` → `running` records no model, so the page names none (Conventions 4, no false state). (6) The next launch picks the choice up: when its record lands, line 2 becomes «с запуска u17 · 11:42 МСК · по умолчанию opus». The launch name is a link to that report in «Отчёты», and its reader shows `claude-sonnet-5-5` as recorded. Live data 3 keeps the dialog open while this happens. (7) Not applied: a launch that started after the save and recorded another model puts an amber dot in the row's margin. Line 2 reads in ink-2: «запуск «u18» ушёл на opus · сообщите о нём в сессии прогона» — the launch part gives way at a narrow width, the ask keeps its own, «в сессии прогона» copies the session's id (`AskInSession`), and the value's title names the default; on a closed run the line asks nothing; the launch name is a link whose underline stays inside the clip (`LINK_CLIP`). The operator should check it (`rules/ui` → Conventions 2; `ux 8`). (8) A save fails (refusal, server down, lost connection): the trigger and the line go back to the saved value. An error toast «Модель не сохранилась: <роль>», its cause in the description, with «Повторить», stays until closed; a reset's reads «Модели не сохранились: 3 роли» (`ux 4`; `ui` → Toast; Conventions 6). (9) Back to default: one step per role, the option marked «— по умолчанию» in the list; the line then reads «по умолчанию со следующего запуска». For every role at once, the footer button «Вернуть все по умолчанию» arms in place (`ui` → Destructive action, inside a modal): the first click asks «Вернуть 1 роль по умолчанию?» — counting only the roles it will change —, the second writes everything in one request. When nothing differs it is the blocked action: focusable, with `Hint`, its reason per cause — «Менять нечего — всё, что ещё можно изменить, по умолчанию», «Прогон закрыт — модели больше не меняются», «models.json не прочитан — исправьте или удалите его: без файла всё по умолчанию» (`ux goal`: back to the defaults in one step). The footer's box, once reserved, stays until the dialog closes. (10) Roles that can no longer act: once the run is past «настройка проекта», `fsloop-shots` and `shots-proof` will not launch again in this run, so they have no row (`ux 2`: a row that can never act is noise). (11) The run closes while the dialog is open: each select becomes its value as text in the same box (Strict 1). The description reads «Прогон закрыт — модели больше не меняются». A write still in flight gets the 409 back, which reverts it and raises the toast. (12) Closed run: the control reads «Модели агентов» too and the dialog opens read-only: models as text with the pencil square where the operator chose, the launches by model, no row for the two setup roles, and no footer; a choice nothing followed reads «выбор не успел подействовать». (13) `models.json` cannot be read (a broken hand edit): the description reads «models.json в папке прогона не прочитан — запуски идут на моделях по умолчанию», its cause giving way to «исправьте или удалите файл». The dialog shows the defaults read-only, and a write is refused (409), so nothing the operator wrote by hand is overwritten. (14) Esc, ✕ or the overlay closes the dialog, and focus returns to the control. No loading state: `models.json` arrives with the run model; a dialog opened before the run is read holds the rows' box at the loading height until it closes.
- RANGES: measured on the real root on 24.11.2026.
  - Roles: 8, fixed — the cold read, always on Sonnet, is none of them. Models: 4 (`opus`, `sonnet`, `haiku`, `fable`) plus «по умолчанию».
  - Runs: 6 of 70 are open and writable, 64 closed and read-only. The 3 folders without `run.json` have no row.
  - Saved choices: 0 `models.json` files exist on the root today, so every row is «по умолчанию».
  - Open runs hold 3–28 launches. By role and model: `fsloop-implement` 16 · opus, `fsloop-critic` 9 · opus, `spike-researcher` 2–3 · opus, `Explore` 1–2 · sonnet, `fsloop-shots` 1 · opus, `shots-proof` 1 · sonnet. The recorded ids are `claude-opus-5-5` and `claude-sonnet-5-5`.
  - Empty: an early run has 5 of 8 roles with no launch; their line 2 says only what the role does.
  - Typical: 1–3 roles changed (assumed).
  - Volume: all 8 changed; one role with about 100 launches (the largest run holds 113); 3 of one role running at once (K = 3).
  - One `general-purpose · sonnet` launch exists; it is not a role here.
- LEADS: in the dialog, the reader takes in each trigger's model, then the rows whose trigger carries the pencil square (his choices), then any amber margin dot. The role word in sm ink-1 leads each row. The rows keep a fixed order by how often the role launches: исполнитель, критик, отладчик, карта, разведка, проверка продакшена, рецепт съёмки кадров, проверка снятых кадров. The order never changes live (Strict 1).
- ACTIONS:
  - Page main actions: none, unchanged (`ui` → Page chrome; the run page has no toolbar).
  - The page's own control: the `LinkButton` «Модели агентов» at the tab strip's free right end, on an open run and a closed one.
  - In the dialog: one select per role; «Вернуть все по умолчанию»; the link to the launch a choice applied from; ✕.
  - Row or selection actions: none. Destructive actions: none. The reset deletes nothing and the work goes on, but inside a modal it arms in place (`ui` → Destructive action), so `rules/ui` → Scope's «no destructive action» still holds.
- ENTRY — the one entry point: the `LinkButton` «Модели агентов» at the tab strip's free right end, beside «Критики прогона», on both open and closed runs.
  - It is named by the dialog's title (`ux 1`), so a control and the dialog it opens say one word.
  - The models part leaves the page's «Настройки» value, because the dialog carries that fact (`ux 2`). The sidebar row's title keeps the models («агенты прогона на …», `PRODUCT.md` → Success criteria 3).
  - Nothing else links here: no tab, no sidebar control, no nav group.
- BLOCKS:
  - **Dialog shell:** `AppDialog` (on ui-sdk `dialog`) through `SettingsDialog`: the title, the description (legend, then the rule of when a choice acts), the body scrolling inside the 85 vh cap, and the footer with one outline button, the blocked action through `Hint` when it cannot act. Width is the smallest that fits, about 40 rem, so it fits at 900.
  - **Body list:** one 44 px row per role on `ListRow`'s metrics. The margin keeps its 24 px with no rule (`ruled={false}`: a list of settings), holding only the amber `Dot` on a mismatch; each row draws its own hairline, the last none.
    - Line 1: the role word in sm ink-1, left; the agent id is its title, never a mono lead. On the right a `CountSelect` (on ui-sdk `select`), 28 px.
    - Line 2: what the role does (`ROLE_DOES`), then only what the value does not say: «· 1 запуск на opus», «запуск u19 работает»; after a change «со следующего запуска · по умолчанию opus», then «с запуска u17 · 11:42 МСК · по умолчанию opus»; after a return «по умолчанию со следующего запуска». Two inks: ink-3 at rest, ink-2 after a change and on a mismatch. One line, cut at the end, whole in its title.
  - **`CountSelect` generalised by props:** the trigger is named by its row (`aria-labelledby`) instead of a visible «Поле:» repeated on every row (`ux 2`). The value box is 100 px («■ sonnet» and the chevron), fixed, so changing the value moves nothing (Strict 1).
  - **Select options:** «по умолчанию» with the default as its detail, marked «— по умолчанию» in the list, then «opus», «sonnet», «haiku», «fable». A model's second part is this role's launches on it in this run, «opus — 16 запусков»; a model never used stands alone.
  - **Other parts:** `notify` for the failure toast, `launchName()` for launch names, `mskTime` for times.
  - **Code:**
    - `src/app/models-dialog.tsx`, a product part composing the parts above (Components 2), and `src/app/agent-settings.tsx`, the parts it shares with the critics' dialog.
    - `shared/models.ts`, the one map: role → word, default and model words; launch → role; the «applied from» and mismatch facts. The server computes them once (Conventions 3). The words are `shared/states.ts`'s (`ROLE_WORDS`), four of them the launch kinds' own.
    - `server/models.ts`, the write beside `verdict.ts`.
    - The dialog's words in `src/app/settings-words.ts`; its title in `src/app/words.ts`.
  - **Where defaults come from:** read from `agents/*.md` frontmatter, never copied. The one exception is `Explore`'s `sonnet`, named in `run.md` → Models.
- OPTIONS:
  - (O1) One control at the tab strip's end opens one `AppDialog` holding every role, each choice saved as it is made. Serves `ux goal` (careful defaults in view, a change in two clicks, back to defaults in one), `ux 7` (one layer), `rules/ui` → Layout 2 (a setting, not an object, so the modal holds no address), and the run page's header budget.
  - (O2) Eight inline selects in «Подробнее». Strains `ux 9` and Layout 3, because the fact list turns into a form. It adds 224 px to the header and 8 controls to a read page (`ux goal`, compact), and folds settings, which `ui` → Glossary forbids.
  - (O3) A popover from «Настройки». It nests 8 select popups inside a popover (layered focus and Escape, `ux 7`), puts content in a popover (`PRODUCT.md` anti-references), and is cramped at 28 rem.
  - (O4) A sixth tab «Модели». Breaks Layout 4: the tabs are the run's product. It adds a tab that would carry the same «8» forever (`ux 2`), and it widens the strip.
- CHOSEN: O1. It is the only one that keeps the header within its budget and the run page a reading page, while still showing every role at once. The dialog is one layer (`ux 7`) on parts that exist (`AppDialog`, `CountSelect`, `LinkButton`, `notify`). It saves the way the verdict already saves: optimistic, revert and toast on failure, so the product has one write pattern (heuristic 4, consistency). And every row shows the default, the operator's choice and the launch it took effect from (`ux 0`, `ux 3`).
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
  - **Refusals.** Each is `{"error"}`; the toast's title names the role («Модель не сохранилась: <роль>») and its description is the cause below without the server's own repeat of the title:
    - 415 «Тело запроса — не JSON: нужен content-type application/json»
    - 413 (too large)
    - 403 (host or origin)
    - 404 «Прогон <id> не найден»
    - 409 «Прогон <id> закрыт — модели не меняются»
    - 409 «models.json не прочитан: <причина> — исправьте или удалите файл»
    - 400 «Роль <x> неизвестна: <the 8>»
    - 400 «Модель <x> неизвестна: opus, sonnet, haiku, fable»
    - 500 «Модель не сохранилась: <причина>»
  - **What the page shows** for each role: the model in force (the choice, or the default as the value alone); its launches in this run by recorded model («1 запуск на opus»); «со следующего запуска» until the first launch of the role that started after `at` is recorded, then «с запуска <launchName> · HH:MM МСК»; and the amber mismatch when that launch's recorded id does not contain the chosen word. Ids are matched to models by family word: `claude-sonnet-5-5` ↔ `sonnet`.
JUDGED:
- —
ASSUMPTIONS:
- Mode, and how much to invent: Operate. This extends an existing surface (the run page) with one dialog inside the «Поля» world, so no concept tournament and no `concept-seed`; the run is unattended and the question tool is disabled. Source: new-work §3, `common.md` → The law, `law/ui.md` → Precedence.
- Phase 1, Round 1 (purpose, user, success). The operator of an open run changes a role's model mid-run, sees each role's model and default, and sees the next launch carry the change. Source: `## Reading`, last line; j28; `PRODUCT.md` → Users.
- Phase 1, Round 2 (content and ranges). As in RANGES. Source: measured on the real root.
- Why the control stands at the tab strip's end and not in «Подробнее»: a visible fact row breaks the header's budget (≤ 230 px at 1440), and the strip's free end costs no height; the control is named by the dialog it opens. Source: pass 3 (u16, u21), the code.
- Why a choice saves at once instead of a draft and «Сохранить»: the operator alone writes it, and the verdict already saves that way. Source: assumed, from `ui` → Toggles and `rules/ui` → Conventions 6.
- What «по умолчанию» stores: `null` with `at`, not a deleted key. Source: assumed, so the page can say from which launch it applies.
- How far an explicit choice reaches: it overrides `run.md`'s per-launch choices for that role (a mechanical unit's sonnet, the spike's opus), and «по умолчанию» keeps them. Source: assumed, from the user's «выбор модели для агентов».
- What is left out of the dialog: the cold read, which always runs on Sonnet, so a choice would change nothing (the user's word, j118); the craft critic's Assessments A and B (they are «Критики прогона»); and ad hoc `general-purpose` launches. Source: j118, else assumed.
- Row order: fixed, by how often a role launches, never re-sorted live. Source: assumed (Strict 1, `ux 6`).
- How an alias maps to a recorded id: by its family word in the id. `fable`'s recorded id was not seen on this root, so its match is not checked. Source: assumed.
- What a running launch shows: `run.json` → `running` records no model, so the line names none. Source: measured.
- Which roles have no row: `fsloop-shots` and `shots-proof` launch only at «настройка проекта» (`init.md` steps 35–36; real runs `af8fa984`, `ad5c4a39`), so past that stage the dialog lists neither. Source: assumed from those records.
- A `models.json` that cannot be read is never overwritten by a write. Source: assumed, protecting a hand edit (j28).
- The reset deletes nothing and stops no work, yet arms in place: it is a bulk change inside a modal, and the count it names is the roles it will really change. Source: `ui` → Destructive action; pass 2 (f19).
- A mismatch is amber because the operator should check it, and the ask names where he acts, «в сессии прогона». Source: `rules/ui` → Conventions 2, assumed to cover this case; `PRODUCT.md` → Glossary «сессия прогона».
- The 5 other open runs on the root run skills that do not read `models.json`. A choice there shows its miss only after their next launch. Source: assumed, from j28 (only `main` after Integrate reads it).
- Role words for the 4 kinds `agentKind` does not know: «отладчик», «проверка продакшена», «рецепт съёмки кадров», «проверка снятых кадров». Source: assumed (`ux 1`).
CANDIDATES:
- `run.json` could record whether its orchestrator reads `models.json`. The page could then block the choice up front on a run whose skill ignores it, instead of showing the miss after a launch.
- The «Отчёты» rail row could carry the launch's model on line 2, so the launches list shows what ran without opening each report.

Files read: `C:/Users/kakaponick/Desktop/dev/fsloop/.claude/fsloop/runs/a64b4978/common.md`, `.../surfaces/shell.md`, `.../units/u3/brief.md`, `.../journal.md` (j28), `C:/Users/kakaponick/Desktop/dev/fsl/a64b4978/DESIGN.md`, `PRODUCT.md`, `.claude/rules/ui.md`, `fsloopui/src/app/facts.tsx`, `fsloopui/src/app/settings.tsx`, `fsloopui/server/verdict.ts`, `fsloopui/server/http.ts`, `fsloopui/src/ui/dialog.tsx`, `fsloopui/src/ui/select.tsx`, `fsloopui/shared/states.ts`, `C:/Users/kakaponick/Desktop/dev/fsloop/agents/*.md`, `C:/Users/kakaponick/Desktop/dev/fsloop/skills/fsloop/run.md`.

# fsloopUI — notes for agents

## ui-sdk

ui-sdk is fsloopUI's one component library: `.claude/rules/ui.md` → Components 1–3 (at the repo root) says what is built from what. The shared parts live in `src/ui/` and the data table in `src/table/` (on `@tanstack/react-table`); no other component library is installed.

Before using ui-sdk (`@ui-sdk/react`, `@ui-sdk/core`), follow the `ui-sdk` skill if it's installed (`.claude/skills/ui-sdk/` at the repo root), and read `node_modules/@ui-sdk/react/docs/llms.txt`.

To build a new component, also search `node_modules/@ui-sdk/react/docs/core.md` by heading (it is over 300 KB — never read it whole), and read `rendering.md` next to it in the same `docs/` folder.

// Inside a ui-sdk toolbar a control joins its one Tab stop through `ToolbarButton` (or `ToolbarInput`) and its arrow
// keys; outside one it keeps its own stop. The table kit's adaptive toolbar sets it: «horizontal» on its line,
// «vertical» in its «…». A select joins only the line: its trigger keeps ↑/↓ and Home/End, which open its list (a
// combobox's own keys), so in a vertical toolbar no key would walk past it — there it keeps its own Tab stop.
import { createContext } from "react";

export type ToolbarOrientation = "horizontal" | "vertical";

export const InToolbar = createContext<ToolbarOrientation | false>(false);

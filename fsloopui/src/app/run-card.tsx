// A run in the sidebar (surfaces/shell.md → BLOCKS; the user's words: «карточка содержит: 1. проект 2. выбранные
// настройки текущего прогона 3. состояние текущего прогона»): one `ListRow`, one link as a whole with nothing focusable
// inside (rules/ui → Conventions 8). An open run's row is three lines, 60 px — project · id with its liveness, what
// waits in ink-1 or its stage, its settings; a closed run's two, 44 px — project · id with its age since close, its
// outcome and settings. The margin's dot is the row's state. Its lines come from its group, never from a live change,
// so a held row keeps its height (rules/ui → Strict 1); the open run wears the pencil bar, a changed one the edge mark.
import { Link } from "react-router-dom";
import type { RunCard } from "../../shared/model.ts";
import { cn } from "@/lib/utils";
import { EDGE_MARK, flatItem, ListRow, TARGET_MARK } from "../ui/index.ts";
import type { Group } from "./held.ts";
import { runPath } from "./routes.ts";
import { NEW_MARK, runRow } from "./words.ts";

export interface RunRowProps {
  card: RunCard;
  /** The group the row is placed in: it decides the row's lines. */
  group: Group;
  /** The shell's «now»: the data's time while the connection is lost. */
  now: number;
  /** The connection is lost: the liveness is not confirmed. */
  lost: boolean;
  /** The run the page shows. */
  current: boolean;
  /** Changed since the operator last opened it, or placed new by the strip. */
  fresh: boolean;
  /** Its folder is gone. */
  gone: boolean;
  /** The operator chose it (the band's popover closes on it). */
  onPick?: () => void;
}

export function RunRow({ card, group, now, lost, current, fresh, gone, onPick }: RunRowProps) {
  const face = runRow(card, group, now, { lost, gone });
  const mark = fresh && !gone;
  return (
    <ListRow
      render={<Link to={runPath(card.key)} onClick={onPick} />}
      {...flatItem(card.key)}
      aria-current={current ? "page" : undefined}
      aria-label={mark ? `${face.label} · ${NEW_MARK}` : face.label}
      data-group={group}
      data-edge={mark ? "" : undefined}
      tone={face.tone}
      name={{
        text: (
          <>
            {card.project} <span className="font-mono text-xs font-normal text-muted-foreground">{card.id}</span>
          </>
        ),
        title: `${card.project} · ${card.id}`,
      }}
      fact={face.fact && <span title={face.factTitle ?? undefined}>{face.fact}</span>}
      second={face.loud ? { text: <span className="text-foreground">{face.second.text}</span>, title: face.second.title } : face.second}
      third={face.third ?? undefined}
      className={cn(current ? TARGET_MARK : mark && EDGE_MARK)}
    />
  );
}

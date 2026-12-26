// A value that copies itself where it stands (code-1): a place in the code, a path, a command. The text itself is the
// button, the copy glyph after its last character; a click copies the value and the toast says what was copied. One part
// for every reader of such a value — «Соглашения»' places, the kit, the environment's paths and commands.
import { CopyIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "./button.tsx";
import { copyLabel } from "./menu.tsx";
import { copyText } from "./toast.tsx";
import { Hint } from "./tooltip.tsx";

export interface CopyTextProps {
  /** What goes to the clipboard, and into the button's name after what it is. */
  value: string;
  /** What the value is, in the accusative: «место», «путь», «команду» — «Скопировать место». */
  what: string;
  /** The toast's words after «Скопировано: » where they are not `what`: the place itself, cut to the title's room. */
  copied?: string;
  /** The value as its text draws it: an inline code span, a path that breaks after its slashes. */
  children: ReactNode;
}

export function CopyText({ value, what, copied = what, children }: CopyTextProps) {
  return (
    <Hint label={copyLabel(what)}>
      {/* sized by its text, never a control's box: the value wraps inside it, its icon after its last character; no
          padding of its own, so a bracket or a comma beside it stands as close as it does to plain text (map craft-6) */}
      <Button
        size="none"
        aria-label={`${copyLabel(what)} ${value}`}
        className="inline max-w-full rounded-sm px-0 text-left align-baseline whitespace-normal text-foreground [overflow-wrap:anywhere] [&_svg]:relative [&_svg]:top-px [&_svg]:ml-0.5 [&_svg]:inline [&_svg]:size-3 [&_svg]:align-baseline"
        onClick={() => void copyText(value, copied)}
      >
        {children}
        <CopyIcon aria-hidden="true" className="text-muted-foreground" />
      </Button>
    </Hint>
  );
}

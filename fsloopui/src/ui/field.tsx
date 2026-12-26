// The field look (DESIGN.md → Controls, The Focus Rule): one look for every text field of the product — 28 px, a 1 px
// hairline on a transparent ground; focused by the keyboard, its border turns pencil with a 2 px pencil halo at 40 %
// beside it. `input` draws the group round an input (the search, the journal's jump field), `textarea` the textarea
// itself (the verdict's note). A caller adds only its own box: its width, its padding, its height.
import { cn } from "@/lib/utils";
import { FOCUS_OUTLINE } from "./button.tsx";

const EASE = "transition-colors duration-(--duration-fast) ease-(--ease) motion-reduce:transition-none";
const HAIRLINE = "rounded-md border border-border bg-transparent text-sm";

export const FIELD = {
  input: cn("flex h-7 items-center", HAIRLINE, EASE, "has-[input:focus-visible]:border-pencil has-[input:focus-visible]:ring-2 has-[input:focus-visible]:ring-ring/40"),
  textarea: cn(HAIRLINE, EASE, FOCUS_OUTLINE, "px-2 py-1 text-foreground placeholder:text-muted-foreground focus-visible:border-pencil focus-visible:ring-2 focus-visible:ring-ring/40"),
} as const;

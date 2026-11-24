// The loading state (rules/ui → Strict 2, Tables 2): the word «Загрузка…» with a spinner, centred in the region
// that loads. The region already has its final size — the part fills it and never sizes it — so what replaces it
// lands without a shift (Strict 1). Never a skeleton. A table's first load is framed: the table's own bordered box.
import { LoaderCircleIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export const LOADING_WORD = "Загрузка…";

export interface LoadingProps {
  /** A bordered frame over the whole region: a table's first load (Tables 2). */
  framed?: boolean;
  className?: string;
}

export function Loading({ framed = false, className }: LoadingProps) {
  return (
    <div
      role="status"
      data-slot="loading"
      className={cn("flex size-full min-h-[inherit] items-center justify-center gap-2 text-sm text-muted-foreground", framed && "rounded-md border border-border", className)}
    >
      <LoaderCircleIcon aria-hidden="true" className="size-4 shrink-0 animate-spin motion-reduce:animate-none" />
      <span>{LOADING_WORD}</span>
    </div>
  );
}

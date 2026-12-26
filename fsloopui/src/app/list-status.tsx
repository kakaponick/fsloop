// The status bar of a view that is one list — «Соглашения», «Журнал»: the one part of such a view the shared clock
// ticks, so the age alone renders again, never the list (map craft-9, craft-30).
import type { Forms } from "../../shared/text.ts";
import { StatusBar } from "@/table";
import { useNow } from "./clock.tsx";
import { useUpdatedAt } from "./live.tsx";
import { isoOf } from "./time.ts";

export function ListStatus({ shown, total, noun, closed }: { shown: number; total: number; noun: Forms; closed: boolean }) {
  const now = useNow();
  const updated = useUpdatedAt();
  return <StatusBar counted shown={shown} total={total} noun={noun} updatedAt={isoOf(updated)} now={now} closed={closed} />;
}

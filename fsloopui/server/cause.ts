// Why the disk did not give, take or hold a file, in plain words: node's own message carries the machine's path, its code
// and an English phrase, so no route answers with it (p4-review-critic-runtime runtime-2). Only a code no word stands
// for is named.
import { GONE } from "../shared/env.ts";

const codeOf = (e: unknown): string | undefined => {
  const code = (e as NodeJS.ErrnoException | null)?.code;
  return typeof code === "string" ? code : undefined;
};
const unnamed = (words: string, e: unknown) => {
  const code = codeOf(e);
  return code ? `${words} (${code})` : words;
};

/** The words a read and a write share; undefined for a code they do not. */
function common(e: unknown): string | undefined {
  switch (codeOf(e)) {
    case "EACCES":
    case "EPERM":
      return "нет доступа";
    case "EBUSY":
      return "файл занят другой программой";
    case "EISDIR":
      return "на месте файла — папка";
  }
}

/** Why a file or a folder was not read. */
export function whyNot(e: unknown, what: "file" | "dir" = "file"): string {
  switch (codeOf(e)) {
    case "ENOENT":
    case "ENOTDIR":
      return GONE[what];
    case "EBUSY":
      if (what === "dir") return "папка занята другой программой";
      break;
    case "ERR_STRING_TOO_LONG":
    case "ERR_FS_FILE_TOO_LARGE":
      return "файл слишком большой";
  }
  return common(e) ?? unnamed("не открывается", e);
}

/** Why a run folder gave no run: a file of it the disk did not give, else a file the skill's reader could not take apart
 * — its own error is no word for the page. */
export const whyNotParsed = (e: unknown): string => (codeOf(e) ? whyNot(e) : "файлы прогона не разобраны");

/** Why a file of a run folder was not saved. */
export function whyNotSaved(e: unknown): string {
  switch (codeOf(e)) {
    case "ENOENT":
    case "ENOTDIR":
      return "папки прогона больше нет";
    case "ENOSPC":
      return "на диске нет места";
    case "EROFS":
      return "диск открыт только для чтения";
  }
  return common(e) ?? unnamed("файл не записывается", e);
}

/** Why a file's text is not JSON, from the error `JSON.parse` threw: where it broke, or the character it stopped at —
 * node gives one or the other. */
export function whyNotJson(e: unknown): string {
  const text = e instanceof Error ? e.message : "";
  const at = /\(line (\d+) column (\d+)\)/.exec(text);
  if (at) return `это не JSON: ошибка в строке ${at[1]}, позиция ${at[2]}`;
  const token = /^Unexpected token '(.+?)',/su.exec(text);
  if (token) return `это не JSON: лишний знак «${token[1]}»`;
  return text.startsWith("Unexpected end") ? "это не JSON: текст обрывается" : "это не JSON";
}

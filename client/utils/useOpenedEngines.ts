import { useCallback, useMemo, useState } from "preact/hooks";
import type { SortMode } from "../types";

const OPENED_STORAGE_KEY = "wdis-opened-engines";

type OpenedRecord = Record<string, string[]>;

function loadOpened(): OpenedRecord {
  try {
    const value: unknown = JSON.parse(
      sessionStorage.getItem(OPENED_STORAGE_KEY) || "{}"
    );
    if (typeof value !== "object" || value === null || Array.isArray(value)) {
      return {};
    }
    return Object.fromEntries(
      Object.entries(value).filter(
        (entry): entry is [string, string[]] =>
          Array.isArray(entry[1]) &&
          entry[1].every((id: unknown) => typeof id === "string")
      )
    );
  } catch {
    return {};
  }
}

function saveOpened(record: OpenedRecord): void {
  try {
    sessionStorage.setItem(OPENED_STORAGE_KEY, JSON.stringify(record));
  } catch (error) {
    console.error("Failed to save opened engines to sessionStorage:", error);
  }
}

/**
 * 検索語と並び順の組み合わせごとに、開いたサイトを記録する
 * 記録はブラウザのタブを閉じると消える
 */
export function useOpenedEngines(query: string, sortMode: SortMode) {
  const [record, setRecord] = useState<OpenedRecord>(loadOpened);
  const key = `${sortMode}:${query.trim()}`;

  const openedIds = useMemo(() => new Set(record[key] ?? []), [record, key]);

  const markOpened = useCallback(
    (ids: string[]) => {
      if (ids.length === 0) return;
      setRecord((previous) => {
        const next = {
          ...previous,
          [key]: [...new Set([...(previous[key] ?? []), ...ids])],
        };
        saveOpened(next);
        return next;
      });
    },
    [key]
  );

  const resetOpened = useCallback(
    (ids: string[]) => {
      setRecord((previous) => {
        const next = {
          ...previous,
          [key]: (previous[key] ?? []).filter((id) => !ids.includes(id)),
        };
        saveOpened(next);
        return next;
      });
    },
    [key]
  );

  return { openedIds, markOpened, resetOpened };
}

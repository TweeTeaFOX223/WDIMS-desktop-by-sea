import type { SavedSearch } from "../types";

/**
 * 検索ワードを先頭に追加。空の場合や登録済みの場合は元の配列を返す
 */
export function addSavedSearch(
  searches: SavedSearch[],
  query: string,
  now: Date = new Date()
): SavedSearch[] {
  const trimmed = query.trim();
  if (!trimmed || searches.some((search) => search.query === trimmed)) {
    return searches;
  }
  const id = `search-${now.getTime()}-${Math.random().toString(36).slice(2, 8)}`;
  return [{ id, query: trimmed, createdAt: now.toISOString() }, ...searches];
}

export function markSearchChecked(
  searches: SavedSearch[],
  id: string,
  now: Date = new Date()
): SavedSearch[] {
  return searches.map((search) =>
    search.id === id ? { ...search, lastCheckedAt: now.toISOString() } : search
  );
}

export function removeSavedSearch(
  searches: SavedSearch[],
  id: string
): SavedSearch[] {
  return searches.filter((search) => search.id !== id);
}

/**
 * 日時を「5日前」のような表記に変換
 */
export function formatElapsed(isoDate: string, now: Date = new Date()): string {
  const time = new Date(isoDate).getTime();
  if (Number.isNaN(time)) return "日時不明";

  const minutes = Math.floor((now.getTime() - time) / 60000);
  if (minutes < 1) return "たった今";
  if (minutes < 60) return `${minutes}分前`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}時間前`;
  return `${Math.floor(hours / 24)}日前`;
}

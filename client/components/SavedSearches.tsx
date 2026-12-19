import type { SavedSearch } from "../types";
import { formatElapsed } from "../utils/savedSearches";

interface SavedSearchesProps {
  searches: SavedSearch[];
  currentQuery: string;
  onSave: (query: string) => void;
  onSelect: (query: string) => void;
  onMarkChecked: (id: string) => void;
  onDelete: (id: string) => void;
}

export function SavedSearches({
  searches,
  currentQuery,
  onSave,
  onSelect,
  onMarkChecked,
  onDelete,
}: SavedSearchesProps) {
  const trimmed = currentQuery.trim();
  const isSaved = searches.some((search) => search.query === trimmed);

  if (!trimmed && searches.length === 0) return null;

  return (
    <section className="saved-searches" aria-label="保存した検索ワード">
      {trimmed && !isSaved && (
        <button
          type="button"
          className="toolbar-btn"
          onClick={() => onSave(trimmed)}
        >
          「{trimmed}」を保存
        </button>
      )}
      {searches.length > 0 && (
        <ul className="saved-search-list">
          {searches.map((search) => (
            <li
              key={search.id}
              className={`saved-search-item ${
                search.query === trimmed ? "active" : ""
              }`}
            >
              <button
                type="button"
                className="saved-search-query"
                onClick={() => onSelect(search.query)}
                aria-current={search.query === trimmed ? "true" : undefined}
              >
                {search.query}
              </button>
              <span
                className="saved-search-date"
                title={
                  search.lastCheckedAt
                    ? new Date(search.lastCheckedAt).toLocaleString("ja-JP")
                    : undefined
                }
              >
                {search.lastCheckedAt
                  ? `前回確認 ${formatElapsed(search.lastCheckedAt)}`
                  : "未確認"}
              </span>
              <button
                type="button"
                className="saved-search-action"
                onClick={() => onMarkChecked(search.id)}
                aria-label={`「${search.query}」を確認済みにする`}
              >
                確認済みにする
              </button>
              <button
                type="button"
                className="saved-search-action"
                onClick={() => onDelete(search.id)}
                aria-label={`「${search.query}」を削除`}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

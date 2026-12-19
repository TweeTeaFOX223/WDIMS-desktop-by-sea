import { useState } from "preact/hooks";
import type { SearchEngine, SortMode } from "../types";
import { getEngineSearchUrl } from "../utils/searchUtils";
import {
  openAllInBrowser,
  openInNewTab,
  type OpenAllResult,
  type OpenTarget,
} from "../utils/openAll";

interface SearchToolbarProps {
  engines: SearchEngine[];
  query: string;
  sortMode: SortMode;
  openedIds: ReadonlySet<string>;
  onSortModeChange: (sortMode: SortMode) => void;
  onMarkOpened: (engineIds: string[]) => void;
  onResetOpened: (engineIds: string[]) => void;
  /** 一括で開く処理。省略時はwindow.openを使用 */
  onOpenAll?: (
    targets: OpenTarget[]
  ) => OpenAllResult | Promise<OpenAllResult>;
}

export function SearchToolbar({
  engines,
  query,
  sortMode,
  openedIds,
  onSortModeChange,
  onMarkOpened,
  onResetOpened,
  onOpenAll = openAllInBrowser,
}: SearchToolbarProps) {
  const [message, setMessage] = useState("");
  const [isOpening, setIsOpening] = useState(false);

  const unopened = engines.filter((engine) => !openedIds.has(engine.id));
  const openedCount = engines.length - unopened.length;
  const nextEngine = unopened[0];

  const handleOpenNext = () => {
    if (!nextEngine) return;
    if (openInNewTab(getEngineSearchUrl(nextEngine, query, sortMode))) {
      onMarkOpened([nextEngine.id]);
      setMessage(`${nextEngine.name}を開きました。`);
    } else {
      setMessage(
        "ブラウザにブロックされました。このページのポップアップを許可してください。"
      );
    }
  };

  const handleOpenAll = async () => {
    setIsOpening(true);
    try {
      // window.openはクリック操作の直後に呼ぶ必要があるため、先にawaitを挟まない
      const result = await onOpenAll(
        unopened.map((engine) => ({
          id: engine.id,
          url: getEngineSearchUrl(engine, query, sortMode),
        }))
      );
      onMarkOpened(result.openedIds);
      setMessage(result.message ?? "");
    } catch (error) {
      console.error("Failed to open engines:", error);
      setMessage("一括で開く処理に失敗しました。");
    } finally {
      setIsOpening(false);
    }
  };

  return (
    <div className="search-toolbar">
      <div className="search-toolbar-row">
        <div className="sort-toggle" role="group" aria-label="検索結果の並び順">
          <button
            type="button"
            className={sortMode === "default" ? "active" : ""}
            aria-pressed={sortMode === "default"}
            onClick={() => onSortModeChange("default")}
          >
            標準
          </button>
          <button
            type="button"
            className={sortMode === "newest" ? "active" : ""}
            aria-pressed={sortMode === "newest"}
            onClick={() => onSortModeChange("newest")}
          >
            新着順
          </button>
        </div>

        <span className="opened-progress">
          確認済み {openedCount}/{engines.length}件
        </span>

        <button
          type="button"
          className="toolbar-btn toolbar-btn-primary"
          onClick={handleOpenNext}
          disabled={!nextEngine || isOpening}
          title={nextEngine ? `次: ${nextEngine.name}` : undefined}
        >
          次の未確認サイトを開く
        </button>
        <button
          type="button"
          className="toolbar-btn"
          onClick={handleOpenAll}
          disabled={!nextEngine || isOpening}
        >
          未確認の{unopened.length}件を一括で開く
        </button>
        <button
          type="button"
          className="toolbar-btn"
          onClick={() => {
            onResetOpened(engines.map((engine) => engine.id));
            setMessage("");
          }}
          disabled={openedCount === 0 || isOpening}
        >
          確認済みをリセット
        </button>
      </div>
      <p className="toolbar-message" role="status">
        {message}
      </p>
    </div>
  );
}

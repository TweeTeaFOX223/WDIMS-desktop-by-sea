import type { SearchEngine, SortMode } from "../types";
import { getEngineSearchUrl } from "../utils/searchUtils";
import { SearchEngineCard } from "./SearchEngineCard";

interface SearchResultsProps {
  query: string;
  engines: SearchEngine[];
  sortMode?: SortMode;
  openedIds?: ReadonlySet<string>;
  onOpenEngine?: (engineId: string) => void;
  editMode?: boolean;
  showName?: boolean;
  showDescription?: boolean;
  showUrl?: boolean;
  onDelete?: (engineId: string) => void;
  onEdit?: (engineId: string) => void;
  onDragStart?: (engineId: string, index: number) => void;
  onDragEnd?: () => void;
  onDragOver?: (index: number) => void;
  onDrop?: (targetIndex: number) => void;
  onAddEngine?: (position: number) => void;
}

export function SearchResults({
  query,
  engines,
  sortMode = "default",
  openedIds,
  onOpenEngine,
  editMode = false,
  showName = true,
  showDescription = true,
  showUrl = true,
  onDelete,
  onEdit,
  onDragStart,
  onDragEnd,
  onDragOver,
  onDrop,
  onAddEngine,
}: SearchResultsProps) {
  return (
    <div className="search-results" role="region" aria-label="検索結果">
      <div className="search-results-grid">
        {engines.map((engine, index) => (
          <div className="search-result-wrapper" key={engine.id}>
            {/* 左側の追加ボタン（全カード） */}
            {editMode && onAddEngine && (
              <button
                className="add-engine-btn-overlay add-engine-btn-left"
                onClick={() => onAddEngine(index)}
                aria-label="この位置に検索エンジンを追加"
              >
                +
              </button>
            )}
            <SearchEngineCard
              engine={engine}
              searchUrl={getEngineSearchUrl(engine, query, sortMode)}
              isOpened={openedIds?.has(engine.id)}
              showNewestUnsupported={sortMode === "newest" && !engine.urlNewest}
              onOpen={onOpenEngine ? () => onOpenEngine(engine.id) : undefined}
              editMode={editMode}
              showName={showName}
              showDescription={showDescription}
              showUrl={showUrl}
              draggable={editMode}
              onDelete={onDelete ? () => onDelete(engine.id) : undefined}
              onEdit={onEdit ? () => onEdit(engine.id) : undefined}
              onDragStart={
                onDragStart
                  ? (e: DragEvent) => {
                      e.dataTransfer!.effectAllowed = "move";
                      onDragStart(engine.id, index);
                    }
                  : undefined
              }
              onDragEnd={onDragEnd}
              onDragOver={
                onDragOver
                  ? (e: DragEvent) => {
                      e.preventDefault();
                      onDragOver(index);
                    }
                  : undefined
              }
              onDrop={onDrop ? () => onDrop(index) : undefined}
            />
            {/* 右側の追加ボタン（最後のカードのみ） */}
            {editMode && onAddEngine && index === engines.length - 1 && (
              <button
                className="add-engine-btn-overlay add-engine-btn-right"
                onClick={() => onAddEngine(index + 1)}
                aria-label="最後に検索エンジンを追加"
              >
                +
              </button>
            )}
          </div>
        ))}
        {editMode && onAddEngine && engines.length === 0 && (
          <button
            className="add-engine-btn-empty"
            onClick={() => onAddEngine(0)}
            aria-label="検索エンジンを追加"
          >
            + 検索エンジンを追加
          </button>
        )}
      </div>
    </div>
  );
}

import { useState, useEffect, useRef } from "preact/hooks";

interface SearchBoxProps {
  onSearch: (query: string) => void;
  initialQuery?: string;
}

export function SearchBox({ onSearch, initialQuery = "" }: SearchBoxProps) {
  const [query, setQuery] = useState(initialQuery);

  // initialQueryが変更されたら入力欄も更新
  useEffect(() => {
    setQuery(initialQuery);
  }, [initialQuery]);

  const inputRef = useRef<HTMLInputElement>(null);

  // "/"キーで検索窓へ移動（文字の入力中やダイアログの表示中は無効）
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey || e.isComposing) {
        return;
      }
      const target = e.target;
      if (
        target instanceof HTMLElement &&
        (target.isContentEditable || target.closest("input, textarea, select"))
      ) {
        return;
      }
      if (document.querySelector(".modal-overlay, .settings-overlay")) return;

      e.preventDefault();
      inputRef.current?.focus();
      inputRef.current?.select();
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const handleSubmit = (e: Event) => {
    e.preventDefault();
    onSearch(query);
  };

  return (
    <form onSubmit={handleSubmit} className="search-box" role="search">
      <input
        ref={inputRef}
        type="text"
        value={query}
        onInput={(e) => setQuery((e.target as HTMLInputElement).value)}
        placeholder="検索キーワードを入力...、空の場合は空検索"
        className="search-input"
        aria-label="検索キーワード"
        aria-keyshortcuts="/"
        title="「/」キーで検索窓へ移動"
      />
      <button type="submit" className="search-button" aria-label="検索">
        検索
      </button>
    </form>
  );
}

// **使用方法：**

// HTMLファイルを以下のようなURLで開きます：

// file:///path/to/index.html?q=JavaScript
// file:///path/to/index.html?query=React
// file:///path/to/index.html?word=TypeScript

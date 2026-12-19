import { useEffect, useRef, useState } from "preact/hooks";
import type { NewsError, NewsItem } from "../types";
import { fetchNews } from "../services/api";

interface NewsPanelProps {
  query: string;
  /** 保存済み検索の前回確認日時。これより新しい記事にNEWを付ける */
  lastCheckedAt?: string;
}

interface NewsResult {
  items: NewsItem[];
  errors: NewsError[];
  /** 取得した時点の前回確認日時（取得後に確認済みにしてもNEW表示を保つ） */
  baseline?: string;
}

function isHttpUrl(value: string): boolean {
  try {
    const { protocol } = new URL(value);
    return protocol === "http:" || protocol === "https:";
  } catch {
    return false;
  }
}

function formatDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "日時不明"
    : date.toLocaleString("ja-JP", { dateStyle: "medium", timeStyle: "short" });
}

function isNewer(publishedAt: string, baseline?: string): boolean {
  if (!baseline) return false;
  return new Date(publishedAt).getTime() > new Date(baseline).getTime();
}

export function NewsPanel({ query, lastCheckedAt }: NewsPanelProps) {
  const [result, setResult] = useState<NewsResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [source, setSource] = useState("");
  const requestId = useRef(0);

  const trimmedQuery = query.trim();

  // 検索語が変わったら結果を消し、取得中の古い応答も無効にする
  useEffect(() => {
    requestId.current += 1;
    setResult(null);
    setLoading(false);
    setFailed(false);
    setSource("");
  }, [trimmedQuery]);

  const handleFetch = async () => {
    const id = ++requestId.current;
    setLoading(true);
    setFailed(false);
    try {
      const data = await fetchNews(trimmedQuery);
      if (id !== requestId.current) return;
      setResult({
        items: data.items.filter((item) => isHttpUrl(item.url)),
        errors: data.errors,
        baseline: lastCheckedAt,
      });
      setSource("");
    } catch (error) {
      if (id !== requestId.current) return;
      console.error("Failed to fetch news:", error);
      setFailed(true);
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  };

  const sources = result
    ? [...new Set(result.items.map((item) => item.source))]
    : [];
  const visibleItems = result
    ? result.items.filter((item) => !source || item.source === source)
    : [];

  return (
    <section className="news-panel" aria-label="新着記事">
      <div className="news-panel-header">
        <h2 className="news-panel-title">新着記事</h2>
        <button
          type="button"
          className="toolbar-btn toolbar-btn-primary"
          onClick={handleFetch}
          disabled={!trimmedQuery || loading}
        >
          {loading ? "取得中..." : result ? "再取得" : "新着を取得"}
        </button>
      </div>
      <p className="news-panel-note">
        {trimmedQuery
          ? `ボタンを押すと、検索語「${trimmedQuery}」がZenn、Qiita、はてなブックマーク、dev.to、Hacker News、GitHubへ送信されます。`
          : "検索語を入力して検索すると、新着記事を取得できます。"}
      </p>

      <div aria-live="polite">
        {failed && (
          <p className="news-error">
            新着記事を取得できませんでした。アプリのサーバーが起動しているか確認してください。
          </p>
        )}
        {result && result.errors.length > 0 && (
          <p className="news-error">
            一部のサイトから取得できませんでした：
            {result.errors.map((e) => `${e.source}（${e.message}）`).join("、")}
          </p>
        )}
        {result && result.items.length === 0 && (
          <p className="news-empty">該当する記事はありませんでした。</p>
        )}
      </div>

      {sources.length > 1 && (
        <div className="news-sources" role="group" aria-label="サイトで絞り込み">
          {["", ...sources].map((name) => (
            <button
              key={name}
              type="button"
              className={`toolbar-btn ${source === name ? "active" : ""}`}
              aria-pressed={source === name}
              onClick={() => setSource(name)}
            >
              {name || "すべて"}
            </button>
          ))}
        </div>
      )}

      {visibleItems.length > 0 && (
        <ul className="news-list">
          {visibleItems.map((item) => (
            <li key={`${item.source}:${item.url}`} className="news-item">
              <a href={item.url} target="_blank" rel="noopener noreferrer">
                {item.title}
              </a>
              <span className="news-meta">
                {isNewer(item.publishedAt, result?.baseline) && (
                  <span className="news-new-badge">NEW</span>
                )}
                {item.source}・{formatDate(item.publishedAt)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

import type { Config, SearchEngine, SortMode, TabConfig } from '../types';

/**
 * 検索クエリをURLエンコードして検索URLを生成
 */
export function generateSearchUrl(template: string, query: string): string {
  const encodedQuery = encodeURIComponent(query);
  return template.split('{query}').join(encodedQuery);
}

/**
 * 並び順に応じた検索URLを生成。新着順に対応していないサイトは標準のURLを使用
 */
export function getEngineSearchUrl(
  engine: SearchEngine,
  query: string,
  sortMode: SortMode
): string {
  const template =
    sortMode === 'newest' && engine.urlNewest ? engine.urlNewest : engine.url;
  return generateSearchUrl(template, query);
}

/**
 * 全タブのサイトを名前で絞り込み。同じidのサイトは1件にまとめる
 */
export function filterEngines(config: Config, keyword: string): SearchEngine[] {
  const normalized = keyword.trim().toLowerCase();
  const matched = new Map<string, SearchEngine>();
  for (const engine of config.tabs.flatMap(tab => tab.engines)) {
    if (
      engine.name.toLowerCase().includes(normalized) &&
      !matched.has(engine.id)
    ) {
      matched.set(engine.id, engine);
    }
  }
  return [...matched.values()];
}

/**
 * タブIDから該当するタブ設定を取得
 */
export function getTabById(config: Config, tabId: string): TabConfig | undefined {
  return config.tabs.find(tab => tab.id === tabId);
}

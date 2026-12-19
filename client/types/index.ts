export interface SearchEngine {
  id: string;
  name: string;
  url: string;
  /** 新着順で開くときのURL。未設定なら新着順には非対応 */
  urlNewest?: string;
  icon?: string;
  description?: string;
}

export interface TabConfig {
  id: string;
  name: string;
  engines: SearchEngine[];
}

export interface Config {
  tabs: TabConfig[];
}

export interface AppSettings {
  theme: "light" | "dark" | "system";
  cardScale: number;
  fontSize: number;
  cardsPerRowMode: "fixed" | "auto";
  minCardsPerRow: number;
  showName: boolean;
  showDescription: boolean;
  showUrl: boolean;
}

export interface DragItem {
  engineId: string;
  sourceTabId: string;
  index: number;
}

export interface Browser {
  name: string;
  path: string;
  enabled: boolean;
  args: string[];
}

export interface BrowsersConfig {
  browsers: Browser[];
  defaultPort: number;
}

export interface Profile {
  displaySettings: AppSettings;
  searchEngines: Config;
  warnings?: {
    multipleUiFiles?: boolean;
    multipleEngineFiles?: boolean;
  };
}

export type SortMode = "default" | "newest";

export interface SavedSearch {
  id: string;
  query: string;
  createdAt: string;
  lastCheckedAt?: string;
}

export interface NewsItem {
  source: string;
  title: string;
  url: string;
  publishedAt: string;
}

export interface NewsError {
  source: string;
  message: string;
}

export interface NewsResponse {
  items: NewsItem[];
  errors: NewsError[];
}

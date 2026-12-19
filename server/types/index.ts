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

export interface DisplaySettings {
  theme: "light" | "dark" | "system";
  cardScale: number;
  fontSize: number;
  cardsPerRowMode: "fixed" | "auto";
  minCardsPerRow: number;
  showName: boolean;
  showDescription: boolean;
  showUrl: boolean;
}

export interface SearchEngine {
  id: string;
  name: string;
  url: string;
  urlNewest?: string;
  icon?: string;
  description?: string;
}

export interface TabConfig {
  id: string;
  name: string;
  engines: SearchEngine[];
}

export interface SearchEnginesConfig {
  tabs: TabConfig[];
}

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

export interface NewsResponse {
  items: NewsItem[];
  errors: { source: string; message: string }[];
}

export interface Profile {
  displaySettings: DisplaySettings;
  searchEngines: SearchEnginesConfig;
  warnings?: {
    multipleUiFiles?: boolean;
    multipleEngineFiles?: boolean;
  };
}

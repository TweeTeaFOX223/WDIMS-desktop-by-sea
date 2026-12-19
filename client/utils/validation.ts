import type {
  AppSettings,
  Config,
  SavedSearch,
  SearchEngine,
  TabConfig,
} from "../types";

type UnknownRecord = Record<string, unknown>;

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * 検索URLのテンプレートとして許可できるか判定
 * リンクとして開くとスクリプトが実行されるスキームを拒否する
 */
export function isSafeUrlTemplate(url: string): boolean {
  // ブラウザはスキーム内の制御文字と空白を無視するため、取り除いて判定する
  // eslint-disable-next-line no-control-regex
  const compact = url.replace(/[\u0000-\u0020]/g, "").toLowerCase();
  return compact !== "" && !/^(javascript|data|vbscript):/.test(compact);
}

function requireString(value: unknown, label: string): string {
  if (typeof value !== "string") {
    throw new Error(`${label}が文字列ではありません`);
  }
  return value;
}

function optionalString(value: unknown, label: string): string | undefined {
  if (value === undefined || value === null) return undefined;
  return requireString(value, label);
}

function parseEngine(value: unknown, label: string): SearchEngine {
  if (!isRecord(value)) throw new Error(`${label}の形式が正しくありません`);

  const engine: SearchEngine = {
    id: requireString(value.id, `${label}のid`),
    name: requireString(value.name, `${label}のname`),
    url: requireString(value.url, `${label}のurl`),
  };
  const urlNewest = optionalString(value.urlNewest, `${label}のurlNewest`);
  const icon = optionalString(value.icon, `${label}のicon`);
  const description = optionalString(
    value.description,
    `${label}のdescription`
  );

  if (!isSafeUrlTemplate(engine.url)) {
    throw new Error(`${label}のurlに使用できない形式が含まれています`);
  }
  if (urlNewest) {
    if (!isSafeUrlTemplate(urlNewest)) {
      throw new Error(`${label}のurlNewestに使用できない形式が含まれています`);
    }
    engine.urlNewest = urlNewest;
  }
  if (icon) engine.icon = icon;
  if (description) engine.description = description;
  return engine;
}

function getHostname(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return "";
  }
}

/**
 * サイトのidを設定全体で一意にする。同じ入力には常に同じ結果を返し、引数は変更しない
 * idは確認済みの記録、編集、削除、初期設定の差分取り込みで使用する
 */
export function normalizeEngineIds(config: Config): Config {
  const allIds = new Set(
    config.tabs.flatMap((tab) => tab.engines.map((engine) => engine.id))
  );
  const assignedIds = new Set<string>();

  const resolveId = (engine: SearchEngine): string => {
    // 以前の初期設定では、英語版Wikipediaのidが日本語版と重複していた
    if (
      engine.id === "wikipediaJa" &&
      !allIds.has("wikipediaEn") &&
      getHostname(engine.url) === "en.wikipedia.org"
    ) {
      allIds.add("wikipediaEn");
      return "wikipediaEn";
    }
    if (!assignedIds.has(engine.id)) return engine.id;

    let suffix = 2;
    while (allIds.has(`${engine.id}-${suffix}`)) suffix += 1;
    const id = `${engine.id}-${suffix}`;
    allIds.add(id);
    return id;
  };

  return {
    ...config,
    tabs: config.tabs.map((tab) => ({
      ...tab,
      engines: tab.engines.map((engine) => {
        const id = resolveId(engine);
        assignedIds.add(id);
        return id === engine.id ? engine : { ...engine, id };
      }),
    })),
  };
}

/**
 * 検索エンジンとタブの設定を検証し、重複したidを解消する。形式が正しくない場合は例外を投げる
 */
export function parseConfig(
  value: unknown,
  options: { allowEmptyTabs?: boolean } = {}
): Config {
  if (!isRecord(value) || !Array.isArray(value.tabs)) {
    throw new Error("検索エンジンの設定ファイルではありません（tabsがありません）");
  }
  if (value.tabs.length === 0 && !options.allowEmptyTabs) {
    throw new Error("タブが1個もありません");
  }

  const tabs = value.tabs.map((tab: unknown, tabIndex): TabConfig => {
    const label = `${tabIndex + 1}番目のタブ`;
    if (!isRecord(tab) || !Array.isArray(tab.engines)) {
      throw new Error(`${label}の形式が正しくありません`);
    }
    return {
      id: requireString(tab.id, `${label}のid`),
      name: requireString(tab.name, `${label}のname`),
      engines: tab.engines.map((engine: unknown, engineIndex) =>
        parseEngine(engine, `${label}の${engineIndex + 1}番目のサイト`)
      ),
    };
  });

  return normalizeEngineIds({ tabs });
}

/**
 * 表示設定を検証し、足りない項目や不正な値を初期値で補う
 * 表示設定と判断できないデータの場合は例外を投げる
 */
export function parseSettings(
  value: unknown,
  defaults: AppSettings
): AppSettings {
  if (!isRecord(value) || !Object.keys(defaults).some((key) => key in value)) {
    throw new Error("表示設定のファイルではありません");
  }

  const numberInRange = (
    candidate: unknown,
    fallback: number,
    min: number,
    max: number
  ) =>
    typeof candidate === "number" && candidate >= min && candidate <= max
      ? candidate
      : fallback;
  const boolean = (candidate: unknown, fallback: boolean) =>
    typeof candidate === "boolean" ? candidate : fallback;

  return {
    theme:
      value.theme === "light" ||
      value.theme === "dark" ||
      value.theme === "system"
        ? value.theme
        : defaults.theme,
    cardScale: numberInRange(value.cardScale, defaults.cardScale, 0.1, 5),
    fontSize: numberInRange(value.fontSize, defaults.fontSize, 0.1, 5),
    cardsPerRowMode:
      value.cardsPerRowMode === "fixed" || value.cardsPerRowMode === "auto"
        ? value.cardsPerRowMode
        : defaults.cardsPerRowMode,
    minCardsPerRow: numberInRange(
      value.minCardsPerRow,
      defaults.minCardsPerRow,
      1,
      50
    ),
    showName: boolean(value.showName, defaults.showName),
    showDescription: boolean(value.showDescription, defaults.showDescription),
    showUrl: boolean(value.showUrl, defaults.showUrl),
  };
}

/**
 * 保存済みの検索ワードを検証し、不正な要素を除く
 */
export function parseSavedSearches(value: unknown): SavedSearch[] {
  if (!Array.isArray(value)) return [];

  return value.flatMap((item: unknown) => {
    if (
      !isRecord(item) ||
      typeof item.id !== "string" ||
      typeof item.query !== "string" ||
      typeof item.createdAt !== "string"
    ) {
      return [];
    }
    const search: SavedSearch = {
      id: item.id,
      query: item.query,
      createdAt: item.createdAt,
    };
    if (typeof item.lastCheckedAt === "string") {
      search.lastCheckedAt = item.lastCheckedAt;
    }
    return [search];
  });
}

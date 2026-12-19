import type { Config, SearchEngine } from "../types";
import { normalizeEngineIds } from "./validation";

export interface MergeDefaultsResult {
  config: Config;
  addedTabs: number;
  addedEngines: number;
  addedNewestUrls: number;
}

/**
 * 初期設定にあり、現在の設定に無いサイト・タブ・新着順URLを補う
 * 利用者が編集した内容は上書きしない。引数のデータは変更しない
 */
export function mergeDefaults(
  currentConfig: Config,
  defaults: Config
): MergeDefaultsResult {
  // idの重複が残っていると不足分を判定できないため、先に正規化する
  const current = normalizeEngineIds(currentConfig);
  const existingIds = new Set(
    current.tabs.flatMap((tab) => tab.engines.map((engine) => engine.id))
  );
  const defaultEngines = new Map<string, SearchEngine>(
    defaults.tabs.flatMap((tab) =>
      tab.engines.map((engine) => [engine.id, engine] as const)
    )
  );

  let addedTabs = 0;
  let addedEngines = 0;
  let addedNewestUrls = 0;

  const tabs = current.tabs.map((tab) => ({
    ...tab,
    engines: tab.engines.map((engine) => {
      const base = defaultEngines.get(engine.id);
      if (base?.urlNewest && !engine.urlNewest && base.url === engine.url) {
        addedNewestUrls += 1;
        return { ...engine, urlNewest: base.urlNewest };
      }
      return engine;
    }),
  }));

  for (const defaultTab of defaults.tabs) {
    const missing = defaultTab.engines
      .filter((engine) => !existingIds.has(engine.id))
      .map((engine) => ({ ...engine }));
    if (missing.length === 0) continue;

    missing.forEach((engine) => existingIds.add(engine.id));
    addedEngines += missing.length;

    const target = tabs.find((tab) => tab.id === defaultTab.id);
    if (target) {
      target.engines.push(...missing);
    } else {
      tabs.push({ ...defaultTab, engines: missing });
      addedTabs += 1;
    }
  }

  return { config: { tabs }, addedTabs, addedEngines, addedNewestUrls };
}

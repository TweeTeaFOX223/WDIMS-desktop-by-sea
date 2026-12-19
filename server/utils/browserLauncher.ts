import { promises as fs } from "fs";
import path from "path";
import type { Browser, BrowsersConfig } from "../types/index.js";
import { writeFileAtomic } from "./atomicFile.js";
import {
  openUrlInDefaultBrowser,
  parseBrowserArgs,
  spawnDetached,
} from "./processLauncher.js";

// SEA環境では、実行ファイルのディレクトリを基準にする
const BASE_DIR = process.cwd();

const BROWSERS_CONFIG_FILE = path.join(BASE_DIR, "config/browsers.json");

// 実際に待ち受けているポート。設定のdefaultPortは次回起動時まで反映されないため別に持つ。
let listeningPort = 3000;

export function setListeningPort(port: number): void {
  listeningPort = port;
}

// ブラウザ設定の読み込み
export async function loadBrowsersConfig(): Promise<BrowsersConfig> {
  try {
    const content = await fs.readFile(BROWSERS_CONFIG_FILE, "utf8");
    return JSON.parse(content);
  } catch (error) {
    console.error("Failed to load browsers config:", error);
    return {
      browsers: [],
      defaultPort: 3000,
    };
  }
}

// ブラウザ設定の保存
export async function saveBrowsersConfig(
  config: BrowsersConfig
): Promise<void> {
  try {
    await writeFileAtomic(BROWSERS_CONFIG_FILE, JSON.stringify(config, null, 2));
  } catch (error) {
    console.error("Failed to save browsers config:", error);
    throw error;
  }
}

// ブラウザを起動
async function launchBrowser(
  browserConfig: Browser,
  port: number
): Promise<boolean> {
  const url = `http://localhost:${port}`;

  // OSのデフォルトブラウザの場合
  if (browserConfig.name === "OSのデフォルトブラウザ") {
    try {
      await openUrlInDefaultBrowser(url);
      console.log("✓ Launched default browser");
      return true;
    } catch (error) {
      console.error("Failed to launch default browser:", error);
      return false;
    }
  }

  // パスの妥当性チェック
  try {
    // ファイルが存在するかチェック
    await fs.access(browserConfig.path);

    // .exeファイルかチェック（Windowsの場合）
    const isWindows = process.platform === "win32";
    if (isWindows && !browserConfig.path.toLowerCase().endsWith(".exe")) {
      console.error(
        `Failed to launch ${browserConfig.name}: Path is not an executable file (.exe)`
      );
      return false;
    }
  } catch (error) {
    console.log(error);
    console.error(
      `Failed to launch ${browserConfig.name}: File does not exist at path "${browserConfig.path}"`
    );
    return false;
  }

  // ブラウザを起動
  try {
    await spawnDetached(browserConfig.path, [
      ...parseBrowserArgs(browserConfig.args),
      url,
    ]);
    console.log(`✓ Launched ${browserConfig.name}`);
    return true;
  } catch (error) {
    console.error(`Failed to launch ${browserConfig.name}:`, error);
    return false;
  }
}

// 有効なブラウザを全て起動
export async function launchBrowsers(): Promise<void> {
  const config = await loadBrowsersConfig();

  const enabledBrowsers = config.browsers.filter((b) => b.enabled);

  if (enabledBrowsers.length === 0) {
    console.log("No browsers configured to auto-launch");
    return;
  }

  console.log(`\nLaunching browsers at http://localhost:${listeningPort}...\n`);

  const results = await Promise.all(
    enabledBrowsers.map((browser) => launchBrowser(browser, listeningPort))
  );

  const successCount = results.filter((r) => r).length;
  console.log(
    `\nLaunched ${successCount}/${enabledBrowsers.length} browsers successfully`
  );
}

// 複数のURLをOSのデフォルトブラウザで順番に開き、開けた件数を返す
export async function openUrls(urls: string[]): Promise<number> {
  let opened = 0;
  for (const url of urls) {
    try {
      await openUrlInDefaultBrowser(url);
      opened++;
    } catch (error) {
      console.error("Failed to open URL:", error);
    }
    // 同時に起動すると、タブの並び順が入れ替わりやすい
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  return opened;
}

// 特定のブラウザを起動（名前で指定）
export async function launchSpecificBrowser(
  browserName: string
): Promise<boolean> {
  const config = await loadBrowsersConfig();

  const browser = config.browsers.find((b) => b.name === browserName);

  if (!browser) {
    throw new Error(`Browser "${browserName}" not found in configuration`);
  }

  console.log(
    `\nLaunching ${browserName} at http://localhost:${listeningPort}...\n`
  );

  const success = await launchBrowser(browser, listeningPort);

  if (success) {
    console.log(`\n✓ Successfully launched ${browserName}`);
  } else {
    throw new Error(`Failed to launch ${browserName}`);
  }

  return success;
}

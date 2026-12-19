import { promises as fs } from "fs";
import path from "path";
import { savedSearchesSchema } from "../schemas.js";
import type { SavedSearch } from "../types/index.js";
import { writeFileAtomic } from "./atomicFile.js";

const SAVED_SEARCHES_FILE = path.join(
  process.cwd(),
  "config/saved-searches.json"
);

export async function loadSavedSearches(): Promise<SavedSearch[]> {
  let content: string;
  try {
    content = await fs.readFile(SAVED_SEARCHES_FILE, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw error;
  }
  // 壊れたファイルを空として扱うと次の保存で上書きされるため、エラーにする
  return savedSearchesSchema.parse(JSON.parse(content)).searches;
}

export async function saveSavedSearches(
  searches: SavedSearch[]
): Promise<void> {
  await writeFileAtomic(
    SAVED_SEARCHES_FILE,
    JSON.stringify({ searches }, null, 2)
  );
}

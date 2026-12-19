import { z } from "zod";

// 検索エンジンスキーマ
export const searchEngineSchema = z.object({
  id: z.string(),
  name: z.string(),
  url: z.string(),
  urlNewest: z.string().optional(),
  icon: z.string().optional(),
  description: z.string().optional(),
});

// タブ設定スキーマ
export const tabConfigSchema = z.object({
  id: z.string(),
  name: z.string(),
  engines: z.array(searchEngineSchema),
});

// 検索エンジン設定スキーマ
export const configSchema = z.object({
  tabs: z.array(tabConfigSchema),
});

// アプリ設定スキーマ
export const appSettingsSchema = z.object({
  theme: z.enum(["light", "dark", "system"]),
  cardScale: z.number(),
  fontSize: z.number(),
  cardsPerRowMode: z.enum(["fixed", "auto"]),
  minCardsPerRow: z.number(),
  showName: z.boolean(),
  showDescription: z.boolean(),
  showUrl: z.boolean(),
});

// ブラウザスキーマ
export const browserSchema = z.object({
  name: z.string(),
  path: z.string(),
  enabled: z.boolean(),
  args: z.array(z.string()),
});

// ブラウザ設定スキーマ
export const browsersConfigSchema = z.object({
  browsers: z.array(browserSchema),
  defaultPort: z.number().int().min(1).max(65535),
});

// 保存した検索ワードのスキーマ
export const savedSearchSchema = z.object({
  id: z.string().min(1).max(200),
  query: z.string().min(1).max(500),
  createdAt: z.string().max(100),
  lastCheckedAt: z.string().max(100).optional(),
});

export const savedSearchesSchema = z.object({
  searches: z.array(savedSearchSchema).max(500),
});

// 既定ブラウザで開くURLのスキーマ
const webUrlSchema = z
  .string()
  .max(8192)
  .refine((value) => {
    try {
      return ["http:", "https:"].includes(new URL(value).protocol);
    } catch {
      return false;
    }
  }, "URL must use http or https");

export const openUrlsSchema = z.object({
  urls: z.array(webUrlSchema).min(1).max(40),
});

// 新着記事の検索条件スキーマ
export const newsQuerySchema = z.object({
  query: z.string().trim().min(1).max(200),
});

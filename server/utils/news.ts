import type { NewsItem, NewsResponse } from "../types/index.js";

const REQUEST_TIMEOUT_MS = 8_000;
// Qiita APIは本文も返すため、10件でも数MBになることがある
const MAX_RESPONSE_BYTES = 10 * 1024 * 1024;
const CACHE_TTL_MS = 5 * 60 * 1000;
const PARTIAL_CACHE_TTL_MS = 30 * 1000;
const MAX_CACHE_ENTRIES = 50;
const MAX_ITEMS_PER_SOURCE = 20;
const GITHUB_PERIOD_DAYS = 90;

interface RawItem {
  title: unknown;
  url: unknown;
  publishedAt: unknown;
}

interface NewsSource {
  name: string;
  fetchItems: (query: string) => Promise<RawItem[]>;
}

type Json = Record<string, unknown>;

// 取得先はこのファイルに書かれた固定ホストだけなので、リダイレクトには従わない
async function fetchText(url: string): Promise<string> {
  const response = await fetch(url, {
    redirect: "error",
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    headers: { "User-Agent": "WDIMS-desktop" },
  });
  if (!response.ok) {
    await response.body?.cancel();
    throw new Error(`HTTP ${response.status}`);
  }
  if (!response.body) return "";

  const chunks: Uint8Array[] = [];
  let size = 0;
  const reader = response.body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_RESPONSE_BYTES) {
      await reader.cancel();
      throw new Error("Response is too large");
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks).toString("utf8");
}

async function fetchJson(url: string): Promise<unknown> {
  return JSON.parse(await fetchText(url));
}

function asRecords(value: unknown): Json[] {
  if (!Array.isArray(value)) throw new Error("Unexpected response format");
  return value.filter(
    (item): item is Json => typeof item === "object" && item !== null
  );
}

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
};

export function decodeXmlText(text: string): string {
  const cdata = /^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/.exec(text);
  if (cdata) return cdata[1].trim();
  return text
    .replace(
      /&(?:#x([0-9a-f]+)|#(\d+)|(amp|lt|gt|quot|apos));/gi,
      (match, hex?: string, decimal?: string, name?: string) => {
        if (name) return NAMED_ENTITIES[name.toLowerCase()];
        const code = hex ? parseInt(hex, 16) : parseInt(decimal!, 10);
        return code > 0 && code <= 0x10ffff
          ? String.fromCodePoint(code)
          : match;
      }
    )
    .trim();
}

function xmlElement(xml: string, tag: string): string | undefined {
  const match = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`).exec(
    xml
  );
  return match ? decodeXmlText(match[1]) : undefined;
}

export function parseHatenaRss(xml: string): RawItem[] {
  const items = xml.match(/<item[\s>][\s\S]*?<\/item>/g) ?? [];
  return items.map((item) => ({
    title: xmlElement(item, "title"),
    url: xmlElement(item, "link"),
    publishedAt: xmlElement(item, "dc:date"),
  }));
}

// 同じ記事を複数の取得元が返した場合は、先に書いた取得元を優先する
const SOURCES: NewsSource[] = [
  {
    name: "Qiita",
    fetchItems: async (query) => {
      const params = new URLSearchParams({ query, per_page: "10" });
      const data = await fetchJson(`https://qiita.com/api/v2/items?${params}`);
      return asRecords(data).map((item) => ({
        title: item.title,
        url: item.url,
        publishedAt: item.created_at,
      }));
    },
  },
  {
    // 公開仕様のないAPIなので、予告なく使えなくなる可能性がある
    name: "Zenn",
    fetchItems: async (query) => {
      const params = new URLSearchParams({
        q: query,
        source: "articles",
        order: "latest",
        page: "1",
      });
      const data = (await fetchJson(
        `https://zenn.dev/api/search?${params}`
      )) as Json | null;
      return asRecords(data?.articles).map((item) => ({
        title: item.title,
        url: `https://zenn.dev${String(item.path)}`,
        publishedAt: item.published_at,
      }));
    },
  },
  {
    // dev.toの公開APIには全文検索が無いため、検索語を1つのタグに変換して探す。
    // 日本語だけの検索語はタグにできないので0件になる。
    name: "dev.to",
    fetchItems: async (query) => {
      const tag = query.toLowerCase().replace(/[^a-z0-9]/g, "");
      if (!tag) return [];
      const params = new URLSearchParams({ tag, per_page: "20" });
      const data = await fetchJson(
        `https://dev.to/api/articles/latest?${params}`
      );
      return asRecords(data).map((item) => ({
        title: item.title,
        url: item.url,
        publishedAt: item.published_at,
      }));
    },
  },
  {
    name: "Hacker News",
    fetchItems: async (query) => {
      const params = new URLSearchParams({
        query,
        tags: "story",
        // 既定では「Preact」で「React」や「Practice」も一致する
        typoTolerance: "false",
        hitsPerPage: "20",
      });
      const data = (await fetchJson(
        `https://hn.algolia.com/api/v1/search_by_date?${params}`
      )) as Json | null;
      return asRecords(data?.hits).map((item) => ({
        title: item.title,
        // 本文だけの投稿には外部URLが無い
        url:
          item.url ||
          `https://news.ycombinator.com/item?id=${String(item.objectID)}`,
        publishedAt: item.created_at,
      }));
    },
  },
  {
    // 更新日時順だと既存リポジトリが毎回上位に来るため、最近作成されたものに絞る
    name: "GitHub",
    fetchItems: async (query) => {
      const since = new Date(Date.now() - GITHUB_PERIOD_DAYS * 86_400_000)
        .toISOString()
        .slice(0, 10);
      const params = new URLSearchParams({
        q: `${query} created:>=${since}`,
        sort: "updated",
        order: "desc",
        per_page: "20",
      });
      const data = (await fetchJson(
        `https://api.github.com/search/repositories?${params}`
      )) as Json | null;
      return asRecords(data?.items).map((item) => ({
        title: item.description
          ? `${String(item.full_name)}: ${String(item.description)}`
          : item.full_name,
        url: item.html_url,
        publishedAt: item.created_at,
      }));
    },
  },
  {
    name: "はてなブックマーク",
    fetchItems: async (query) => {
      const params = new URLSearchParams({
        mode: "rss",
        sort: "recent",
        target: "text",
      });
      return parseHatenaRss(
        await fetchText(
          `https://b.hatena.ne.jp/q/${encodeURIComponent(query)}?${params}`
        )
      );
    },
  },
];

export function normalizeItem(source: string, raw: RawItem): NewsItem | null {
  if (
    typeof raw.title !== "string" ||
    typeof raw.url !== "string" ||
    typeof raw.publishedAt !== "string" ||
    !raw.title.trim()
  ) {
    return null;
  }
  const published = new Date(raw.publishedAt);
  if (Number.isNaN(published.getTime())) return null;

  let url: URL;
  try {
    url = new URL(raw.url);
  } catch {
    return null;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return null;

  return {
    source,
    title: raw.title.trim().slice(0, 300),
    url: url.href,
    publishedAt: published.toISOString(),
  };
}

function describeError(error: unknown): string {
  if (error instanceof Error) {
    if (error.name === "TimeoutError") return "Request timed out";
    return error.message;
  }
  return "Unknown error";
}

async function collectNews(query: string): Promise<NewsResponse> {
  const results = await Promise.allSettled(
    SOURCES.map((source) => source.fetchItems(query))
  );
  const items = new Map<string, NewsItem>();
  const errors: NewsResponse["errors"] = [];

  results.forEach((result, index) => {
    const source = SOURCES[index].name;
    if (result.status === "rejected") {
      errors.push({ source, message: describeError(result.reason) });
      return;
    }
    for (const raw of result.value.slice(0, MAX_ITEMS_PER_SOURCE)) {
      const item = normalizeItem(source, raw);
      if (item && !items.has(item.url)) items.set(item.url, item);
    }
  });

  return {
    items: [...items.values()].sort((a, b) =>
      b.publishedAt.localeCompare(a.publishedAt)
    ),
    errors,
  };
}

const cache = new Map<
  string,
  { expiresAt: number; result: Promise<NewsResponse> }
>();

export function fetchNews(query: string): Promise<NewsResponse> {
  const now = Date.now();
  for (const [key, entry] of cache) {
    if (entry.expiresAt <= now) cache.delete(key);
  }
  const cached = cache.get(query);
  if (cached) return cached.result;

  if (cache.size >= MAX_CACHE_ENTRIES) {
    cache.delete(cache.keys().next().value!);
  }
  const entry = {
    expiresAt: now + CACHE_TTL_MS,
    result: collectNews(query),
  };
  cache.set(query, entry);
  entry.result.then(
    ({ errors }) => {
      // 一部の取得元が失敗した結果は、早めに取り直せるようにする
      if (errors.length > 0) {
        entry.expiresAt = Date.now() + PARTIAL_CACHE_TTL_MS;
      }
    },
    () => cache.delete(query)
  );
  return entry.result;
}

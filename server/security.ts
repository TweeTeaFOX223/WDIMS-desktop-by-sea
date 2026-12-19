import type { IncomingHttpHeaders } from "http";

// リクエストの送信元を検証する純粋関数群。
// ローカルサーバーは、ユーザーが開いている任意のWebサイトからも到達できるため、
// Host（DNSリバインディング対策）とOrigin / Sec-Fetch-Site（CSRF対策）を完全一致で確認する。

export interface AccessPolicy {
  allowedHosts: ReadonlySet<string>;
  allowedOrigins: ReadonlySet<string>;
}

export interface RequestHeaders {
  host?: string;
  origin?: string;
  secFetchSite?: string;
}

const LOOPBACK_HOSTS = ["localhost", "127.0.0.1", "[::1]"];

// `npm run dev`のVite開発サーバー。プロキシはHostを書き換えるがOriginは変えない。
const DEV_ORIGINS = ["http://localhost:5173", "http://127.0.0.1:5173"];

export function createAccessPolicy(
  port: number,
  options: { allowDevOrigins?: boolean } = {}
): AccessPolicy {
  // 80番ではブラウザがポート番号を省略する
  const hosts = LOOPBACK_HOSTS.flatMap((host) =>
    port === 80 ? [host, `${host}:80`] : [`${host}:${port}`]
  );
  const origins = hosts.map((host) => `http://${host}`);
  return {
    allowedHosts: new Set(hosts),
    allowedOrigins: new Set(
      options.allowDevOrigins ? [...origins, ...DEV_ORIGINS] : origins
    ),
  };
}

export function isAllowedHost(
  host: string | undefined,
  policy: AccessPolicy
): boolean {
  return host !== undefined && policy.allowedHosts.has(host.toLowerCase());
}

// Originが無いリクエスト（同一オリジンのGETやページ遷移）は許可する
export function isAllowedOrigin(
  origin: string | undefined,
  policy: AccessPolicy
): boolean {
  return origin === undefined || policy.allowedOrigins.has(origin);
}

// 別サイトや別ポートのページから送られたリクエストを拒否する。
// 未送信（ブラウザ以外や古いブラウザ）の場合はHostとOriginの検証に委ねる。
export function isAllowedFetchSite(secFetchSite: string | undefined): boolean {
  return (
    secFetchSite === undefined ||
    secFetchSite === "same-origin" ||
    secFetchSite === "none"
  );
}

// ページ本体と静的ファイル用。外部サイトのリンクから開く操作は許可する。
export function isPageRequestAllowed(
  headers: RequestHeaders,
  policy: AccessPolicy
): boolean {
  return (
    isAllowedHost(headers.host, policy) &&
    isAllowedOrigin(headers.origin, policy)
  );
}

// APIとSocket.IO用
export function isApiRequestAllowed(
  headers: RequestHeaders,
  policy: AccessPolicy
): boolean {
  return (
    isPageRequestAllowed(headers, policy) &&
    isAllowedFetchSite(headers.secFetchSite)
  );
}

export function fromNodeHeaders(headers: IncomingHttpHeaders): RequestHeaders {
  const site = headers["sec-fetch-site"];
  return {
    host: headers.host,
    origin: headers.origin,
    secFetchSite: Array.isArray(site) ? site[0] : site,
  };
}

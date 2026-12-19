export interface OpenTarget {
  id: string;
  url: string;
}

export interface OpenAllResult {
  /** 実際に開けたサイトのid。確認済みとして記録する */
  openedIds: string[];
  /** 利用者への案内文 */
  message?: string;
}

/**
 * 新しいタブで開く。ブロックされた場合はfalseを返す
 */
export function openInNewTab(url: string): boolean {
  // "noopener"を指定すると成功時もnullが返るため、開いた後にopenerを切り離す
  const opened = window.open(url, "_blank");
  if (!opened) return false;
  opened.opener = null;
  return true;
}

/**
 * ブラウザの機能で複数サイトを一括で開く
 */
export function openAllInBrowser(targets: OpenTarget[]): OpenAllResult {
  const openedIds = targets
    .filter((target) => openInNewTab(target.url))
    .map((target) => target.id);
  const blocked = targets.length - openedIds.length;

  return {
    openedIds,
    message:
      blocked > 0
        ? `${blocked}件がブラウザにブロックされました。アドレスバーの表示からこのページのポップアップを許可するか、「次の未確認サイトを開く」を使用してください。`
        : `${openedIds.length}件を開きました。`,
  };
}

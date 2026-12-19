/** 正文链接展示文本的长度上限；超出时依次丢弃 #hash、?query，路径本身不截断 */
export const MAX_DISPLAY_URL_LENGTH = 50

const WWW_PREFIX_RE = /^www\./

/**
 * 推文正文链接的展示文本：优先展开 `expanded_url`（去掉协议与 `www.`）。
 *
 * X 的 `display_url` 会把路径截成 `ameblo.jp/may-holic/entr…`；改为显示完整
 * `host + path + ?query + #hash`，仅在超出长度上限时依次丢弃 `#hash`、`?query`。
 * 非法 / 非 http(s) URL 回退到调用方给的 `fallback`（通常是 `display_url`）。
 */
export function getDisplayUrl(expandedUrl: string | undefined, fallback: string): string {
  if (!expandedUrl)
    return fallback

  let url: URL
  try {
    url = new URL(expandedUrl)
  }
  catch {
    return fallback
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:')
    return fallback

  const host = url.host.replace(WWW_PREFIX_RE, '')
  let path = url.pathname
  if (path === '/')
    path = ''
  const base = `${host}${path}`

  const full = `${base}${url.search}${url.hash}`
  if (full.length <= MAX_DISPLAY_URL_LENGTH)
    return full

  const withoutHash = `${base}${url.search}`
  if (withoutHash.length <= MAX_DISPLAY_URL_LENGTH)
    return withoutHash

  return base
}

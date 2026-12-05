import type { IGPost } from '~/types'

/**
 * 快拍 tray（`stories~{username}`）的「当前 + 历史」合并。
 *
 * tray 上游只返回 24h 内仍有效的条目，次日再访问时上次的快拍已不在响应里。
 * 详情页因此不能拿旧快照直接返回（会永远停在第一次的结果），而是每次拉新，
 * 再与历史快照按 canonical id（`story~{username}~{mediaId}`，mediaId 稳定）合并：
 *
 * - 当前条目置顶，顺序沿用上游（新 → 旧）
 * - 历史条目按首次出现顺序追加在后，已被当前覆盖的不重复
 * - 当前条目缺 `captionTranslation` 时沿用历史的译文，避免重复翻译
 */
export function mergeStoryHistory(fresh: IGPost[], history: IGPost[]): IGPost[] {
  const freshIds = new Set(fresh.map(post => post.id))
  const historyById = new Map(history.map(post => [post.id, post]))

  const mergedFresh = fresh.map((post) => {
    const previous = historyById.get(post.id)
    return previous?.captionTranslation && !post.captionTranslation
      ? { ...post, captionTranslation: previous.captionTranslation }
      : post
  })

  const stale = history.filter(post => !freshIds.has(post.id))

  return [
    ...mergedFresh,
    ...stale,
  ]
}

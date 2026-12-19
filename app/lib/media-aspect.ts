import type { MediaDetails } from '~/types'

/**
 * 媒体原始宽高比（宽 / 高）。
 * 视频优先取 `video_info.aspect_ratio`（官方裁切后的比例），缺失时回退 `original_info`。
 */
export function getMediaAspectRatio(media: MediaDetails): number {
  if (media.type !== 'photo') {
    const [width, height] = media.video_info.aspect_ratio
    if (width > 0 && height > 0)
      return width / height
  }

  const { width, height } = media.original_info
  return width > 0 && height > 0
    ? width / height
    : 1
}

/** 夹住比例并保留两位小数（轮播容器比例，防止极端长图/长横幅撑爆卡片） */
export function clampAspectRatio(ratio: number, min: number, max: number): number {
  if (!Number.isFinite(ratio) || ratio <= 0)
    return 1
  return Math.round(Math.min(max, Math.max(min, ratio)) * 100) / 100
}

/** 轮播里最宽一页占容器宽度的比例，剩余空间露出下一张（官方同款） */
export const CAROUSEL_PEEK_RATIO = 0.8

/**
 * 轮播容器宽高比（宽 / 高）。
 *
 * 最宽一页占容器宽度 80%：容器高 = 容器宽 × 0.8 / 最宽比例，
 * 各页同高后宽度按自身比例展开（见 cache/mutil-images.html 的 68%）。
 */
export function getCarouselAspectRatio(ratios: number[]): number {
  if (!ratios.length)
    return 1
  return Math.round((Math.max(...ratios) / CAROUSEL_PEEK_RATIO) * 100) / 100
}

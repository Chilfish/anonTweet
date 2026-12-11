import type { IGPost } from '~/types'
import { forwardRef } from 'react'
import { cn, formatIGTime } from '~/lib/utils'
import { IGActionBar } from './IGActionBar'
import { IGCaption } from './IGCaption'
import { IGCardHeader } from './IGCardHeader'
import { IGMediaGrid } from './IGMediaGrid'
import { IGMusicInfo } from './IGMusicInfo'
import { IGStoryMeta, isStoryPost } from './IGStoryMeta'

interface InstagramPostCardProps {
  post: IGPost
  className?: string
  /** 翻译模式：仅译文时只显示 translatedText，原文时隐藏 translatedText */
  translationMode?: 'original' | 'bilingual' | 'translation'
  /** 翻译完成回调（IGTranslateDialog 保存后触发） */
  onTranslated?: (captionTranslation: string) => void
}

/**
 * Instagram 透卡相框。
 *
 * ```
 * IGCardHeader   (avatar · name · InsLogo · ···)
 * IGMediaGrid    (九宫格，+N 毛玻璃折叠)
 * IGActionBar    (❤️ / 💬 / ✈ / 🔖 filled)
 * timestamp      ← 放在这里，IG 原生节奏
 * IGCaption      (username bold + 原文 + 译文)
 * ```
 */
export const InstagramPostCard = forwardRef<HTMLElement, InstagramPostCardProps>(
  ({ post, className, translationMode = 'bilingual', onTranslated }, ref) => {
    // 根据翻译模式决定传给 IGCaption 的 translatedText
    const captionTranslated = translationMode !== 'original'
      ? post.captionTranslation
      : undefined

    return (
      <article
        ref={ref}
        className={cn(
          'w-full max-w-150 mx-auto',
          'bg-card',
          'rounded-sm',
          'border border-border/20',
          'pb-3',
          className,
        )}
      >
        {/* Header */}
        <div className="px-4 pt-3 pb-2">
          <IGCardHeader
            username={post.username}
            fullname={post.fullname}
            avatarUrl={post.avatar_url}
            verified={post.verified}
            coauthors={post.coauthors}
            avatarRingClassName="ring-card"
          />
        </div>

        {/* Media */}
        {post.media?.length > 0 && <IGMediaGrid media={post.media} />}

        {/* 音乐信息 — 媒体与 action 之间 */}
        {post.audio && <IGMusicInfo audio={post.audio} />}

        {/* Story 类：无互动栏，改渲染 Story 元信息 */}
        {isStoryPost(post)
          ? <IGStoryMeta post={post} />
          : <IGActionBar className="pt-1.5 pb-1" postUrl={post.url} />}

        {/* 时间戳 — action 和 caption 之间 */}
        {post.created_at && (
          <p className="px-4 text-xs font-medium tabular-nums pb-1">
            {formatIGTime(post.created_at, 'card')}
          </p>
        )}

        {/* Caption */}
        {post.description && (
          <IGCaption
            username={post.username}
            coauthors={post.coauthors}
            text={post.description}
            translatedText={captionTranslated}
            translationMode={translationMode}
            className="px-4 pt-0 pb-0"
            post={post}
            onTranslated={onTranslated}
          />
        )}
      </article>
    )
  },
)

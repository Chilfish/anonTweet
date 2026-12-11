import type { IGPost } from '~/types'
import { cn, formatIGTime } from '~/lib/utils'
import { IGActionBar } from './IGActionBar'
import { IGCaption } from './IGCaption'
import { IGCardHeader } from './IGCardHeader'
import { IGMediaGrid } from './IGMediaGrid'
import { IGMusicInfo } from './IGMusicInfo'
import { IGStoryMeta, isStoryPost } from './IGStoryMeta'

interface PlainIGPostProps {
  post: IGPost
  className?: string
}

/**
 * 纯净版 — 截图导出专用，与 InstagramPostCard 结构一致。
 *
 * Story 类（story / highlight）不渲染帖子互动栏，改渲染 Story 专属元信息
 * （链接贴纸 / 精选标题 / 转发来源）。
 */
export function PlainIGPost({ post, className }: PlainIGPostProps) {
  const isStory = isStoryPost(post)

  return (
    <div className={cn('w-full max-w-[468px] bg-background font-sans antialiased', className)}>
      <div className="px-4 pt-3 pb-2">
        <IGCardHeader
          username={post.username}
          fullname={post.fullname}
          avatarUrl={post.avatar_url}
          verified={post.verified}
          coauthors={post.coauthors}
        />
      </div>

      {post.media?.length > 0 && <IGMediaGrid media={post.media} />}

      {post.audio && <IGMusicInfo audio={post.audio} />}

      {isStory
        ? <IGStoryMeta post={post} />
        : <IGActionBar className="pt-1.5 pb-1" postUrl={post.url} />}

      {post.created_at && (
        <p className="px-4 text-xs text-muted-foreground/50 tabular-nums pb-1">
          {formatIGTime(post.created_at, 'plain')}
        </p>
      )}

      {post.description && (
        <IGCaption
          username={post.username}
          coauthors={post.coauthors}
          text={post.description}
          translatedText={post.captionTranslation}
          className="px-4 pt-0 pb-0"
        />
      )}
    </div>
  )
}

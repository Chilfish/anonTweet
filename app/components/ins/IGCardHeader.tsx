import { BadgeCheck } from 'lucide-react'
import { Avatar, AvatarFallback, AvatarImage } from '~/components/ui/avatar'
import { proxyIGImage } from '~/lib/ig/proxyImage'
import { cn } from '~/lib/utils'
import InsLogo from './InsLogo'

interface IGCardHeaderProps {
  username: string
  fullname?: string
  avatarUrl?: string
  verified?: boolean
  /** 共创者列表 — 与主作者并列展示 */
  coauthors?: { username: string, fullname?: string, avatar_url?: string }[]
  /** 多作者头像叠放时的描边色（需与卡片背景一致） */
  avatarRingClassName?: string
  /** 名称下方的一行上下文（如 `@user · 快拍`） */
  subtitle?: React.ReactNode
  className?: string
}

function displayNameOf(person: { username: string, fullname?: string }): string {
  return person.fullname && person.fullname !== person.username
    ? person.fullname
    : person.username
}

/**
 * Instagram 卡片头部 — 单行紧凑。
 *
 * [头像] [用户名 ✓] — flex-1 长昵称 truncate — [InsLogo] [···]
 */
export function IGCardHeader({
  username,
  fullname,
  avatarUrl,
  verified,
  coauthors,
  avatarRingClassName = 'ring-background',
  subtitle,
  className,
}: IGCardHeaderProps) {
  const people = [
    { username, fullname, avatar_url: avatarUrl },
    ...(coauthors ?? []),
  ]
  const stacked = people.length > 1
  const displayName = people.map(displayNameOf).join(' 和 ')

  return (
    <div className={cn('flex items-center gap-2', className)}>
      {/* 头像 — 走代理绕过 IG CDN 的 CORP 拦截；共创帖叠放全部作者 */}
      <div className={cn('flex shrink-0', stacked && '-space-x-2')}>
        {people.map(person => (
          <Avatar
            key={person.username}
            data-username={person.username}
            className={cn(stacked && cn('ring-2', avatarRingClassName))}
          >
            {person.avatar_url
              ? <AvatarImage src={proxyIGImage(person.avatar_url)} alt={person.username} />
              : <AvatarFallback>{person.username[0]?.toUpperCase() ?? '?'}</AvatarFallback>}
          </Avatar>
        ))}
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <div className="flex min-w-0 items-center gap-1">
          <span className="truncate text-sm font-semibold">{displayName}</span>
          {verified && (
            <BadgeCheck className="size-4 shrink-0 fill-[#3896F4] text-white" />
          )}
        </div>
        {subtitle && (
          <span className="truncate text-xs text-muted-foreground">{subtitle}</span>
        )}
      </div>

      {/* 右侧：InsLogo */}
      <InsLogo className="h-8 w-auto text-foreground/80" />
    </div>
  )
}

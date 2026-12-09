import type { MediaAnimatedGif, MediaVideo as TMediaVideo } from '~/types'
import { MediaImage } from '~/components/ui/media'
import { getMediaUrl } from '../utils'

interface Props {
  media: MediaAnimatedGif | TMediaVideo
}

function formatDuration(ms: number) {
  const seconds = Math.floor(ms / 1000)
  const minutes = Math.floor(seconds / 60)
  const hours = Math.floor(minutes / 60)
  const s = seconds % 60
  const m = minutes % 60

  if (hours > 0) {
    return `${hours}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`
  }
  return `${m}:${s.toString().padStart(2, '0')}`
}

export function TweetMediaVideo({ media }: Props) {
  const videoButtonClasses = 'absolute flex size-12 items-center justify-center rounded-full bg-black/40 text-white backdrop-blur-lg transition-colors duration-200 hover:bg-black/50 focus-visible:bg-black/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70 active:bg-black/60 cursor-pointer'
  const imageClasses = 'absolute inset-0 m-0 object-cover object-center w-full h-full'

  const duration = media.video_info.duration
  const isGif = media.type === 'animated_gif'
  const badgeText = isGif
    ? 'GIF'
    : formatDuration(duration)

  return (
    <>
      <MediaImage
        src={getMediaUrl(media)}
        alt="Video"
        className={imageClasses}
        draggable
      />
      <button
        type="button"
        className={videoButtonClasses}
        aria-label="View video on X"
      >
        <svg
          viewBox="0 0 24 24"
          className="size-6 fill-current select-none"
          aria-hidden="true"
        >
          <path d="M6 17.93V6.07a2 2 0 0 1 3.05-1.7l9.67 5.92a2 2 0 0 1 0 3.42l-9.67 5.92A2 2 0 0 1 6 17.93"></path>
        </svg>
      </button>

      {duration > 0 && (
        <div className="absolute bottom-3 left-3 z-10 rounded bg-black/70 px-1.5 py-1 text-[13px] font-bold text-white leading-none">
          {badgeText}
        </div>
      )}
    </>
  )
}

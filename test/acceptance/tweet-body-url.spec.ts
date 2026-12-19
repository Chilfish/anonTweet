import type { EnrichedTweet, Entity } from '~/types'
import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { TweetBody } from '~/lib/react-tweet'
import { loadFixture } from '../helpers/load-fixture'

/**
 * AC-TWEET-023：正文链接实体展开显示。
 *
 * X 的 display_url 会截断路径（`ameblo.jp/may-holic/entr…`）；改为展示 expanded_url
 * 去协议 / www. 的完整地址，超长只丢 hash / query，路径本身不截断。
 */

const baseTweet = loadFixture<EnrichedTweet>('tweets/with-card-ja.json')

function urlEntity(overrides: Partial<Extract<Entity, { type: 'url' }>>): Entity {
  const href = overrides.href ?? overrides.expanded_url ?? 'https://example.com'
  return {
    type: 'url',
    index: 0,
    url: 'https://t.co/short',
    text: 'example.com/trunc…',
    display_url: 'example.com/trunc…',
    expanded_url: href,
    href,
    ...overrides,
  }
}

function render(entities: Entity[], isTranslated = false): string {
  const tweet: EnrichedTweet = { ...baseTweet, entities }
  return renderToString(createElement(TweetBody, { tweet, isTranslated }))
}

describe('AC-TWEET-023: tweet body expands url entities', () => {
  it('AC-TWEET-023: expands the truncated display_url from a real tweet fixture', () => {
    const html = renderToString(createElement(TweetBody, {
      tweet: baseTweet,
      isTranslated: false,
    }))

    expect(html).toContain('href="https://live.nicovideo.jp/watch/lv350707142"')
    expect(html).toContain('>live.nicovideo.jp/watch/lv350707142</a>')
    expect(html).not.toContain('live.nicovideo.jp/watch/lv350707…')
    expect(html).toContain('wrap-anywhere')
  })

  it('AC-TWEET-023: strips protocol and www from the displayed text', () => {
    const html = render([
      urlEntity({
        expanded_url: 'https://www.example.com/a/b?x=1',
        href: 'https://www.example.com/a/b?x=1',
        display_url: 'example.com/a/b…',
      }),
    ])

    expect(html).toContain('>example.com/a/b?x=1</a>')
    expect(html).toContain('href="https://www.example.com/a/b?x=1"')
    // href 保留完整链接，展示文本不带协议
    expect(html).not.toContain('>https://www.example.com/a/b?x=1</a>')
  })

  it('AC-TWEET-023: keeps the path and drops only trailing query/hash when too long', () => {
    const base = `example.com/${'a'.repeat(32)}`
    const expanded = `https://${base}?utm_source=twitter&utm_medium=social#section`
    const html = render([
      urlEntity({
        expanded_url: expanded,
        href: expanded,
        display_url: 'example.com/aaa…',
      }),
    ])

    expect(html).toContain(`>${base}</a>`)
    expect(html).toContain(`href="${expanded.replaceAll('&', '&amp;')}"`)
  })

  it('AC-TWEET-023: translated view still expands the url', () => {
    const html = render([
      urlEntity({
        expanded_url: 'https://ameblo.jp/may-holic/entry-12958740234.html',
        href: 'https://ameblo.jp/may-holic/entry-12958740234.html',
        display_url: 'ameblo.jp/may-holic/entr…',
        translation: '链接',
      }),
    ], true)

    expect(html).toContain('>ameblo.jp/may-holic/entry-12958740234.html</a>')
    expect(html).not.toContain('ameblo.jp/may-holic/entr…')
  })

  it('AC-TWEET-023: falls back to display_url when expanded_url is missing', () => {
    const html = render([
      urlEntity({
        expanded_url: '',
        href: 'not a url',
        display_url: 'example.com/fallback',
        text: 'example.com/fallback',
      }),
    ])

    expect(html).toContain('>example.com/fallback</a>')
  })
})

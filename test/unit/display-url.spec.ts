import { describe, expect, it } from 'vitest'
import { getDisplayUrl, MAX_DISPLAY_URL_LENGTH } from '~/lib/display-url'

describe('AC-TWEET-023: getDisplayUrl', () => {
  it('AC-TWEET-023: expands to host + path without protocol or www', () => {
    expect(getDisplayUrl('https://www.example.com/a/b', 'example.com/a/b'))
      .toBe('example.com/a/b')
    expect(getDisplayUrl(
      'http://ameblo.jp/may-holic/entry-12958740234.html',
      'ameblo.jp/may-holic/entr…',
    )).toBe('ameblo.jp/may-holic/entry-12958740234.html')
  })

  it('AC-TWEET-023: keeps query and hash when within length budget', () => {
    expect(getDisplayUrl('https://example.com/watch?v=abc123#t=10', 'x'))
      .toBe('example.com/watch?v=abc123#t=10')
  })

  it('AC-TWEET-023: drops hash first, then query when over length budget', () => {
    const base = `example.com/${'a'.repeat(32)}`

    // base 44 + ?p=1 4 = 48 ≤ 50；再加 #section 超长 → 只丢 hash
    expect(getDisplayUrl(`https://${base}?p=1#section`, 'x')).toBe(`${base}?p=1`)

    // base + 长 query 超长 → 丢 query，保留完整路径
    expect(getDisplayUrl(`https://${base}?utm_source=twitter&utm_medium=social`, 'x')).toBe(base)
  })

  it('AC-TWEET-023: never truncates the path itself', () => {
    const expanded = `https://example.com/${'segment/'.repeat(8)}page`
    const display = getDisplayUrl(expanded, 'x')

    expect(display).toBe(expanded.replace('https://', ''))
    expect(display.length).toBeGreaterThan(MAX_DISPLAY_URL_LENGTH)
  })

  it('AC-TWEET-023: falls back for missing, invalid or non-http urls', () => {
    expect(getDisplayUrl(undefined, 'example.com/fallback')).toBe('example.com/fallback')
    expect(getDisplayUrl('not a url', 'example.com/fallback')).toBe('example.com/fallback')
    expect(getDisplayUrl('ftp://example.com/file', 'example.com/fallback')).toBe('example.com/fallback')
  })
})

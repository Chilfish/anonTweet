import type { IGPost } from '~/types'
import { describe, expect, it } from 'vitest'
import { mergeStoryHistory } from '~/lib/ig/mergeStoryHistory'
import { isIGListId, isIGStoryTrayId } from '~/lib/url-detect'

/**
 * test/unit/ig-story-history.spec.ts
 *
 * AC-IG-STORY-009：快拍 tray 是 24h 时间窗口，详情页不拿旧快照短路，
 * 拉新后与历史按 canonical id 合并（当前 + 历史都可见）。
 */

function story(id: string, extra: Partial<IGPost> = {}): IGPost {
  return {
    id,
    post_id: id,
    url: `https://www.instagram.com/stories/chilfish/${id}/`,
    username: 'chilfish',
    fullname: 'Chil Fish',
    description: '',
    likes: 0,
    type: 'story',
    media: [],
    ...extra,
  }
}

describe('AC-IG-STORY-009: story tray merges fresh items with history', () => {
  it('AC-IG-STORY-009: keeps fresh items on top and appends unseen history', () => {
    const fresh = [
      story('story~chilfish~3'),
      story('story~chilfish~4'),
    ]
    const history = [
      story('story~chilfish~1'),
      story('story~chilfish~3'),
    ]

    const merged = mergeStoryHistory(fresh, history)

    expect(merged.map(p => p.id)).toEqual([
      'story~chilfish~3',
      'story~chilfish~4',
      'story~chilfish~1',
    ])
  })

  it('AC-IG-STORY-009: does not drop fresh items when the tray is new', () => {
    const fresh = [
      story('story~chilfish~5'),
    ]

    expect(mergeStoryHistory(fresh, []).map(p => p.id)).toEqual(['story~chilfish~5'])
  })

  it('AC-IG-STORY-009: returns history untouched when upstream yields nothing', () => {
    const history = [
      story('story~chilfish~1'),
      story('story~chilfish~2'),
    ]

    expect(mergeStoryHistory([], history).map(p => p.id)).toEqual([
      'story~chilfish~1',
      'story~chilfish~2',
    ])
  })

  it('AC-IG-STORY-009: keeps an existing translation on a re-seen item', () => {
    const fresh = [
      story('story~chilfish~3'),
    ]
    const history = [
      story('story~chilfish~3', { captionTranslation: '已翻译' }),
    ]

    expect(mergeStoryHistory(fresh, history)[0]!.captionTranslation).toBe('已翻译')

    // 新拉到的译文优先于历史
    const refreshed = mergeStoryHistory(
      [
        story('story~chilfish~3', { captionTranslation: '新译文' }),
      ],
      history,
    )
    expect(refreshed[0]!.captionTranslation).toBe('新译文')
  })

  it('AC-IG-STORY-009: identifies only the tray id, not highlights or single stories', () => {
    expect(isIGStoryTrayId('stories~rin_.t710')).toBe(true)
    expect(isIGStoryTrayId('highlight~18104059936919418')).toBe(false)
    expect(isIGStoryTrayId('story~rin_.t710~3906328154789100102')).toBe(false)

    // 仍是列表型请求 / 不受影响的 id 判定保持不变
    expect(isIGListId('stories~rin_.t710')).toBe(true)
    expect(isIGListId('highlight~18104059936919418')).toBe(true)
  })
})

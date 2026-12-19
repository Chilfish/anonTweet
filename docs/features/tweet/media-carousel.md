# 推文多图媒体：>4 张改横向轮播

> 状态：✅ 已完成（2026-11-25；2026-12-19 修正混排比例：容器定高 + 每页按比例展开宽度）
> AC：[`verify/acceptance-criteria/AC-tweet.md`](../../../verify/acceptance-criteria/AC-tweet.md)（AC-TWEET-022）
> 关联：`docs/features/tweet/carousel-card.md`（广告卡轮播，共用同一 primitive）

## 1. 背景

X 单条推文最多可带 20 张图片，但旧渲染只有按数量硬编码的网格：

```tsx
length > 1 && 'grid-cols-2'
length === 3 && '[&>*:first-child]:row-span-2'
length > 4 && 'grid-rows-2'
```

`grid-rows-2` 只写了 2 行，5 张往后靠隐式行继续排；每格仍用 `padding-bottom: 56.25%`
撑高，于是 20 张 = 10 行 16:9 的大长条，比例与阅读节奏都崩掉。数据层没有 4 张上限
（`mediaDetails` 全量映射），问题纯在渲染分档。

## 2. 规则

| 数量        | 形态                                                               |
| ----------- | ------------------------------------------------------------------ |
| 1 / 2 / 3/4 | 官方经典网格（单图原比例 + `max-w-[85%]`、3 张左大右二、4 张 2×2） |
| > 4         | 横向 scroll-snap 轮播（露边），计数胶囊 `1 / 20`                   |
| 竖向模式    | `isInlineMedia` 时一切数量都走 `flex flex-col` 全宽堆叠，不轮播    |
| 引用推文    | 同样轮播，但不出箭头（卡片窄，按钮挤占画面）                       |

阈值定在 4：≤4 张是官方经典布局，改动面最小；5 张起才真的撑不动。

## 3. 实现

### 3.1 共享 primitive

`app/components/ui/media-carousel.tsx`：

- `MediaCarousel`：`flex snap-x snap-mandatory overflow-x-auto` 轨道（隐藏滚动条）、
  左右箭头（`hidden sm:flex`，到首/尾淡出）、指示器（`counter` 胶囊 / `dots` 圆点）、
  `sr-only` live region「第 N 张，共 M 张」；
- `MediaCarouselPage`：单页壳（`relative shrink-0 snap-center`），宽度与比例由调用方给；
- 翻页不用「下标 × 固定步长」：页宽可能不一致（竖向长图更窄），按每页的
  `snap-center` 静止滚动量（页面中心对准轨道中心，夹在可滚动范围内）定位与反查当前页。

`CarouselCard.tsx` 的广告卡轮播改为复用该 primitive（`indicator="dots"`、整页宽），
删掉自带的轨道与箭头实现；`tweet-media.tsx` 用它渲染 >4 张（`indicator="counter"`）。

### 3.2 比例：容器定高，各页按自身比例展开宽度

对齐官方实测（`cache/mutil-images.html` 5 张混排 + `cache/col-images.html` 8 张细长条）：

- **容器定高**：`aspect-ratio = 最宽页比例 / 0.8`（最宽一页占容器宽度 80%，
  剩余 20% 露出下一张），`max-height: min(640px, 80vh)` 兜底；
  5 张混排（最宽 1.176）→ `aspect-ratio: 1.48`，高度 ≈ 68% 容器宽（官方 68%）；
- **每页同高**：页 `h-full shrink-0` + `aspect-ratio: 自身比例`（轨道 `h-full`），
  高度由容器决定，宽度 = 容器高 × 比例；图片 `object-cover` 铺满，比例未夹界时零裁切；
- 超宽页最多占 80% 宽，竖向长图收窄成完整窄条，不会出现单页横向溢出；
- 比例夹界只兜病态数据（1:20 以下细条 / 4:1 以上长横幅），夹在 `0.05–4`；
  官方 1:13 细条（0.077）原样显示。

之前在每页上写 `basis-[60%]` 固定宽度 + `max-width: 比例 × 上限` 的做法会让不同比例的页
高度参差不齐：容器被最高页撑开，矮页下方大片留白，高页横向被裁；该方案已废弃。

`app/lib/media-aspect.ts`：

- `getMediaAspectRatio(media)`：图片取 `original_info`；视频优先
  `video_info.aspect_ratio`，非法值回退 `original_info`；
- `clampAspectRatio(ratio, min, max)`：夹界 + 两位小数；
- `getCarouselAspectRatio(ratios)`：`最宽比例 / 0.8`（两位小数），容器宽高比。

因为页宽不再统一，「下一页」按子项的 `offsetLeft` 定位，不用「下标 × 固定步长」。

广告卡的 `CarouselCard` 沿用 0.6–1.0 的旧夹法与整页宽（广告素材统一 4:5，无需撑高）。

### 3.3 官方对照

- `cache/mutil-images.html`（5 张混排，最宽比例 1.17647）：容器 `padding-bottom: 68%`
  → 宽高比 1.47 = `1.17647 / 0.8`；每页 `aspect-ratio: 自身比例`、同高、宽度按比例
  展开（首张 80% 宽，下一张露 20%），`gap-1`；
- `cache/col-images.html`（8 张 1:12 细长条，最宽比例 0.099）：每页
  `h-full shrink-0` + `aspect-ratio`，容器高度被 `max-height` 封顶后 8 张窄条同时排开；
- 轨道 `gap-1`（4px）与官方一致；网格模式保持 `gap-0.5`（2px）。

### 3.4 截图

**截图不改变布局**（所有者裁决 2026-11-25）：plain 路由与 `screenshoting` 态复用同一套
渲染，不提供「截图强制平铺」开关，也不隐藏箭头/计数。导出 PNG 只包含当前视口那一页，
这是导出流程的边界，不用改布局来补偿。

### 3.5 其它

- 视频在轮播里沿用 `TweetMediaVideo`：封面 + 蓝色播放按钮 + 时长 badge，不渲染 `<video>`；
  计数胶囊固定在右上角，不与左下时长、居中播放按钮冲突。
- 全部 20 张都进 DOM（`loading="lazy"`），不做虚拟化：与 AC-PERF-001 的懒加载策略一致。
- `onMediaClick` 仍逐页透传（当前无 lightbox 调用方）。

## 4. 验证

- `test/acceptance/tweet-media-carousel.spec.ts`（8 例）：20 张轮播 / 混排比例容器定高 /
  4 张网格 / 单图竖屏 / 视频混排 / 引用态 / 竖向模式 / 截图同构；
- `test/unit/media-aspect.spec.ts`（6 例）：比例取值、优先级、夹界、容器宽高比与非法值；
- 回归：`test/acceptance/carousel-card-render.spec.ts`（广告卡仍走 `snap-x` + 圆点 + 平铺切换）。

## 5. 变更文件

```
新增:
  app/components/ui/media-carousel.tsx
  app/lib/media-aspect.ts
  test/acceptance/tweet-media-carousel.spec.ts
  test/unit/media-aspect.spec.ts
  docs/features/tweet/media-carousel.md（本文）
修改:
  app/lib/react-tweet/twitter-theme/tweet-media.tsx  (>4 轮播、容器定高 + 每页按比例展开)
  app/lib/media-aspect.ts                            (+ getCarouselAspectRatio)
  app/components/ui/media-carousel.tsx               (MediaCarouselPage 默认 snap-center)
  app/components/tweet/CarouselCard.tsx              (复用 MediaCarousel / clampAspectRatio)
  app/stories/MediaCarousel.stories.tsx              (混排比例场景改为定高容器)
  app/stories/tweet.fixtures.ts / TweetNode.stories.tsx（5 张混排 fixture + story）
  verify/acceptance-criteria/AC-tweet.md             (AC-TWEET-022)
  verify/README.md                                   (AC 索引)
```

## 6. 已知限制

- 轮播向上继承外层圆角裁剪（`overflow-hidden`），窄屏露边的下一页不会溢出卡片；
- 引用推文隐藏箭头后依赖触屏/触控板横向滑动与键盘（按钮不在 DOM 中，语义上不带方向控制）；
- 20 张截图只导出首屏一页，若要「整条导出全部图片」，需要改截图流程（加宽画布或分页拼接），
  而不是改布局。

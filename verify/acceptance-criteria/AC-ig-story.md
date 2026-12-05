# Instagram Story 接入验收标准

> 版本：1.3 | 日期：2026-11-18（v1.3：快拍列表重做为统一相册卡片；新增 008）
> 关联 Verifier：`test/acceptance/ac-ig-story.spec.ts` + `test/unit/ig-story-viewer.spec.ts`（007）
> 执行命令：`bun run verify/index.ts --module ig [--ac AC-IG-STORY-NNN]`
> 关联文档：`docs/features/instagram/instagram-integration.md` · `docs/planning/backlog.md`
> 关联 fixture：`test/fixtures/ig-posts/story-*.json` · `highlight-*.json` · `tray-multi.json`

> **输入形态与 canonical id**（单段，`~` 分隔；URL path 与 Windows 文件名都合法）
>
> | 输入                         | canonical id     | SDK 源 URL                   |
> | ---------------------------- | ---------------- | ---------------------------- |
> | `…/p/{sc}/`、`…/reel/{sc}/`  | `{sc}`           | `…/p/{sc}/`                  |
> | `…/stories/{u}/{m}/`         | `story~{u}~{m}`  | `…/stories/{u}/{m}/`         |
> | `…/stories/{u}/`             | `stories~{u}`    | `…/stories/{u}/`             |
> | `…/stories/highlights/{id}/` | `highlight~{id}` | `…/stories/highlights/{id}/` |
>
> 旧版单条 story id `{u}/{m}` 含 `/`，既命中不了 `/ins/:id`、`/api/ig/get/:id` 单段路由，
> 也会在 FS 缓存写出非法文件名 —— v1.0 的 story 实际上从未真正跑通，v1.1 一并修正。

> ⚠️ **数据来源限制（如实标注）**：001/002 的 fixture 是按 SDK `Message` / `ParsedPost` /
> `ParsedMedia` 类型契约构造的**合成消息流**（沙箱无 `INS_COOKIES` 时的离线回归；真实上游
> payload 已用 dotenv cookie 实测核对结构）。它验证的是**上游消息 → `IGPost[]` 的映射行为**，
> 不证明上游字段未漂移；真实上游链路仍由集成层 `AC-IG-008`（需 cookies）把关。

---

## AC-IG-STORY-001：Story 提取（消息流 → 纯函数标准化）

- **输入**：`story-with-link.json`（单条 story）· `highlight-with-title.json`（单条 highlight）·
  `tray-multi.json`（1 directory + 2 媒体 + 1 音频-only）
- **验证对象**：`normalizeIGPosts()` / `normalizeIGPost()`（`app/lib/ig/normalizeIGPost.ts`，纯函数）
- **预期输出**：`IGPost[]`
- **Pass 条件**：
  - 单条 story/highlight → 1 项：`type` 正确、`expires` / `storyLink` / `highlight_title` 映射、
    `description === ''`
  - **tray 扇出**：`tray-multi.json` → **2 项**（音频-only 消息被过滤，不产生伪 media）；
    每项 `media.length === 1`，`media[0].media_id` 与 `id` 分别对应两条媒体
  - 每项 `id` 为 canonical 缓存键（`story~chilfish~{media_id}`），`expires` / `created_at` 取该 item
- **验证方法**：行为断言（fixture 作**输入** → 调真实纯函数 → 断言产出）

---

## AC-IG-STORY-002：Story 卡片与列表入口渲染（renderToString 行为断言）

- **输入**：AC-IG-STORY-001 的标准化产出 + 普通 post fixture（反证）
- **验证对象**：`PlainIGPost`（单卡）+ `IGStoryList`（列表型入口，浏览态）
- **Pass 条件**：
  - story 卡**不渲染**互动栏（HTML 无 `aria-label="点赞"`）；渲染链接贴纸（`href` + 文案）
  - highlight 卡渲染 `highlight_title`
  - **列表（v1.2 网格形态）**：`IGStoryList` 传 2 张 story → 工具栏含「共 N 条快拍 / 选择 /
    全部下载」；网格 2 格，各带 `aria-label="查看第 k 条快拍"`（浏览态点击 = 打开查看器）
  - 浏览态**不含**选择态专属的「下载选中」；查看器未打开（HTML 无 `关闭查看器`）
  - **快拍列表只保留下载**：HTML 无 `aria-label="点赞"` / `更多选项` / `截图`
  - **反证**：普通 post 卡仍渲染互动栏
- **验证方法**：行为断言（真实渲染 HTML）

---

## AC-IG-STORY-003：缓存 / 持久化键一致性（服务层行为断言）

- **背景缺陷**：缓存读键为请求标识、写键曾用 `post.id`；对 post 两键恰好相等而掩盖，
  story 则 DB 缓存永久未命中。v1.0 已修（写读同键）。
- **Pass 条件**（打桩 `~/lib/localCache` 与 `~/lib/database/db.server`）：
  - 单帖路径：`getCachedIGPost(requestKey, getter)` 写 DB 的 `postShortcode === requestKey`
  - **列表路径**：`getIGPostList(getter)` 对**每个 item** 以**自身 canonical id** 写
    localCache + DB（`postShortcode === item.id`），保证 per-card 翻译端点
    （`/api/ig/translate/{post.id}`）能解析到该条目
  - 列表 item 若已有 `captionTranslation` 缓存 → 合并返回（不丢翻译）
- **验证方法**：行为断言（stub 边界，断言服务层写入的关键字段）

---

## AC-IG-STORY-004：Story URL 识别与源 URL 往返（纯函数）

- **输入**：各类 Instagram URL
- **验证对象**：`extractIGId()` / `isIGListId()` / `igIdToSourceUrl()`（`app/lib/url-detect.ts`）
- **Pass 条件**：
  - `…/stories/{u}/` → `stories~{u}`，`isIGListId === true`
  - `…/stories/highlights/{id}/` → `highlight~{id}`，`isIGListId === true`
  - `…/stories/{u}/{m}/` → `story~{u}~{m}`，`isIGListId === false`
  - `igIdToSourceUrl` 把三种 canonical id 还原成对应源 URL（往返一致）
  - **反证**：`…/p/{sc}/` 与 `…/reel/{sc}/` 仍返回 shortcode 且 `isIGListId === false`
- **验证方法**：行为断言（纯函数）

---

## AC-IG-STORY-005：下载项提取（纯函数）

- **输入**：AC-IG-STORY-001 的 tray 产出（1 图 + 1 视频）
- **验证对象**：`extractIGStoryDownloadItems()`（`app/lib/igDownloader.ts`）
- **Pass 条件**：
  - 每条 story 媒体 1 个下载项；文件名 `ig-{username}-story-{media shortcode}.{ext}`
    （不带 canonical id 的 `~`），视频取 `video_url`、扩展名 `mp4`
  - media 无可下载 url 时该条被跳过（不产出空 url 项）
- **验证方法**：行为断言（纯函数）

---

## AC-IG-STORY-006：快拍网格 / 骨架屏结构 + 快拍族 id 判定

- **输入**：tray 产出 2 条（其中 1 条带 `storyLink`）
- **验证对象**：`IGStoryGrid`（浏览态 / 选择态）+ `IGStoryListSkeleton` + `isIGStoryLikeId()`
- **Pass 条件**：
  - **浏览态**（`selectable` 缺省）：2× `aria-label="查看第 k 条快拍"`；无 `选择第` 标签
  - **选择态**（`selectable` + `selected = {posts[0].id}`）：出现「取消选择第 1 条快拍」与
    「选择第 2 条快拍」，两者带 `aria-pressed`；选中格 `data-selected="true"`
  - 含 `storyLink` 的格子带「含链接贴纸」标记；网格无 `aria-label="点赞"`
  - `IGStoryListSkeleton`：`data-slot="story-skeleton-cell"` 计数 = 12，且含
    `story-skeleton-toolbar`（与加载后网格同形，避免加载完成跳动）
  - `isIGStoryLikeId`：`stories~{u}` / `highlight~{id}` / `story~{u}~{m}` → true；
    `highlight~{id}~{mediaId}`（内部缓存键）/ `DWlr-eBgVfR`（post shortcode）→ false
- **验证方法**：行为断言（renderToString 结构 + 纯函数）

---

## AC-IG-STORY-007：查看器导航与选择纯逻辑（unit 层）

- **输入**：当前序号 / 列表长度 / 选择动作
- **验证对象**：`app/lib/ig/storyViewer.ts`（纯函数）
- **Pass 条件**：
  - `stepViewerIndex`：`(0,3,-1) → 2`、`(2,3,1) → 0`（末条 ↔ 首条环形）；`total<=1 → 0`
  - `clampViewerIndex`：越界夹取到 `[0, total-1]`；`total<=0 → 0`
  - `storySelectionReducer`：`toggle` 加入/移除、`set(ids)` 全选、`clear` 清空；
    **返回新 Set，不改动入参 state**（不可变）
- **验证方法**：行为断言（纯函数）
- **说明**：验收层是 node 环境 + `renderToString`（无 `@testing-library/react` / DOM 环境），
  交互组件只负责调用，环形步进/夹取/选择集合的真源收敛于此，故在 unit 层断言

---

## AC-IG-STORY-008：快拍相册卡片外壳与身份头

- **背景**：v1.2 的列表是贴在页面背景上的全宽网格 + 悬浮底栏，与帖子卡、用户页等
  `bg-card` 卡片外壳割裂；单条快拍用自然比例大图，与列表网格也不统一。
- **输入**：tray 产出（2 条）· 单条 story
- **验证对象**：`IGStoryList` / `IGStoryListSkeleton`
- **Pass 条件**：
  - 列表与单条都渲染 `data-slot="story-album"` 卡片外壳（`rounded-2xl` + `bg-card`）
  - 卡片顶部有 `story-album-header` 身份头，副标题为 `@username · 快拍`（精选集为
    `@username · 精选 · 标题`）
  - 列表型：`story-album-toolbar` 位于 `story-grid` 之前；网格为 3:4 竖版格块（`aspect-[3/4]`、
    `gap-2`，手机 2 列 / 桌面 3 列，≤4 条时 2 列），格块 `rounded-lg`
  - 单条：渲染 `story-single-media`（`aspect-[9/16]`）而非网格，底部保留下载按钮
  - 骨架屏同样渲染 `story-album` 外壳与 3:4 网格，且保持 12 个 `story-skeleton-cell`
- **验证方法**：行为断言（`renderToString` 结构与文案）

---

## AC-IG-STORY-009：快拍 tray 拉新合并历史（不拿旧快照短路）

- **背景缺陷**：`/ins/:id` 的 `getIGPost` 对任何 IG id 都先 `loadIgSnapshot(id)`，命中即返回。
  tray（`stories~{username}`）是 24h 时间窗口，次日再访问时上次结果直接命中旧快照 →
  永远看不到新快拍，完全无法更新。
- **验证对象**：`app/lib/ig/mergeStoryHistory.ts`（纯函数）+ `app/lib/url-detect.ts` 的
  `isIGStoryTrayId()` + `app/routes/ins.tsx` 的 `getIGPost` 分支
- **Pass 条件**：
  - `isIGStoryTrayId`：只认 `stories~{username}`；`highlight~` / `story~` 返回 false
    （`isIGListId` 判定不变，highlight 与单条 story 行为不变）
  - `mergeStoryHistory(fresh, history)`：当前条目按上游顺序置顶，历史中未被当前覆盖的
    条目按原顺序追加；当前条目缺 `captionTranslation` 时沿用历史译文，已有的新译文优先
  - tray 请求跳过「快照命中即返回」，拉新后合并历史；非 tray（post / reel / 单条 story /
    精选集）仍走原有本地优先短路
- **验证方法**：行为断言（纯函数）

---

## 总计：9 条 AC

| AC              | 分类        | 依赖 INS_COOKIES | 依赖 AI | 依赖 server |
| --------------- | ----------- | ---------------- | ------- | ----------- |
| AC-IG-STORY-001 | 纯函数/离线 | 否               | 否      | 否          |
| AC-IG-STORY-002 | 渲染/离线   | 否               | 否      | 否          |
| AC-IG-STORY-003 | 服务层/离线 | 否               | 否      | 否          |
| AC-IG-STORY-004 | 纯函数/离线 | 否               | 否      | 否          |
| AC-IG-STORY-005 | 纯函数/离线 | 否               | 否      | 否          |
| AC-IG-STORY-006 | 渲染/纯函数 | 否               | 否      | 否          |
| AC-IG-STORY-007 | 纯函数/离线 | 否               | 否      | 否          |
| AC-IG-STORY-008 | 渲染/离线   | 否               | 否      | 否          |
| AC-IG-STORY-009 | 纯函数/离线 | 否               | 否      | 否          |

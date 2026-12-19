# 推文正文链接实体展示

> 状态：✅ 已完成（2026-12-19）
> AC：[`verify/acceptance-criteria/AC-tweet.md`](../../../verify/acceptance-criteria/AC-tweet.md)（AC-TWEET-023）

## 背景

推文正文的 URL entity 由 `@chilfish/tweet` 解析：`text` / `display_url` 是 X 给的截断串
（如 `ameblo.jp/may-holic/entr…`），`expanded_url` 才是完整链接。`TweetBody` 原先直接展示
`display_url`，路径被截得太短、看不出具体页面。

## 规则

`app/lib/display-url.ts` 的 `getDisplayUrl(expandedUrl, fallback)`：

1. 优先取 `expanded_url`（缺失回退 `display_url` / 实体原文），非 http(s) 或解析失败同样回退；
2. 去掉协议与 `www.`（对齐 X 的展示形态）；
3. 完整展示 `host + path + ?query + #hash`；长度超过 50 时，
   先丢 `#hash`，仍超长再丢 `?query`，**路径本身不截断**；
4. 链接文案加 `wrap-anywhere`，超长路径靠换行而不是横向溢出。

`TweetBody` 的 `url` 分支、Markdown 导出与复制文本统一走该函数；`href` 始终是完整链接。

## 验证

- `test/unit/display-url.spec.ts`：去协议 / `www.`、query / hash 裁剪顺序、路径不截断、非法回退；
- `test/acceptance/tweet-body-url.spec.ts`：真实 fixture（`with-card-ja.json`）与译文模式渲染。

/**
 * app/lib/llms.ts
 *
 * llms.txt + OpenAPI 3.1 文档构建器（LLM 友好的站点 / API 描述）。
 *
 * - `buildLlmsTxt()` → llms.txt markdown（llmstxt.org 规范：H1 标题 → blockquote
 *   简介 → 调用约定 → `## ` 分区 → `- [文本](链接): 描述` 子弹列表；纯 markdown，
 *   无 HTML/表格/代码块；链接统一相对路径，任意域名下可用）。定位是**索引**：
 *   只给入口与 GET 示例链接，字段级 schema 交给 `/openapi.json`。
 * - `buildOpenApiDoc(baseUrl)` → OpenAPI 3.1 JSON，覆盖 `app/routes.ts` 中
 *   `api/*` 前缀下的全部后端接口（路径/参数/请求体/响应描述），响应 schema
 *   $ref 到带真实字段定义的 `components.schemas`。
 *
 * 规范参考：https://llmstxt.org/（/llms.txt 与可选 /llms-full.txt）。
 *
 * ⚠️ 端点变更时（新增/删除/改路径）必须同步 `buildOpenApiDoc` 的 paths 与
 * `test/unit/llms.spec.ts` 的 `EXPECTED_PATHS`——AC-LLMS-002 会做奇偶校验兜底。
 * llms.txt 不再维护第二份端点清单，避免与 OpenAPI 重复漂移。
 *
 * OpenAPI `info.version` 单源取自 `package.json`（本模块仅在服务端使用），
 * 避免与发版版本手写漂移；随附快照
 * `.agents/skills/anon-tweet/references/anon-tweet-openapi.json` 由
 * `/openapi.json` 重新生成，故同样通过 AC-LLMS-002 校验其版本一致。
 */
import pkg from '../../package.json'

/** llms.txt 示例链接使用的真实 id / 用户名（取自仓库 fixture，保证可直接取回） */
export const LLMS_EXAMPLES = {
  /** 推文 id（test/fixtures/tweets/normal-ja.json） */
  tweetId: '2032649981690261684',
  /** Instagram shortcode（test/fixtures/ig-posts/post-with-media.json） */
  igShortcode: 'DWlrun0AVbE',
  /** Instagram / X 用户名（fixture 示例） */
  username: 'meeeei.gt',
} as const

/**
 * llms.txt markdown 构建（相对链接，任意部署域名可用）。
 *
 * 定位是索引而不是文档：只给入口与可直接取回的示例链接，字段级 schema 一律
 * 交给 /openapi.json，任务级示例交给 Skill 指南。POST-only 端点不放进链接
 * （agent 跟过去只会拿到 405），隐藏入口 /bili 不宣传。
 */
export function buildLlmsTxt(): string {
  return `# Anon Tweet

> 匿名读取 Twitter/X 推文、回复、搜索、List 与 Instagram 帖子的只读 BFF；AI 翻译与视觉描述按需触发。

调用约定：

- 读取接口无需鉴权；HTTP 状态恒为 200，成功与否看响应里的 success / status / error
- /api/user/timeline/{username} 默认关闭（固定 429），其余读取接口不受影响
- Instagram 接口依赖部署端 INS_COOKIES，未配置时返回空数组
- 单条推文接口返回数组；分页接口用 nextCursor 翻页，null 表示到底
- 跨域图片先走 /api/proxy/image（只放行图片扩展名与 cdninstagram.com、fbcdn.net）
- 完整字段定义在 /openapi.json，任务级示例在 Skill 指南，不要从本文件推断 schema

## Start here

- [/openapi.json](/openapi.json): OpenAPI 3.1 — 全部端点、参数、请求体与响应 schema
- [API 使用指南](/skills/anon-tweet/SKILL.md): 按任务组织的调用示例、参数说明与数据结构要点

## Live examples

- [搜索推文](/api/tweet/search?q=twitter&type=latest&count=5): GET /api/tweet/search?q=… — 返回 { tweets, nextCursor }
- [单条推文](/api/tweet/get/${LLMS_EXAMPLES.tweetId}): GET /api/tweet/get/{id} — EnrichedTweet 数组
- [推文回复](/api/tweet/replies/${LLMS_EXAMPLES.tweetId}): GET /api/tweet/replies/{id} — { tweets, nextCursor }
- [用户资料](/api/user/get/${LLMS_EXAMPLES.username}): GET /api/user/get/{username} — RawUser 或 null
- [IG 帖子](/api/ig/get/${LLMS_EXAMPLES.igShortcode}): GET /api/ig/get/{id} — IGPost 数组

## Optional

- [推文详情页](/tweets/${LLMS_EXAMPLES.tweetId}): HTML 页面
- [IG 详情页](/ins/${LLMS_EXAMPLES.igShortcode}): HTML 页面
- [X 长文阅读页](/article/${LLMS_EXAMPLES.tweetId}): HTML 页面
- [/sitemap.xml](/sitemap.xml): 可索引页面清单
- [/robots.txt](/robots.txt): 爬虫规则
`
}

/** OpenAPI 3.1 文档构建（servers 注入当前部署域名） */
export function buildOpenApiDoc(baseUrl: string): Record<string, unknown> {
  // 200 JSON 响应体（供各操作 responses 复用）
  const jsonOk = (description: string, schema: Record<string, unknown>) => ({
    description,
    content: {
      'application/json': { schema },
    },
  })

  const errorRef = { $ref: '#/components/schemas/ErrorResponse' }
  const errorJson = (description: string) => ({
    description,
    content: {
      'application/json': { schema: errorRef },
    },
  })

  const pathParam = (name: string, description: string) => ({
    name,
    in: 'path',
    required: true,
    description,
    schema: { type: 'string' },
  })

  return {
    openapi: '3.1.0',
    info: {
      title: 'Anon Tweet API',
      description: 'Anon Tweet 后端 BFF 聚合接口：Twitter/X 推文、Instagram 帖子、AI 翻译（Google Gemini / DeepSeek）、AI 视觉与截图导出缓存。人类可读说明见站点根 /llms.txt。',
      version: pkg.version,
    },
    servers: [
      { url: baseUrl, description: '当前部署实例' },
    ],
    tags: [
      { name: 'Tweet', description: 'Twitter/X 推文与 List' },
      { name: 'Instagram', description: 'Instagram 帖子与翻译' },
      { name: 'User', description: '用户查询' },
      { name: 'AI', description: 'AI 翻译 / 视觉 / 连通性测试' },
      { name: 'Proxy', description: '图片代理' },
      { name: 'Bili', description: 'Bili 动态发布（隐藏自用）' },
    ],
    paths: {
      // ── Tweet ────────────────────────────────────────────
      '/api/tweet/get/{id}': {
        get: {
          tags: ['Tweet'],
          operationId: 'tweetGet',
          summary: '拉取单条推文',
          description: '三层缓存（Memory → FS → DB → Twitter API）拉取推文并 enrich；不再内联 AI 翻译（AC-DECOUPLE-001）。',
          parameters: [
            pathParam('id', '推文 ID'),
          ],
          responses: {
            200: jsonOk('EnrichedTweet 数组（与 react-tweet 结构对齐）', {
              type: 'array',
              description: '推文数据（可能为空数组）',
              items: { $ref: '#/components/schemas/EnrichedTweet' },
            }),
            404: errorJson('推文未找到'),
            500: errorJson('上游/解析错误'),
          },
        },
        post: {
          tags: ['Tweet'],
          operationId: 'tweetGetAction',
          summary: '旧式拉取推文（兼容旧客户端）',
          description: '与 GET 同链路；请求体 AI 字段为旧客户端兼容保留，路由不再读取。',
          parameters: [
            pathParam('id', '推文 ID'),
          ],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['tweetId'],
                  properties: {
                    tweetId: { type: 'string', description: '推文 ID' },
                    enableAITranslation: { type: 'boolean', description: '兼容字段，不再读取' },
                    apiKey: { type: 'string', description: '兼容字段，不再读取' },
                    model: { type: 'string', description: '兼容字段，不再读取' },
                    provider: {
                      type: 'string',
                      enum: ['google', 'deepseek', 'openrouter'],
                      description: '兼容字段，不再读取',
                    },
                    baseUrl: { type: 'string', description: '兼容字段，不再读取' },
                    thinkingLevel: {
                      type: 'string',
                      enum: [
                        'minimal',
                        'low',
                        'medium',
                        'high',
                        'max',
                      ],
                      description: '兼容字段，不再读取',
                    },
                    translationGlossary: { type: 'string', description: '兼容字段，不再读取' },
                    force: { type: 'boolean', description: '兼容字段，不再读取' },
                  },
                },
              },
            },
          },
          responses: {
            200: jsonOk('同 GET', {
              type: 'array',
              items: { $ref: '#/components/schemas/EnrichedTweet' },
            }),
            400: errorJson('参数校验失败（zod flatten）'),
            404: errorJson('推文未找到'),
          },
        },
      },
      '/api/tweet/list/{id}': {
        get: {
          tags: ['Tweet'],
          operationId: 'tweetList',
          summary: '拉取 List 时间线',
          parameters: [
            pathParam('id', 'List ID'),
          ],
          responses: {
            200: jsonOk('EnrichedTweet 数组', {
              type: 'array',
              items: { $ref: '#/components/schemas/EnrichedTweet' },
            }),
            500: errorJson('上游/解析错误'),
          },
        },
      },
      '/api/tweet/replies/{id}': {
        get: {
          tags: ['Tweet'],
          operationId: 'tweetReplies',
          summary: '拉取推文回复',
          parameters: [
            pathParam('id', '推文 ID'),
            {
              name: 'cursor',
              in: 'query',
              required: false,
              description: '分页游标（base62）',
              schema: { type: 'string' },
            },
          ],
          responses: {
            200: jsonOk('回复列表 + 下一页游标', { $ref: '#/components/schemas/RepliesResponse' }),
            500: errorJson('上游/解析错误'),
          },
        },
      },
      '/api/tweet/search': {
        get: {
          tags: ['Tweet'],
          operationId: 'tweetSearch',
          summary: '推文搜索',
          description: 'X 高级搜索语法直接可用（如 (from:user) until:2025-12-20）；q 缺省或超长返回 400 + 空结果。',
          parameters: [
            {
              name: 'q',
              in: 'query',
              required: true,
              description: '搜索关键词（≤500 字符）',
              schema: { type: 'string', maxLength: 500 },
            },
            {
              name: 'type',
              in: 'query',
              required: false,
              description: '排序方式',
              schema: {
                type: 'string',
                enum: ['latest', 'top'],
                default: 'latest',
              },
            },
            {
              name: 'cursor',
              in: 'query',
              required: false,
              description: '分页游标',
              schema: { type: 'string' },
            },
            {
              name: 'count',
              in: 'query',
              required: false,
              description: '每页数量',
              schema: { type: 'integer', default: 20 },
            },
          ],
          responses: {
            200: jsonOk('搜索推文列表 + 下一页游标', { $ref: '#/components/schemas/SearchResponse' }),
            400: errorJson('缺少/非法 q'),
            500: errorJson('搜索失败'),
          },
        },
      },
      '/api/tweet/set': {
        post: {
          tags: ['Tweet'],
          operationId: 'tweetSet',
          summary: '保存推文实体编辑或文章按块译文',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['intent', 'data'],
                  properties: {
                    intent: {
                      type: 'string',
                      enum: ['updateEntities', 'updateArticleTranslations'],
                    },
                    data: {
                      type: 'array',
                      description: 'updateEntities：每项 { tweetId, entities }；updateArticleTranslations：每项 { tweetId, translation }',
                      items: {
                        type: 'object',
                        required: ['tweetId'],
                        properties: {
                          tweetId: { type: 'string' },
                          entities: {
                            type: 'array',
                            items: { $ref: '#/components/schemas/TranslationEntity' },
                            description: 'intent=updateEntities 时必填',
                          },
                          translation: { $ref: '#/components/schemas/ArticleTranslation', description: 'intent=updateArticleTranslations 时必填' },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
          responses: {
            200: jsonOk('保存结果', {
              type: 'object',
              properties: {
                success: { type: 'boolean' },
                message: { type: 'string' },
              },
            }),
            400: errorJson('校验失败'),
          },
        },
      },
      // ── Instagram ────────────────────────────────────────
      '/api/ig/get/{id}': {
        get: {
          tags: ['Instagram'],
          operationId: 'igGet',
          summary: '拉取 IG 帖子（简化版）',
          description: 'SDK 抓取并标准化为 IGPost；不触发 AI 翻译。未配置 INS_COOKIES 时返回空数组。',
          parameters: [
            pathParam('id', 'shortcode 或 stories 段（username/story_id）'),
          ],
          responses: {
            200: jsonOk('IGPost 数组（可能为空）', {
              type: 'array',
              items: { $ref: '#/components/schemas/IGPost' },
            }),
            500: errorJson('抓取失败'),
          },
        },
        post: {
          tags: ['Instagram'],
          operationId: 'igGetAction',
          summary: '拉取 IG 帖子（可启用 AI 翻译）',
          parameters: [
            pathParam('id', 'shortcode 或 stories 段（username/story_id）'),
          ],
          requestBody: {
            required: false,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    enableAITranslation: { type: 'boolean', default: false },
                    apiKey: { type: 'string', description: '启用翻译时必填' },
                    model: { type: 'string', description: '启用翻译时必填' },
                    provider: {
                      type: 'string',
                      enum: ['google', 'deepseek', 'openrouter'],
                      default: 'google',
                    },
                    thinkingLevel: {
                      type: 'string',
                      enum: [
                        'minimal',
                        'low',
                        'medium',
                        'high',
                        'max',
                      ],
                    },
                    translationGlossary: { type: 'string' },
                  },
                },
              },
            },
          },
          responses: {
            200: jsonOk('IGPost 数组（可能为空）', {
              type: 'array',
              items: { $ref: '#/components/schemas/IGPost' },
            }),
            400: errorJson('缺少 id'),
            404: errorJson('解析失败'),
            500: errorJson('INS_COOKIES 未配置 / 抓取失败'),
          },
        },
      },
      '/api/ig/translate/{id}': {
        post: {
          tags: ['Instagram'],
          operationId: 'igTranslate',
          summary: 'IG caption AI / 手动翻译',
          description: 'manualTranslation 直接写入跳过 AI；否则需 apiKey + model。结果写回 DB + localCache。',
          parameters: [
            pathParam('id', 'IG shortcode'),
          ],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    apiKey: { type: 'string' },
                    model: { type: 'string' },
                    provider: {
                      type: 'string',
                      enum: ['google', 'deepseek', 'openrouter'],
                      default: 'google',
                    },
                    thinkingLevel: {
                      type: 'string',
                      enum: [
                        'minimal',
                        'low',
                        'medium',
                        'high',
                        'max',
                      ],
                    },
                    translationGlossary: { type: 'string' },
                    manualTranslation: { type: 'string', description: '手动翻译文本，提供则跳过 AI' },
                  },
                },
              },
            },
          },
          responses: {
            200: jsonOk('翻译结果', {
              type: 'object',
              properties: {
                captionTranslation: { type: 'string' },
              },
            }),
            400: errorJson('缺少 API Key/Model 或非法 JSON'),
            404: errorJson('帖子未找到或无 caption'),
            500: errorJson('翻译失败'),
          },
        },
      },
      // ── User ─────────────────────────────────────────────
      '/api/user/get/{username}': {
        get: {
          tags: ['User'],
          operationId: 'userGet',
          summary: '查询用户资料',
          description: '从 DB 缓存读取用户；无记录返回 null。',
          parameters: [
            pathParam('username', '用户名（screen_name）'),
          ],
          responses: {
            200: jsonOk('RawUser 或 null', {
              oneOf: [
                { $ref: '#/components/schemas/RawUser' },
                { type: 'null' },
              ],
            }),
          },
        },
      },
      '/api/user/timeline/{username}': {
        get: {
          tags: ['User'],
          operationId: 'userTimeline',
          summary: '用户时间线',
          description: '获取指定用户的「帖子 + 回复」时间线，经 enrichTweet 清洗后返回 { tweets, nextCursor }。',
          parameters: [
            pathParam('username', '用户名'),
            {
              name: 'cursor',
              in: 'query',
              required: false,
              description: '上一页返回的 nextCursor，用于加载更多',
              schema: { type: 'string' },
            },
          ],
          responses: {
            200: jsonOk('当前页推文与下一页游标', {
              type: 'object',
              required: ['tweets', 'nextCursor'],
              properties: {
                tweets: {
                  type: 'array',
                  items: { $ref: '#/components/schemas/EnrichedTweet' },
                },
                nextCursor: {
                  type: ['string', 'null'],
                },
              },
            }),
            429: errorJson('上游限流（未配置 TWEET_KEYS 或风控）'),
            500: errorJson('获取用户时间线失败'),
          },
        },
      },
      // ── AI ───────────────────────────────────────────────
      '/api/ai-test': {
        post: {
          tags: ['AI'],
          operationId: 'aiTest',
          summary: 'AI 提供商连通性测试',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['apiKey', 'model'],
                  properties: {
                    apiKey: { type: 'string' },
                    model: { type: 'string', description: '模型名（app/lib/constants.ts 的 models 列表）' },
                    provider: {
                      type: 'string',
                      enum: ['google', 'deepseek', 'openrouter'],
                      description: '默认按模型推断',
                    },
                    baseUrl: { type: 'string', description: '自定义 OpenAI 兼容 baseUrl' },
                    thinkingLevel: {
                      type: 'string',
                      enum: [
                        'minimal',
                        'low',
                        'medium',
                        'high',
                        'max',
                      ],
                    },
                  },
                },
              },
            },
          },
          responses: {
            200: jsonOk('生成文本 + 请求参数回显', {
              type: 'object',
              properties: {
                success: { type: 'boolean' },
                data: {
                  type: 'object',
                  properties: {
                    text: { type: 'string' },
                    model: { type: 'string' },
                    thinkingConfig: { type: 'object' },
                  },
                },
              },
            }),
            400: errorJson('缺少 model/apiKey 或 baseUrl 不在白名单'),
            500: errorJson('生成失败（含 aiError + model/provider 定位上下文）'),
          },
        },
      },
      '/api/ai-translation': {
        post: {
          tags: ['AI'],
          operationId: 'aiTranslation',
          summary: '统一 AI 翻译端点',
          description: 'type=twitter（默认）翻译推文实体；type=ins 翻译 IG caption；type=article 按块翻译 X 长文。baseUrl 走 ENABLE_AI_BASE_URL_WHITELIST 可选白名单（AC-SEC-001）。',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    type: {
                      type: 'string',
                      enum: ['twitter', 'ins', 'article'],
                      default: 'twitter',
                    },
                    tweet: { $ref: '#/components/schemas/EnrichedTweet', description: 'type=twitter 时必填' },
                    igPost: { $ref: '#/components/schemas/IGPost', description: 'type=ins 时必填' },
                    article: { $ref: '#/components/schemas/TweetArticle', description: 'type=article 时必填' },
                    enableAITranslation: { type: 'boolean', description: 'twitter 分支守卫' },
                    force: { type: 'boolean', description: '强制重新翻译' },
                    apiKey: { type: 'string' },
                    model: { type: 'string' },
                    provider: {
                      type: 'string',
                      enum: ['google', 'deepseek', 'openrouter'],
                    },
                    baseUrl: { type: 'string' },
                    thinkingLevel: {
                      type: 'string',
                      enum: [
                        'minimal',
                        'low',
                        'medium',
                        'high',
                        'max',
                      ],
                    },
                    translationGlossary: { type: 'string', maxLength: 4000 },
                  },
                },
              },
            },
          },
          responses: {
            200: jsonOk('翻译结果', {
              type: 'object',
              properties: {
                success: { type: 'boolean' },
                message: { type: 'string' },
                data: {
                  type: 'object',
                  properties: {
                    tweetId: { type: 'string' },
                    entities: {
                      type: 'array',
                      items: { $ref: '#/components/schemas/TranslationEntity' },
                    },
                    captionTranslation: { type: 'string', description: 'ins 分支' },
                    articleId: { type: 'string', description: 'article 分支' },
                    translation: { $ref: '#/components/schemas/ArticleTranslation', description: 'article 分支：按块 key 的译文' },
                  },
                },
              },
            }),
            400: errorJson('缺少参数 / baseUrl 不在白名单'),
            404: errorJson('tweet / igPost / article 缺失'),
            500: errorJson('翻译失败（含 aiError + targetId/targetType/model/provider 定位上下文；HTTP 仍为 200）'),
          },
        },
      },
      '/api/ai-vision': {
        post: {
          tags: ['AI'],
          operationId: 'aiVision',
          summary: 'AI 视觉描述 / OCR 翻译 / 保存',
          description: '三种严格互斥请求形态：generate（mediaIndexes + mode，无 action）、translate（action=translate + items）、save（action=save + tweet.visionInfo）。',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  description: '触发形态由字段组合严格互斥（详见路由内 zod strict 校验）',
                  properties: {
                    action: {
                      type: 'string',
                      enum: ['translate', 'save'],
                      description: 'translate/save 形态必填；generate 不带',
                    },
                    tweet: {
                      $ref: '#/components/schemas/EnrichedTweet',
                      description: '客户端可携带 visionInfo（generate 合并用）',
                    },
                    mediaIndexes: {
                      type: 'array',
                      items: { type: 'integer', minimum: 0 },
                      description: 'generate 形态必填',
                    },
                    mode: {
                      type: 'string',
                      enum: ['describe', 'ocr', 'custom'],
                      description: 'generate 形态必填',
                    },
                    customPrompt: { type: 'string', maxLength: 2000 },
                    withContext: { type: 'boolean' },
                    items: {
                      type: 'array',
                      description: 'translate 形态：{ index, originalText }[]',
                      items: { type: 'object' },
                    },
                    apiKey: { type: 'string' },
                    model: { type: 'string' },
                    provider: {
                      type: 'string',
                      enum: ['google', 'deepseek', 'openrouter'],
                    },
                    baseUrl: { type: 'string' },
                    thinkingLevel: {
                      type: 'string',
                      enum: [
                        'minimal',
                        'low',
                        'medium',
                        'high',
                        'max',
                      ],
                    },
                    translationGlossary: { type: 'string', maxLength: 4000 },
                  },
                },
              },
            },
          },
          responses: {
            200: jsonOk('操作结果', {
              type: 'object',
              properties: {
                success: { type: 'boolean' },
                data: {
                  type: 'object',
                  properties: {
                    visionInfo: {
                      type: 'array',
                      items: { $ref: '#/components/schemas/AIVisionInfo' },
                    },
                    translations: {
                      type: 'array',
                      items: { type: 'object' },
                    },
                  },
                },
              },
            }),
            400: errorJson('非法 JSON / 形状不匹配任一形态 / baseUrl 不在白名单'),
            500: errorJson('生成/保存/翻译失败（含 aiError + targetId/model/provider 定位上下文；HTTP 仍为 200）'),
          },
        },
      },
      // ── Proxy ────────────────────────────────────────────
      '/api/proxy/image': {
        get: {
          tags: ['Proxy'],
          operationId: 'proxyImage',
          summary: '图片代理',
          description: '解决 Instagram CDN CORS/CORP 拦截；仅允许图片扩展名或 cdninstagram.com / fbcdn.net 域名（防 SSRF）。',
          parameters: [
            {
              name: 'url',
              in: 'query',
              required: true,
              description: '图片 URL（同源响应返回，带缓存头）',
              schema: { type: 'string' },
            },
          ],
          responses: {
            200: jsonOk('图片二进制（Content-Type 透传上游）', { type: 'string', format: 'binary' }),
            400: errorJson('缺少 url'),
            403: errorJson('URL 不在白名单'),
            502: errorJson('上游拉取失败'),
          },
        },
      },
      // ── Bili ─────────────────────────────────────────────
      '/api/bili-post': {
        post: {
          tags: ['Bili'],
          operationId: 'biliPost',
          summary: 'Bili 动态发布（隐藏自用）',
          description: '隐藏自用入口：转发到 api.bilibili.com 上传图片并发布动态；ENABLE_BILI=false 时返回 404。',
          requestBody: {
            required: true,
            content: {
              'multipart/form-data': {
                schema: {
                  type: 'object',
                  required: ['content', 'cookie'],
                  properties: {
                    content: { type: 'string', description: '动态正文' },
                    title: { type: 'string' },
                    cookie: { type: 'string', description: 'Bili Cookie（需含 bili_jct 与 DedeUserID）' },
                    images: {
                      type: 'array',
                      items: { type: 'string', format: 'binary' },
                      description: '可选图片文件',
                    },
                  },
                },
              },
            },
          },
          responses: {
            200: jsonOk('发布结果（CreateDynResult）', {
              type: 'object',
              properties: {
                dyn_id_str: { type: 'string' },
                error: { type: 'string', description: '失败时' },
              },
            }),
            404: errorJson('ENABLE_BILI=false 未启用'),
            500: errorJson('发布失败'),
          },
        },
      },
    },
    components: {
      schemas: {
        ErrorResponse: {
          type: 'object',
          description: '统一错误响应。约定：HTTP status 固定 200，失败与否/类别由 success + status + error 表达（业务拦截不刷 Vercel error）。AI 端点（/api/ai-*）额外带定位上下文：targetId / targetType / model / provider',
          properties: {
            success: { type: 'boolean', default: false },
            error: { type: 'string' },
            message: { type: 'string' },
            status: { type: 'integer', description: '失败分类（400 输入/参数、404 目标缺失、500 网关/上游失败）；HTTP status 固定 200' },
            cause: {},
            targetId: { type: 'string', description: 'AI 端点：请求作用的实体 id（tweetId / articleId / igPostId）' },
            targetType: {
              type: 'string',
              enum: ['tweet', 'article', 'ig'],
              description: 'AI 端点：实体类型',
            },
            model: { type: 'string', description: 'AI 端点：请求使用的模型' },
            provider: { type: 'string', description: 'AI 端点：实际解析出的 provider' },
            aiError: { description: 'AI 提供商归一化错误（可选）' },
          },
        },
        // ── Tweet 相关 ───────────────────────────────────────
        TweetUser: {
          type: 'object',
          description: '推文作者（@chilfish/tweet TweetUser）',
          required: [
            'id',
            'name',
            'profile_image_url_https',
            'profile_image_shape',
            'screen_name',
            'verified',
            'is_blue_verified',
          ],
          properties: {
            id: { type: 'string' },
            name: { type: 'string' },
            profile_image_url_https: { type: 'string', format: 'uri', description: '头像 URL' },
            profile_image_shape: {
              type: 'string',
              enum: ['Circle', 'Square', 'Hexagon'],
            },
            screen_name: { type: 'string' },
            verified: { type: 'boolean' },
            verified_type: {
              type: 'string',
              enum: ['Business', 'Government'],
              description: '可选',
            },
            is_blue_verified: { type: 'boolean' },
          },
        },
        Entity: {
          type: 'object',
          description: '推文实体（app/types/entities.ts Entity）。type 决定附加字段：hashtag/mention/url/media/symbol 带 href；media_alt/separator 无 href；separator 带 mediaIndex。',
          required: ['text', 'type', 'index'],
          properties: {
            text: { type: 'string' },
            index: { type: 'integer', description: '实体的文本偏移索引' },
            type: {
              type: 'string',
              enum: [
                'text',
                'hashtag',
                'mention',
                'url',
                'media',
                'symbol',
                'media_alt',
                'separator',
              ],
            },
            href: { type: 'string', description: '除 text/media_alt/separator 外的类型带链接' },
            translation: { type: 'string', description: '手动翻译' },
            aiTranslation: { type: 'string', description: 'AI 翻译（ai-translation 端点写入）' },
            mediaIndex: { type: 'integer', description: 'separator 类型：对应媒体索引' },
          },
          additionalProperties: true,
        },
        TranslationEntity: {
          type: 'object',
          description: '存储在 DB 的翻译实体（app/types/entities.ts TranslationEntity），类型限于 text/hashtag/media_alt/separator，含翻译字段。',
          required: ['text', 'type', 'index'],
          properties: {
            text: { type: 'string' },
            index: { type: 'integer' },
            type: {
              type: 'string',
              enum: [
                'text',
                'hashtag',
                'media_alt',
                'separator',
              ],
            },
            href: { type: 'string' },
            translation: { type: 'string' },
            aiTranslation: { type: 'string' },
          },
          additionalProperties: true,
        },
        AIVisionInfo: {
          type: 'object',
          description: 'AI 视觉描述条目（app/types/vision.ts AIVisionInfo），挂在 EnrichedTweet.visionInfo[]',
          required: [
            'index',
            'mode',
            'promptId',
            'provider',
            'model',
            'status',
            'createdAt',
          ],
          properties: {
            index: { type: 'integer', description: '对应 mediaDetails 数组索引（0-based）' },
            mode: {
              type: 'string',
              enum: ['describe', 'ocr', 'custom'],
            },
            promptId: { type: 'string' },
            provider: { type: 'string', description: '实际使用的 provider' },
            model: { type: 'string', description: '实际使用的模型 slug' },
            description: { type: 'string', description: 'describe/custom 模式：看图说话描述' },
            originalText: { type: 'string', description: 'ocr 模式：图片原文' },
            translatedText: { type: 'string', description: 'ocr 模式：简体中文翻译' },
            status: {
              type: 'string',
              enum: ['done', 'error'],
            },
            error: { type: 'string', description: 'status=error 时' },
            createdAt: { type: 'integer', description: 'epoch ms' },
          },
        },
        EnrichedTweet: {
          type: 'object',
          description: 'enrich 后的推文（@chilfish/tweet EnrichedTweet + app 扩展字段），字段类型与媒体验证为 open schema。',
          required: [
            'lang',
            'created_at',
            'entities',
            'id',
            'text',
            'user',
            'url',
          ],
          properties: {
            __typename: {
              type: 'string',
              enum: ['Tweet'],
            },
            lang: { type: 'string', description: '语言代码，如 en/ja' },
            created_at: { type: 'string', format: 'date-time', description: 'ISO 8601' },
            id: { type: 'string', description: '推文唯一 ID' },
            text: { type: 'string' },
            url: { type: 'string', format: 'uri', description: '推文完整 URL' },
            user: { $ref: '#/components/schemas/TweetUser' },
            entities: {
              type: 'array',
              items: { $ref: '#/components/schemas/Entity' },
            },
            autoTranslationEntities: {
              type: 'array',
              items: { $ref: '#/components/schemas/Entity' },
              description: '旧版自动翻译实体',
            },
            visionInfo: {
              type: 'array',
              items: { $ref: '#/components/schemas/AIVisionInfo' },
              description: 'AI 视觉描述结果',
            },
            quotedTweetId: { type: 'string', description: '引用推文 ID' },
            quotedTweet: { $ref: '#/components/schemas/EnrichedTweet', description: '引用推文（递归）' },
            card: { type: 'object', description: '预览卡片（LinkPreviewCard）' },
            poll: { type: 'object', description: '投票（TweetPoll，见 app/types/poll.ts；仅投票推文有）' },
            space: { type: 'object', description: 'X Space 卡片（SpaceDetails，见 app/types/space.ts；仅 Space 推文有）' },
            article: { $ref: '#/components/schemas/TweetArticle', description: 'X 长文卡片与块文档（app/types/article.ts；仅文章推文有）' },
            comments: {
              type: 'array',
              items: { $ref: '#/components/schemas/EnrichedTweet' },
              description: '内联评论线程',
            },
            in_reply_to_status_id_str: { type: 'string' },
            mediaDetails: {
              type: 'array',
              items: { type: 'object', description: '媒体详情（图片/视频，见 app/types/media.ts）' },
            },
            possibly_sensitive: { type: 'boolean' },
          },
          additionalProperties: true,
        },
        // ── X Article 相关 ───────────────────────────────────
        TweetArticle: {
          type: 'object',
          description: 'X 长文（Article）数据（app/types/article.ts TweetArticle），挂在 EnrichedTweet.article',
          required: ['id', 'url', 'title', 'format'],
          properties: {
            id: { type: 'string', description: '文章 rest_id（与推文 id 不同）' },
            url: { type: 'string', format: 'uri', description: '文章永久链接' },
            title: { type: 'string' },
            previewText: { type: 'string', description: '摘要' },
            plainText: { type: 'string', description: '纯文本全文（content_state 缺失时的兜底）' },
            format: {
              type: 'string',
              enum: ['rich', 'plain'],
              description: 'rich 表示 blocks 可用；plain 仅纯文本',
            },
            coverImage: { $ref: '#/components/schemas/ArticleMedia' },
            publishedAt: { type: 'integer', description: '首次发布时间（epoch ms）' },
            blocks: {
              type: 'array',
              items: { $ref: '#/components/schemas/ArticleBlock' },
              description: '块文档（format=rich 时存在）',
            },
          },
          additionalProperties: true,
        },
        ArticleMedia: {
          type: 'object',
          description: '文章内嵌媒体（图片）',
          required: ['id', 'url'],
          properties: {
            id: { type: 'string' },
            url: { type: 'string', format: 'uri' },
            width: { type: 'integer' },
            height: { type: 'integer' },
            alt: { type: 'string' },
          },
        },
        ArticleBlock: {
          type: 'object',
          description: '文章块（Draft.js block 语义化，app/types/article.ts ArticleBlock）。type 判别：段落类带 runs；markdown 带 text；image 带 media；embed-tweet 带 tweetId。',
          required: ['key', 'type'],
          properties: {
            key: { type: 'string', description: '稳定块 ID（按块翻译与渲染对齐用）' },
            type: {
              type: 'string',
              enum: [
                'paragraph',
                'heading',
                'list-item',
                'quote',
                'markdown',
                'divider',
                'image',
                'embed-tweet',
                'link',
                'unknown',
              ],
            },
            runs: {
              type: 'array',
              description: '段落的行内片段（文本 / link / mention / hashtag，带样式）',
              items: {
                type: 'object',
                properties: {
                  type: {
                    type: 'string',
                    enum: ['text', 'link', 'mention', 'hashtag'],
                  },
                  text: { type: 'string' },
                  url: { type: 'string', description: 'type=link' },
                  href: { type: 'string', description: 'type=mention / hashtag' },
                  styles: {
                    type: 'array',
                    items: {
                      type: 'string',
                      enum: ['bold', 'italic', 'strikethrough'],
                    },
                  },
                },
              },
            },
            level: {
              type: 'integer',
              enum: [1, 2, 3],
              description: 'heading 级别',
            },
            ordered: { type: 'boolean', description: 'list-item 是否有序' },
            text: { type: 'string', description: 'markdown 块的原始 GFM' },
            media: { $ref: '#/components/schemas/ArticleMedia', description: 'image 块' },
            caption: { type: 'string', description: 'image 块说明' },
            tweetId: { type: 'string', description: 'embed-tweet 块的推文 id' },
            url: { type: 'string', description: 'link 块 URL' },
          },
          additionalProperties: true,
        },
        ArticleTranslation: {
          type: 'object',
          description: '文章按块译文（app/lib/article/translate.ts ArticleTranslation）：title + 块 key → 译文',
          properties: {
            title: { type: 'string' },
            blocks: {
              type: 'object',
              additionalProperties: { type: 'string' },
              description: '块 key → 译文（link / mention / hashtag 以 <<__LINK_n__>> 占位符锚定）',
            },
          },
        },
        // ── Instagram 相关 ───────────────────────────────────
        IGAudio: {
          type: 'object',
          description: 'IG 帖子附带音频/音乐信息（app/types/ins.ts IGAudio）',
          properties: {
            title: { type: 'string' },
            subtitle: { type: 'string' },
            artist: { type: 'string' },
            duration: { type: 'number' },
            cover_artwork_uri: { type: 'string', format: 'uri' },
            cover_artwork_thumbnail_uri: { type: 'string', format: 'uri' },
            has_lyrics: { type: 'boolean' },
            is_explicit: { type: 'boolean' },
          },
        },
        IGMedia: {
          type: 'object',
          description: 'IG 媒体项（app/types/ins.ts IGMedia）',
          required: [
            'num',
            'media_id',
            'display_url',
            'width',
            'height',
            'type',
          ],
          properties: {
            num: { type: 'integer', description: '帖内序号' },
            media_id: { type: 'string' },
            shortcode: { type: 'string', description: '媒体级短码' },
            display_url: { type: 'string', format: 'uri' },
            video_url: {
              type: ['string', 'null'],
              format: 'uri',
              description: '视频 CDN URL（图片为 null）',
            },
            width: { type: 'integer' },
            height: { type: 'integer' },
            width_original: { type: 'integer' },
            height_original: { type: 'integer' },
            type: {
              type: 'string',
              enum: ['photo', 'video'],
            },
            tagged_users: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  id: { type: 'string' },
                  username: { type: 'string' },
                  full_name: { type: 'string' },
                },
              },
            },
          },
        },
        IGPost: {
          type: 'object',
          description: 'IG 帖子标准化结构（app/types/ins.ts IGPost）',
          required: [
            'id',
            'post_id',
            'url',
            'username',
            'fullname',
            'description',
            'likes',
            'type',
            'media',
          ],
          properties: {
            id: { type: 'string', description: 'URL shortcode，路由主键' },
            post_id: { type: 'string', description: '帖子数字 ID' },
            url: { type: 'string', format: 'uri' },
            username: { type: 'string' },
            fullname: { type: 'string' },
            description: { type: 'string', description: 'caption，翻译目标文本' },
            tags: {
              type: 'array',
              items: { type: 'string' },
              description: '#hashtag 列表',
            },
            likes: { type: 'integer' },
            type: {
              type: 'string',
              enum: ['post', 'reel', 'story', 'highlight'],
            },
            media: {
              type: 'array',
              items: { $ref: '#/components/schemas/IGMedia' },
            },
            avatar_url: { type: 'string', format: 'uri' },
            created_at: { type: 'string', format: 'date-time', description: 'ISO 字符串' },
            location_name: { type: 'string' },
            coauthors: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  username: { type: 'string' },
                  fullname: { type: 'string' },
                  avatar_url: { type: 'string', format: 'uri' },
                },
              },
            },
            verified: { type: 'boolean' },
            audio: { $ref: '#/components/schemas/IGAudio' },
            captionTranslation: { type: 'string', description: 'AI / 手动翻译后的 caption' },
          },
        },
        // ── User 相关 ────────────────────────────────────────
        RawUser: {
          type: 'object',
          description: '用户资料（@chilfish/tweet/internals UserData）',
          required: [
            'createdAt',
            'followersCount',
            'followingsCount',
            'fullName',
            'id',
            'isVerified',
            'likeCount',
            'pinnedTweets',
            'profileImage',
            'statusesCount',
            'userName',
          ],
          properties: {
            createdAt: { type: 'string', description: '账号创建时间' },
            description: { type: 'string', description: '用户简介' },
            followersCount: { type: 'integer' },
            followingsCount: { type: 'integer' },
            fullName: { type: 'string' },
            id: { type: 'string', description: 'rest id' },
            isFollowed: { type: 'boolean', description: '仅登录态可得' },
            isFollowing: { type: 'boolean', description: '仅登录态可得' },
            isVerified: { type: 'boolean' },
            likeCount: { type: 'integer' },
            location: { type: 'string' },
            pinnedTweets: {
              type: 'array',
              items: { type: 'string' },
              description: '置顶推文 ID 列表',
            },
            profileBanner: { type: 'string', description: '封面图 URL' },
            profileImage: { type: 'string', format: 'uri' },
            statusesCount: { type: 'integer' },
            userName: { type: 'string', description: 'screen_name' },
          },
        },
        RepliesResponse: {
          type: 'object',
          required: ['tweets', 'nextCursor'],
          properties: {
            tweets: {
              type: 'array',
              items: { $ref: '#/components/schemas/EnrichedTweet' },
            },
            nextCursor: {
              type: ['string', 'null'],
            },
          },
        },
        SearchResponse: {
          type: 'object',
          required: ['tweets', 'nextCursor'],
          properties: {
            tweets: {
              type: 'array',
              items: { $ref: '#/components/schemas/EnrichedTweet' },
            },
            nextCursor: {
              type: ['string', 'null'],
            },
          },
        },
      },
    },
  }
}

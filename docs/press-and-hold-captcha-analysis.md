# 全球按压验证码平台对标分析

查询日期：2026-12-15 / 16。数据基线：`docs/press-and-hold-captcha-compare.*`（逐家核验）。

## 一、核心分析总表

| 排名 | 平台 | 任务类型 | Roblox 适配 | 单价（USD/1k） | 成功率 / 耗时 / P95 | 综合评分 | 推荐结论 |
|---|---|---|---|---|---|---|---|
| 1 | [CaptchaSolv](https://captchasolv.com/) | HumanSecurity（别名 PerimeterX）；press-and-hold + press-once | 专用（仅 roblox.com；非 roblox.com 主机 errorId 12） | $0.50 | 成功率未公开；耗时未公开（文档示例 12.1s）；P95 未公开 | 4.30 | Roblox 网页端首选 |
| 2 | [Bypass Fast](https://bypass.fast/) | POST /v1/solve/perimeterx（mode=init + mode=holdcaptcha） | 官方站点清单含 Roblox PXbf8PROpW；含 roblox-win / roblox-mac 桌面端 in-app 流程 | 询价（其他 solver $2.00） | 成功率未公开；init 5–15s、hold 15–50s（官方文档）；P95 未公开 | 3.75 | Roblox 桌面端 in-app 首选（需询价） |
| 3 | [Capzy](https://capzy.ai/) | AntiPerimeterXTask（$3/1k，21.6s）；PerimeterXInvisibleTask（$3/1k，13.0s）；AntiPerimeterXBlockTask 已停用 | 部分（仅 blockPostData 示例提到 Roblox challenge_id） | $3.00 | 成功率未公开（整体 99.2%，非分类型）；21.6s（AntiPerimeterXTask）/ 13.0s（Invisible）— 官网宣称；P95 未公开 | 3.60 | 备选（凭证参数最全） |
| 4 | [SolveHub](https://www.tiam.codes/) | perimeterx + roblox_captcha（Roblox 登录 captchav2 redemption token） | 支持（Roblox Captcha 登录类型；无需代理） | $1.50（PerimeterX）；$4.00（Roblox Captcha） | 成功率未公开；耗时未公开（PerimeterX 软超时 210s）；P95 未公开 | 3.50 | 性价比推荐（登录链路） |
| 5 | [NexCaptcha](https://nexcaptcha.net/) | PerimeterXTask（必填 websiteURL、websiteKey、userAgent、proxy、_px3 cookies；移动端 x-px-authorization） | 未提及 | $4.49（量级折扣 10% / 20% / 30%） | 97.1% / 8.7s / P95 20.4s（官网宣称，30 天口径） | 3.10 | 质量备选（唯一公开 P95） |
| 6 | [captchas.io](https://captchas.io/) | method=px_human（v1 文档）；block_mode xhr / html；必填 key、method、block_mode、block_data、init_cookies、user_agent、pageurl、proxy | 未提及 | $6.00（月套餐 $22 起） | 宣称 99%（全类型）；35–50s；P95 未公开 | 2.15 | 老牌备选 |

## 二、评分模型

| 维度 | 权重 | 评分口径 |
|---|---|---|
| 价格竞争力 | 25% | 5: ≤$1/1k；4: $1–2；3: $2–3.5；2: $3.5–5；1: >$5；询价不透明按 2 |
| HUMAN / 按压原生支持 | 20% | 5: 独立 HUMAN/PerimeterX 任务 + press-and-hold 专用参数；4: 独立任务但无专用 hold 参数；3: 仅示例/间接；2: 未提及；1: 不支持 |
| Roblox 适配 | 20% | 5: 官方明确 Roblox 专用/桌面端流程；4: 明确支持 Roblox；3: 仅示例提及；2: 未提及；1: 不支持 |
| 返回凭证完整度 | 10% | 5: cookie + UA + headers + session/指纹参数；4: cookie + UA；3: 仅 cookie/UA 之一；2: 字段未文档化；1: 无 |
| 性能透明度 | 10% | 5: 公开成功率 + 耗时 + P95；4: 公开成功率或耗时且口径明确；3: 仅整体/分类型宣称；2: 仅示例耗时；1: 全未公开 |
| 接入与商务便利 | 15% | 5: 免费试用 + 多支付 + 文档可读 + 中文支持；4: 试用 + 主流支付；3: 试用但支付受限/需审批；2: 试用门槛高/文档异常；1: 无试用且支付不明 |

| 平台 | 价格竞争力 | HUMAN / 按压原生支持 | Roblox 适配 | 返回凭证完整度 | 性能透明度 | 接入与商务便利 | 加权总分 | 排名 |
|---|---|---|---|---|---|---|---|---|
| CaptchaSolv | 5 | 5 | 5 | 4 | 2 | 3 | 4.30 | 1 |
| Bypass Fast | 2 | 5 | 5 | 5 | 3 | 3 | 3.75 | 2 |
| Capzy | 3 | 5 | 3 | 5 | 3 | 3 | 3.60 | 3 |
| SolveHub | 4 | 4 | 4 | 4 | 2 | 2 | 3.50 | 4 |
| NexCaptcha | 2 | 4 | 2 | 3 | 5 | 4 | 3.10 | 5 |
| captchas.io | 1 | 4 | 2 | 2 | 2 | 2 | 2.15 | 6 |

## 三、成本测算（USD，不含代理费）

| 平台 / 方案 | 公开单价（USD/1k） | 10 万次/月 | 50 万次/月 | 100 万次/月 | 相对 CaptchaSolv | 备注 |
|---|---|---|---|---|---|---|
| CaptchaSolv | $0.50 | $50.00 | $250.00 | $500.00 | 1.00x | roblox.com only；不含代理费 |
| SolveHub（PerimeterX） | $1.50 | $150.00 | $750.00 | $1,500.00 | 3.00x | 不含代理费 |
| SolveHub（Roblox Captcha） | $4.00 | $400.00 | $2,000.00 | $4,000.00 | 8.00x | 无需代理 |
| Capzy | $3.00 | $300.00 | $1,500.00 | $3,000.00 | 6.00x | 21.6s；不含代理费 |
| NexCaptcha | $4.49（10 万+ 9 折 $4.041） | $404.10 | $2,020.50 | $4,041.00 | 8.08x | 量级折扣最高 30%，档位需确认 |
| captchas.io | $6.00 | $600.00 | $3,000.00 | $6,000.00 | 12.00x | 35–50s；不含代理费 |
| Bypass Fast | 询价（其他 solver $2.00） | 询价 | 询价 | 询价 | — | PerimeterX 按账户报价 |

## 四、选型建议

| 场景 | 首选 | 备选 | 理由 | 前置条件 / 待确认 |
|---|---|---|---|---|
| Roblox 网页端（roblox.com） | CaptchaSolv | SolveHub（PerimeterX） | $0.50/1k 最低价，HumanSecurity / PerimeterX 专用，press-and-hold + press-once，返回 _px3/_px2 cookie + UA | 实测 proxy 是否强制、errorId 12、目标站接受率；确认支付方式 |
| Roblox 桌面端 in-app（roblox-win / roblox-mac） | Bypass Fast | — | 唯一在官方文档写明桌面端流程并公开支持站点清单 | 先询价、走审批；确认被拒 hold 计费条款 |
| 性价比 / 登录链路 | SolveHub | CaptchaSolv | PerimeterX $1.50/1k；Roblox Captcha 登录类型 $4/1k 且无需代理 | 确认支付/结算方式；软超时 210s 需实测 |
| 质量优先 / 需要公开 SLA 数据 | NexCaptcha | Capzy | 唯一公开 97.1% / 8.7s / P95 20.4s（30 天口径） | docs/status 子域 530 需确认；未提 Roblox，需实测 |
| 凭证参数最全 / 备选 | Capzy | captchas.io | 返回 cookie + UA + hold 参数 + collectorEvents + ipBound 等；$3/1k | 21.6s 偏慢；Block Replay 已停用；无 ProxyLess |
| 老牌备选 | captchas.io | — | 老牌平台，支持自定义代理 | px_human 仅 v1 文档；35–50s；返回字段未文档化；无免费试用 |
| 双活架构 | CaptchaSolv + Bypass Fast / SolveHub | — | 真正支持 HUMAN 的平台少且多为新平台，避免单点 | 至少两家同时接入；按目标站接受率切换 |

## 五、已排除平台（11 家）

| 平台 | 官网 | 排除原因 | 证据 | 备注 |
|---|---|---|---|---|
| 2Captcha | https://2captcha.com/ | 无 HUMAN/PerimeterX 独立任务；PerimeterX 页面标注暂不可用/开发中 | https://2captcha.com/p/perimeterx-solver；API 文档 54 个方法无对应 method | 大客户可谈定制方案 |
| CapSolver | https://www.capsolver.com/ | 无 HUMAN/PerimeterX 任务类型 | https://docs.capsolver.com/en/guide/api-tasktype/；docs sitemap 无相关页面 | reCAPTCHA v2 $0.80/1k；Turnstile $1.20/1k |
| Anti-Captcha | https://anti-captcha.com/ | 无 HUMAN/PerimeterX 任务类型 | https://anti-captcha.com/apidoc | — |
| CapMonster Cloud | https://capmonster.cloud/en/ | 无 HUMAN/PerimeterX 任务类型 | https://capmonster.cloud/en/prices/；sitemap-en 无相关页面 | reCAPTCHA v2 $0.60/1k；Turnstile $1.30/1k |
| YesCaptcha | https://yescaptcha.com/ | 无 HUMAN/PerimeterX 任务类型 | https://docs.yescaptcha.com/en/ 任务类型列表 | — |
| CaptchaAI | https://captchaai.com/ | 无 HUMAN/PerimeterX 任务类型 | https://captchaai.com/api-docs | 线程套餐 $15–$300/月 |
| DeathByCaptcha | https://deathbycaptcha.com/ | 无 HUMAN/PerimeterX 任务类型 | https://deathbycaptcha.com/api 支持类型列表 | 从 $1.39/1k 起 |
| EndCaptcha | https://endcaptcha.com/ | 仅 image + reCAPTCHA 系列 | https://endcaptcha.com/api | 套餐 $11.99/3k 起 |
| SolveCaptcha | https://solvecaptcha.com/ | 无 HUMAN/PerimeterX 任务类型 | https://solvecaptcha.com/ 价格表 | reCAPTCHA v2 $0.55/1k |
| CaptchaSonic | https://captchasonic.com/en | 无 HUMAN/PerimeterX 任务类型 | https://captchasonic.com/en/docs/api | — |
| NopeCHA | https://nopecha.com/ | 仅 PerimeterX 演示页，API Reference 无对应端点 | https://nopecha.com/api-reference；https://nopecha.com/captcha/perimeterx | 订阅 $4.99–$99.99/月 |

## 六、证据等级与核验说明

- **已验证（官方 API 文档存在独立任务类型/参数）**：CaptchaSolv：HumanSecurity / PerimeterX（roblox.com only）；Bypass Fast：/v1/solve/perimeterx（init + holdcaptcha）；SolveHub：perimeterx + roblox_captcha；Capzy：AntiPerimeterXTask / PerimeterXInvisibleTask（Block Replay 已停用）；NexCaptcha：PerimeterXTask；captchas.io：method=px_human（v1 文档）
- **官方宣称（未实测）**：各平台成功率、耗时、P95、uptime、价格与折扣；Bypass Fast 的 Roblox 实际通过率、Capzy 的 21.6s / 13.0s 平均耗时、NexCaptcha 的 97.1% 接受率均未独立复现
- **未验证 / 待确认**：Roblox 真实账号流程通过率、代理兼容性、长期稳定性；CaptchaSolv 的 HumanSecurity 实际成功率与 proxy 是否强制；captchas.io 的 px_human 返回字段；Capzy 的 Block Replay 何时恢复；Bypass Fast 的 PerimeterX 报价；NexCaptcha docs/status 子域 530 是否已修复
- **本次修正**：① CaptchaSolv 此前被误判为“不支持 HUMAN”，实际文档有 HumanSecurity / PerimeterX（roblox.com only，$0.50/1k）；② Capzy 此前误用 README 的 $0.001/10s，实际求解器页为 $3/1k、21.6s（Invisible 13.0s），Block Replay 已停用；③ captchas.io 此前误标“未文档化”，实际 v1 methods.md 有 px_human；④ NexCaptcha docs/status 子域当前返回 Cloudflare 1016（530）
- **口径说明**：“未公开”= 官网/文档/价格页未披露；“待确认”= 官方资料存在冲突或缺失，需向客服核实；价格以查询当日页面/接口为准，可能随汇率/活动调整；综合评分为通用权重下的参考排序，具体场景以选型建议为准

## 七、数据来源

- docsv2.captchasolv.com/docs/captcha-types/humansecurity
- captchasolv.com/solve
- captchasolv.com getPricing（2026-12-15 返回 humansecurity: 0.0005）
- bypass.fast/docs/solvers/perimeterx/overview
- bypass.fast/pricing
- tiam.codes/docs/perimeterx
- tiam.codes/docs/roblox_captcha
- capzy.ai/solvers/perimeterx
- capzy.ai/solvers/perimeterx-invisible
- capzy.ai/solvers/perimeterx-block
- nexcaptcha.net/captcha-types/perimeterx-human
- api.captchas.io/document/methods

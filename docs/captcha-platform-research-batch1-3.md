# 验证码平台逐家核查（第1–3批）
核查日期：2026-12-16。价格与规则以官网/官方文档为准；未公开项已标注。
## 一、开发文档可抓取性
| 平台 | 文档地址 | 抓取结果 | 说明 |
|---|---|---|---|
| YesCaptcha | https://docs.yescaptcha.com/en/ | ✅ 可抓取 | 静态文档，任务/计费/端点/FAQ 全可读 |
| CapSolver | https://docs.capsolver.com/en/ | ✅ 可抓取 | 任务页/价格页可读 |
| CapMonster Cloud | https://docs.capmonster.cloud/ | ⚠️ 403 | Cloudflare 人机验证；官方 GitHub 源可抓取 |
| 2Captcha | https://2captcha.com/api-docs | ✅ 可抓取 | 方法页可读；价格有实时 JSON 接口 |
| Anti-Captcha | https://anti-captcha.com/apidoc | ✅ 可抓取 | 任务页/文章可读 |
| 超级鹰 | https://www.chaojiying.com/api-5.html | ✅ 可抓取 | 文档/价格/类型页可读 |
| 图鉴 | http://www.ttshitu.com/docs/index.html | ✅ 可抓取（http） | https 连接异常；http 正常 |
| 云码 | https://www.jfbym.com/demo.html | ✅ 可抓取 | 文档/价格页可读 |
| EzCaptcha | https://ezcaptcha.atlassian.net/wiki/spaces/IS/pages/7045121/ | ✅ 可抓取 | Confluence 页面可读 |
| NextCaptcha | https://nextcaptcha.com/en/apidocs | ✅ 可抓取 | 文档/价格页可读 |

## 二、平台基础与商务
### 第1批｜YesCaptcha
- 官网：https://www.yescaptcha.com/
- 文档：https://docs.yescaptcha.com/en/
- 价格页：https://docs.yescaptcha.com/en/tasks/
- 主体：YesCaptcha（文档未列公司主体）
- 充值/结算：微信支付、支付宝、PayPal、Cryptomus 加密货币（BTC/ETH/USDT 等）、银行转账（联系客服人工入账）
- 最低充值：未公开（VIP1 门槛 ¥10）
- 免费测试：未公开（无公开免费额度说明）
- 中文支持：工单、邮件、微信 @yescaptcha_official、Telegram @yescaptcha_official2、WhatsApp、LINE；9:00–21:00 UTC+8
- 月 $500+ 折扣：累计充值 VIP1–VIP10：¥500 8%、¥1,000 10%、¥2,000 15%、¥3,000 20%、¥6,000 25%、¥12,000 30%、¥24,000 35%、¥48,000 40%（按累计充值，非月消费）
- 大陆直连：有中国大陆专用端点 cn.yescaptcha.com；全球 api.yescaptcha.com
- 并发/QPS：按账号+任务类型限制并发；默认值未公开；超限返回 ERROR_THREADS_MAXIMUM；过载时消耗最高账号该类型限额临时减半 10 分钟
- 计费/退款：异步任务创建时扣点，失败/超时自动退；同步任务返回时扣；参数错误/余额不足/并发超限不扣；5 类图像识别 1 小时内可报错、约 24h 结算退；token 被目标站拒绝不退
- 结论：通用 token 备选；P0 滑块/图标点选/文字点选无对应 TaskType，不能作为 P0 主力；适合 reCAPTCHA/hCaptcha/Turnstile/AWS WAF/图像 OCR

### 第1批｜CapSolver
- 官网：https://www.capsolver.com/
- 文档：https://docs.capsolver.com/en/
- 价格页：https://docs.capsolver.com/en/pricing/
- 主体：CapSolver（官网未列公司主体）
- 充值/结算：PayPro（信用卡/PayPal/支付宝/微信支付）、PayPal、支付宝、Stripe、Crypto（Cryptomus/Heleket/NowPayments：BTC/ETH/USDT/USDC/SOL/LTC/TRON）
- 最低充值：未公开
- 免费测试：有 Get Free Trial 入口，额度未公开
- 中文支持：邮件 support@capsolver.com / lola@capsolver.com；无公开微信/TG
- 月 $500+ 折扣：套餐 Market + 推荐/开发者分成；公开阶梯未列
- 大陆直连：未声明大陆直连（api.capsolver.com）
- 并发/QPS：官网称 High concurrency support，未给数值
- 计费/退款：预充值；官网称 only pay for successful solves，未识别不扣；超时 120s；过期套餐不退；退款需先联系客服
- 结论：P0 滑块/图标点选主力候选（GeeTest + VisionEngine + DataDome slider）；文字点选/手势/二维码/3D/轨迹/长按无

### 第1批｜CapMonster Cloud
- 官网：https://capmonster.cloud/
- 文档：https://docs.capmonster.cloud/（Cloudflare 403；GitHub 源：CapMonsterCloud/capmonster-captcha-solver-docs）
- 价格页：https://capmonster.cloud/en/prices/
- 主体：CapMonster Cloud / ZennoLab
- 充值/结算：银行卡、加密货币及其他主流方式（官网未逐项列全）
- 最低充值：未公开
- 免费测试：$0.1 测试余额（联系支持申请）；ZennoPoster 用户 5,000 免费题
- 中文支持：邮件 support@capmonster.cloud、helpdesk.zennolab.com、Telegram；无公开微信
- 月 $500+ 折扣：近 30 天消费 $500 5%、$1,000 10%、$10,000 15%（充值返利，30 天滚动）
- 大陆直连：未声明大陆直连（api.capmonster.cloud；ru.api.capmonster.cloud 备用）
- 并发/QPS：官网称高负载稳定，未给数值
- 计费/退款：成功才扣；3 天内可申请退款；过期套餐未说明
- 结论：P0 图标/文字点选 + 国内厂商（Yidun/GeeTest/Tencent）主力候选；手势/二维码/长按无

### 第1批｜2Captcha
- 官网：https://2captcha.com/
- 文档：https://2captcha.com/api-docs
- 价格页：https://2captcha.com/pricing（CNY）+ https://2captcha.com/api/v2/customer/prices?currency=usd（USD 实时）
- 主体：ALTWEB LLC FZ（阿联酋迪拜）
- 充值/结算：信用卡（Payment Policy 提及在线卡支付）、BTC/BCH、USDT/USDC TRC20、PayPal Voucher；支付宝/微信未在公开页确认
- 最低充值：未公开
- 免费测试：未公开（无公开免费额度）
- 中文支持：中文界面、support@2captcha.com、工单、Telegram @captchasupport_bot
- 月 $500+ 折扣：未公开（企业支持计划）
- 大陆直连：未声明大陆直连（api.2captcha.com）
- 并发/QPS：未公开账户并发上限；按类型显示每分钟空闲容量；ERROR_NO_SLOT_AVAILABLE 需退避
- 计费/退款：成功才扣；余额退款 30 天内可申请，60 天内不满意可申请；退款 30 天内处理
- 结论：覆盖最广的主力候选（GeeTest/Yidun/Tencent/Grid/Coordinates/Drag/Draw/Rotate/Bounding）；PerimeterX 页面明确不可用/在开发，仅高价定制

### 第1批｜Anti-Captcha
- 官网：https://anti-captcha.com/
- 文档：https://anti-captcha.com/apidoc
- 价格页：https://anti-captcha.com/pricing
- 主体：Anti-Captcha（2007 年起）
- 充值/结算：Visa/Mastercard/Amex/JCB、PayPal、支付宝、微信、BTC/ETH/LTC/USDT/USDC/TRX 等
- 最低充值：未公开
- 免费测试：未公开
- 中文支持：中文界面、HelpBot、工单
- 月 $500+ 折扣：按日量自动折扣，比例未公开
- 大陆直连：未声明大陆直连（api.anti-captcha.com）
- 并发/QPS：官网称 unlimited parallel processing threads；按类型显示每分钟容量 1000/min
- 计费/退款：按任务扣费；失败可用 reportIncorrect* 申诉退款；退款政策页正文 JS 渲染未核实
- 结论：主力候选（reCAPTCHA QR 原生、GeeTest、ImageToCoordinates、AntiGate 定制）；手势仅文章宣称无 TaskType；PerimeterX 无专用任务

### 第2批｜超级鹰
- 官网：https://www.chaojiying.com/
- 文档：https://www.chaojiying.com/api-5.html
- 价格页：https://www.chaojiying.com/price.html
- 主体：超级鹰（冀ICP；河北沧州）
- 充值/结算：对公转账/发票（财务邮箱 caiwu@chaojiying.com）；在线支付方式需登录用户中心确认
- 最低充值：未公开（充值<50 元无赠送）
- 免费测试：关注公众号送 1000 题分（¥1）；永久免费 OCR API 1 次/分钟
- 中文支持：客服微信、QQ、电话、邮箱；7×24
- 月 $500+ 折扣：累计充值 VIP 赠送最高 60%（官网表）
- 大陆直连：是（upload.chaojiying.net）
- 并发/QPS：未公开；HTTP 超时 60s
- 计费/退款：上传成功即扣（err_no=0）；3 分钟内报错返分（不含指令分）
- 结论：降本候选（图像识别/坐标类 P0/P2）；无 token、无轨迹、无长按

### 第2批｜图鉴（ttshitu）
- 官网：http://www.ttshitu.com/（https 连接异常，http 可用）
- 文档：http://www.ttshitu.com/docs/index.html
- 价格页：http://www.ttshitu.com/price.html
- 主体：南京准快信息技术有限公司
- 充值/结算：支付宝、微信、对公转账（1 元=1 积分，1 元起）
- 最低充值：1 元
- 免费测试：注册送 10 次在线测试
- 中文支持：QQ 800186827、电话 18261143860、在线客服；9:00–18:00 UTC+8
- 月 $500+ 折扣：流量包（仅 typeid 1/2/3）最低 0.2 厘/次；其他类型未列
- 大陆直连：是（api.ttshitu.com）
- 并发/QPS：未公开；HTTP 超时 60s
- 计费/退款：按次计费；失败/退款规则未公开
- 结论：降本候选（图像识别/坐标/轨迹/拼图）；无 token、无长按

### 第2批｜云码（jfbym）
- 官网：https://www.jfbym.com/
- 文档：https://www.jfbym.com/demo.html
- 价格页：https://www.jfbym.com/price.html
- 主体：重庆建服宝科技有限公司
- 充值/结算：未公开（控制台在线充值；需登录确认）
- 最低充值：未公开
- 免费测试：关注公众号免费领取测试积分
- 中文支持：电话 19922193247、微信客服、QQ 3395865145、公众号
- 月 $500+ 折扣：未公开（阶梯计费/开发分成 50%）
- 大陆直连：是（api.jfbym.com）
- 并发/QPS：未公开；reCAPTCHA 接口有超时/次数/并发限制
- 计费/退款：按次；失败/退款规则未公开
- 结论：降本候选（滑块/图标/文字点选/旋转/轨迹 + reCAPTCHA/hCaptcha/Turnstile token）；无 GeeTest/Yidun/Tencent、无长按

### 第3批｜EzCaptcha
- 官网：https://www.ez-captcha.com/
- 文档：https://ezcaptcha.atlassian.net/wiki/spaces/IS/pages/7045121/EzCaptcha+API+Docs+English
- 价格页：https://ezcaptcha.atlassian.net/wiki/spaces/IS/pages/7929857/Price
- 主体：BURST LINKER LIMITED
- 充值/结算：Visa/Amex/Mastercard/PayPal/Apple Pay/Google Pay/Alipay/BTC/ETH/Payoneer
- 最低充值：未公开
- 免费测试：新用户 $1 API credits（联系支持）
- 中文支持：文档有中文版；联系页/在线客服；无公开微信/TG
- 月 $500+ 折扣：充值返利（比例未公开）；开发者 5%–20%
- 大陆直连：未声明大陆直连（api.ez-captcha.com / sync.ez-captcha.com）
- 并发/QPS：官网称 enterprise-grade，未给数值
- 计费/退款：预充值；失败是否扣费未公开
- 结论：长按式新增候选（PerimeterX Press&Hold $2/1k）；DataDome slider、reCAPTCHA/FunCaptcha/hCaptcha/Turnstile；P0 文字点选/手势/二维码/3D/轨迹无

### 第3批｜NextCaptcha
- 官网：https://nextcaptcha.com/
- 文档：https://nextcaptcha.com/en/apidocs
- 价格页：https://nextcaptcha.com/price
- 主体：NEXTCAPTCHA
- 充值/结算：主流虚拟货币（crypto）
- 最低充值：未公开
- 免费测试：有免费试用（无需信用卡）
- 中文支持：中文界面；24/7 开发者聊天支持
- 月 $500+ 折扣：需联系定制
- 大陆直连：未声明大陆直连
- 并发/QPS：约 1000 线程，更高可联系
- 计费/退款：成功才扣；失败不扣
- 结论：备选（仅 reCAPTCHA v2/v3/Enterprise/Mobile + Turnstile）；P0/P1/P2 大部分无

## 三、分类型能力与价格（10 类）
| 平台 | 类型 | 支持情况 | TaskType/接口 | 适用厂商/站点 | 返回结果 | 代理/指纹 | 单价 | 计费/退款 | 成功率/耗时/P95 | 证据 | 结论 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| YesCaptcha | 滑块类图像验证 | 不支持 | 无 | 无 | — | 图片/Proxyless；token 类型可自带代理，需同出口 IP | — | 异步失败/超时自动退；token 被拒不退 | 成功率未公开；异步数秒–数十秒，通常约110s，少数类型180–220s | docs.yescaptcha.com/en/tasks/ | 排除 |
| YesCaptcha | 图标点选式验证 | 不支持（ReCaptchaV2Classification 仅 reCAPTCHA 网格，不是 GeeTest/Yidun 图标点选） | ReCaptchaV2Classification | reCAPTCHA v2 | objects 数组（tile 索引） | 图片/Proxyless；token 类型可自带代理，需同出口 IP | $0.90/1k | 异步失败/超时自动退；token 被拒不退 | 成功率未公开；异步数秒–数十秒，通常约110s，少数类型180–220s | docs.yescaptcha.com/en/tasks/recaptcha-classification/ | 排除 |
| YesCaptcha | 文字点选验证 | 不支持（ImageToText 仅 OCR 文本，不是点选坐标） | ImageToTextTask* | 通用 OCR | text | 图片/Proxyless；token 类型可自带代理，需同出口 IP | $0.30–$2.25/1k | 异步失败/超时自动退；token 被拒不退 | 成功率未公开；异步数秒–数十秒，通常约110s，少数类型180–220s | docs.yescaptcha.com/en/tasks/ | 排除 |
| YesCaptcha | 谷歌手势验证 | 未文档化（reCAPTCHA v2/v3 token 可返回 token，但相机手势挑战未说明） | RecaptchaV2/V3Task* | reCAPTCHA | token | 图片/Proxyless；token 类型可自带代理，需同出口 IP | $2.25–$5.25/1k | 异步失败/超时自动退；token 被拒不退 | 成功率未公开；异步数秒–数十秒，通常约110s，少数类型180–220s | docs.yescaptcha.com/en/tasks/ | 需实测 |
| YesCaptcha | 二维码人机验证 | 未文档化（reCAPTCHA token 路线，QR 挑战未说明） | RecaptchaV2/V3Task* | reCAPTCHA | token | 图片/Proxyless；token 类型可自带代理，需同出口 IP | $2.25–$5.25/1k | 异步失败/超时自动退；token 被拒不退 | 成功率未公开；异步数秒–数十秒，通常约110s，少数类型180–220s | docs.yescaptcha.com/en/tasks/ | 需实测 |
| YesCaptcha | 3D混合图文验证 | 不支持 | 无 | 无 | — | 图片/Proxyless；token 类型可自带代理，需同出口 IP | — | 异步失败/超时自动退；token 被拒不退 | 成功率未公开；异步数秒–数十秒，通常约110s，少数类型180–220s | docs.yescaptcha.com/en/tasks/ | 排除 |
| YesCaptcha | 拼图类验证 | 不支持（无拼图类 TaskType；仅 FunCaptcha 图像识别，不是拼图类） | FunCaptchaClassification / FunCaptchaTask* | Arkose FunCaptcha | objects / token | 图片/Proxyless；token 类型可自带代理，需同出口 IP | $0.45/1k（识别）；$4.50–$16.49/1k（token） | 异步失败/超时自动退；token 被拒不退 | 成功率未公开；异步数秒–数十秒，通常约110s，少数类型180–220s | docs.yescaptcha.com/en/tasks/funcaptcha/ | 排除（FunCaptcha 另计） |
| YesCaptcha | 拖拽类图文验证 | 不支持 | 无 | 无 | — | 图片/Proxyless；token 类型可自带代理，需同出口 IP | — | 异步失败/超时自动退；token 被拒不退 | 成功率未公开；异步数秒–数十秒，通常约110s，少数类型180–220s | docs.yescaptcha.com/en/tasks/ | 排除 |
| YesCaptcha | 轨迹绘制验证码 | 不支持 | 无 | 无 | — | 图片/Proxyless；token 类型可自带代理，需同出口 IP | — | 异步失败/超时自动退；token 被拒不退 | 成功率未公开；异步数秒–数十秒，通常约110s，少数类型180–220s | docs.yescaptcha.com/en/tasks/ | 排除 |
| YesCaptcha | 长按式人机验证 | 不支持 | 无 | 无 | — | 图片/Proxyless；token 类型可自带代理，需同出口 IP | — | 异步失败/超时自动退；token 被拒不退 | 成功率未公开；异步数秒–数十秒，通常约110s，少数类型180–220s | docs.yescaptcha.com/en/tasks/ | 排除 |
| CapSolver | 滑块类图像验证 | 支持 | GeeTestTaskProxyLess / VisionEngine / DatadomeSlider | GeeTest v3/v4、DataDome、通用滑块 | GeeTest v3 challenge/validate/seccode/userAgent；v4 captcha_id/captcha_output/gen_time/lot_number/pass_token；VisionEngine distance/points；DataDome token | GeeTest 为 Proxyless；VisionEngine 传图；DataDome 需代理 | GeeTest $1.20/1k；VisionEngine $1.50/1k；DatadomeSlider $2.50/1k | 成功才扣；超时120s；过期套餐不退 | 成功率未公开；GeeTest 3–10s；通用 1–10s | docs.capsolver.com/en/guide/captcha/Geetest/；/recognition/VisionEngine/；/pricing/ | 主力 |
| CapSolver | 图标点选式验证 | 支持 | GeeTestTaskProxyLess | GeeTest v3/v4 | token（challenge/validate/seccode 或 v4 五元组） | GeeTest 为 Proxyless；VisionEngine 传图；DataDome 需代理 | $1.20/1k | 成功才扣；超时120s；过期套餐不退 | 成功率未公开；GeeTest 3–10s；通用 1–10s | docs.capsolver.com/en/guide/captcha/Geetest/ | 主力 |
| CapSolver | 文字点选验证 | 部分（VisionEngine shein 按序选图/rects，非通用文字点选） | VisionEngine（shein） | Shein 等特定站点 | rects | GeeTest 为 Proxyless；VisionEngine 传图；DataDome 需代理 | $1.50/1k | 成功才扣；超时120s；过期套餐不退 | 成功率未公开；GeeTest 3–10s；通用 1–10s | docs.capsolver.com/en/guide/recognition/VisionEngine/ | 需定制/实测 |
| CapSolver | 谷歌手势验证 | 未文档化（reCAPTCHA v2/v3 token 可返回 token，相机手势未说明） | ReCaptchaV2/V3Task* | reCAPTCHA | token | GeeTest 为 Proxyless；VisionEngine 传图；DataDome 需代理 | $0.80–$3.00/1k | 成功才扣；超时120s；过期套餐不退 | 成功率未公开；GeeTest 3–10s；通用 1–10s | docs.capsolver.com/en/pricing/ | 需实测 |
| CapSolver | 二维码人机验证 | 未文档化（reCAPTCHA token 路线） | ReCaptchaV2/V3Task* | reCAPTCHA | token | GeeTest 为 Proxyless；VisionEngine 传图；DataDome 需代理 | $0.80–$3.00/1k | 成功才扣；超时120s；过期套餐不退 | 成功率未公开；GeeTest 3–10s；通用 1–10s | docs.capsolver.com/en/pricing/ | 需实测 |
| CapSolver | 3D混合图文验证 | 不支持 | 无 | 无 | — | GeeTest 为 Proxyless；VisionEngine 传图；DataDome 需代理 | — | 成功才扣；超时120s；过期套餐不退 | 成功率未公开；GeeTest 3–10s；通用 1–10s | docs.capsolver.com/en/pricing/ | 排除 |
| CapSolver | 拼图类验证 | 支持（GeeTest slide 拼图；VisionEngine slider_1） | GeeTestTaskProxyLess / VisionEngine | GeeTest、通用滑块 | token / distance | GeeTest 为 Proxyless；VisionEngine 传图；DataDome 需代理 | $1.20–$1.50/1k | 成功才扣；超时120s；过期套餐不退 | 成功率未公开；GeeTest 3–10s；通用 1–10s | docs.capsolver.com/en/guide/captcha/Geetest/ | 主力/部分 |
| CapSolver | 拖拽类图文验证 | 部分（GeeTest slide 拖动；无通用拖拽 TaskType） | GeeTestTaskProxyLess | GeeTest | token | GeeTest 为 Proxyless；VisionEngine 传图；DataDome 需代理 | $1.20/1k | 成功才扣；超时120s；过期套餐不退 | 成功率未公开；GeeTest 3–10s；通用 1–10s | docs.capsolver.com/en/guide/captcha/Geetest/ | 部分 |
| CapSolver | 轨迹绘制验证码 | 不支持 | 无 | 无 | — | GeeTest 为 Proxyless；VisionEngine 传图；DataDome 需代理 | — | 成功才扣；超时120s；过期套餐不退 | 成功率未公开；GeeTest 3–10s；通用 1–10s | docs.capsolver.com/en/pricing/ | 排除 |
| CapSolver | 长按式人机验证 | 不支持 | 无 | 无 | — | GeeTest 为 Proxyless；VisionEngine 传图；DataDome 需代理 | — | 成功才扣；超时120s；过期套餐不退 | 成功率未公开；GeeTest 3–10s；通用 1–10s | docs.capsolver.com/en/pricing/ | 排除 |
| CapMonster Cloud | 滑块类图像验证 | 支持 | GeeTestTask / YidunTask | GeeTest v3/v4、网易易盾 | GeeTest v3 challenge/validate/seccode；v4 五元组；Yidun token | 内置代理已含在价格；可自带代理；IP 白名单 65.21.190.34；轮换代理需 sticky | GeeTest $1.20/1k；Yidun $1.00/1k | 成功才扣；3 天内可退款 | 见 perf 列；P95 未公开 | capmonster.cloud/en/prices/；GitHub docs/captchas/geetest-task.mdx、yidun-task.mdx | 主力 |
| CapMonster Cloud | 图标点选式验证 | 支持 | GeeTestTask / YidunTask | GeeTest v3（icon）、网易易盾（icon-click） | token | 内置代理已含在价格；可自带代理；IP 白名单 65.21.190.34；轮换代理需 sticky | GeeTest $1.20/1k；Yidun $1.00/1k | 成功才扣；3 天内可退款 | 见 perf 列；P95 未公开 | 同上 | 主力 |
| CapMonster Cloud | 文字点选验证 | 支持 | YidunTask / ComplexImageTask | 网易易盾（picture-click）、ComplexImage 文字找图 | token / objects | 内置代理已含在价格；可自带代理；IP 白名单 65.21.190.34；轮换代理需 sticky | Yidun $1.00/1k；ComplexImage $0.04/1k（reCAPTCHA v2/v2E 图像） | 成功才扣；3 天内可退款 | 见 perf 列；P95 未公开 | capmonster.cloud/en/prices/；GitHub docs/captchas/yidun-task.mdx、recaptcha-click.mdx | 主力/部分 |
| CapMonster Cloud | 谷歌手势验证 | 未文档化（reCAPTCHA token/ComplexImage click，相机手势未说明） | RecaptchaV2/V3Task* / ComplexImageTask | reCAPTCHA | token / objects | 内置代理已含在价格；可自带代理；IP 白名单 65.21.190.34；轮换代理需 sticky | $0.60–$1.50/1k | 成功才扣；3 天内可退款 | 见 perf 列；P95 未公开 | capmonster.cloud/en/prices/ | 需实测 |
| CapMonster Cloud | 二维码人机验证 | 未文档化（reCAPTCHA token 路线） | RecaptchaV2/V3Task* | reCAPTCHA | token | 内置代理已含在价格；可自带代理；IP 白名单 65.21.190.34；轮换代理需 sticky | $0.60–$1.50/1k | 成功才扣；3 天内可退款 | 见 perf 列；P95 未公开 | capmonster.cloud/en/prices/ | 需实测 |
| CapMonster Cloud | 3D混合图文验证 | 部分（Yidun inference/space-inference；ComplexImage rotation/text） | YidunTask / ComplexImageTask | 网易易盾、ComplexImage | token / objects | 内置代理已含在价格；可自带代理；IP 白名单 65.21.190.34；轮换代理需 sticky | Yidun $1.00/1k；ComplexImage $0.04/1k | 成功才扣；3 天内可退款 | 见 perf 列；P95 未公开 | GitHub docs/captchas/yidun-task.mdx、compleximage/* | 部分 |
| CapMonster Cloud | 拼图类验证 | 支持（Yidun jigsaw；GeeTest slide） | YidunTask / GeeTestTask | 网易易盾、GeeTest | token | 内置代理已含在价格；可自带代理；IP 白名单 65.21.190.34；轮换代理需 sticky | Yidun $1.00/1k；GeeTest $1.20/1k | 成功才扣；3 天内可退款 | 见 perf 列；P95 未公开 | GitHub docs/captchas/yidun-task.mdx、geetest-task.mdx | 主力 |
| CapMonster Cloud | 拖拽类图文验证 | 部分（仅 Yidun 拼图滑动轨迹；GeeTest slide） | YidunTask / GeeTestTask | 网易易盾、GeeTest | token | 内置代理已含在价格；可自带代理；IP 白名单 65.21.190.34；轮换代理需 sticky | Yidun $1.00/1k；GeeTest $1.20/1k | 成功才扣；3 天内可退款 | 见 perf 列；P95 未公开 | 同上 | 部分 |
| CapMonster Cloud | 轨迹绘制验证码 | 部分（仅 Yidun jigsaw-slide_trajectory 拼图滑动轨迹，不是通用轨迹绘制） | YidunTask | 网易易盾 | token | 内置代理已含在价格；可自带代理；IP 白名单 65.21.190.34；轮换代理需 sticky | $1.00/1k | 成功才扣；3 天内可退款 | 见 perf 列；P95 未公开 | GitHub docs/captchas/yidun-task.mdx | 部分 |
| CapMonster Cloud | 长按式人机验证 | 不支持 | 无 | 无 | — | 内置代理已含在价格；可自带代理；IP 白名单 65.21.190.34；轮换代理需 sticky | — | 成功才扣；3 天内可退款 | 见 perf 列；P95 未公开 | capmonster.cloud/en/prices/ | 排除 |
| 2Captcha | 滑块类图像验证 | 支持 | GeeTestTaskProxyless/GeeTestTask；DataDomeSliderTask；CoordinatesTask（通用滑块） | GeeTest v3/v4、DataDome、通用滑块 | GeeTest token；DataDome cookie/token；坐标/距离 | Proxyless 与自带代理两套；proxyType http/socks4/socks5；建议同出口 IP | GeeTest $2.99/1k；DataDome $1.45/1k；Coordinates/click $1.20/1k；pricing API 另有 sliderCaptcha $1.20/1k（无独立文档页） | 成功才扣；余额 30/60 天内可申请退款 | 成功率未公开；耗时未公开；P95 未公开 | 2captcha.com/api-docs/geetest；/datadome-slider-captcha；/coordinates | 主力 |
| 2Captcha | 图标点选式验证 | 支持 | GeeTestTask*；YidunTask*；CoordinatesTask | GeeTest、网易易盾、通用图标 | token / 坐标 | Proxyless 与自带代理两套；proxyType http/socks4/socks5；建议同出口 IP | GeeTest $2.99/1k；Yidun $2.99/1k；Coordinates/click $1.20/1k | 成功才扣；余额 30/60 天内可申请退款 | 成功率未公开；耗时未公开；P95 未公开 | 2captcha.com/api-docs/geetest；/yidun-necaptcha；/coordinates | 主力 |
| 2Captcha | 文字点选验证 | 支持 | CoordinatesTask；YidunTask*；GridTask | 通用文字点选、网易易盾、reCAPTCHA/FunCaptcha 网格 | 坐标 / token / tile 索引 | Proxyless 与自带代理两套；proxyType http/socks4/socks5；建议同出口 IP | Coordinates/click $1.20/1k；Yidun $2.99/1k；Grid $1.20/1k | 成功才扣；余额 30/60 天内可申请退款 | 成功率未公开；耗时未公开；P95 未公开 | 2captcha.com/api-docs/coordinates；/yidun-necaptcha；/grid | 主力 |
| 2Captcha | 谷歌手势验证 | 部分（reCAPTCHA v2/v3 token + GridTask；相机手势未文档化） | RecaptchaV2/V3Task*；GridTask | reCAPTCHA | token / tile 索引 | Proxyless 与自带代理两套；proxyType http/socks4/socks5；建议同出口 IP | $1.00–$2.99/1k | 成功才扣；余额 30/60 天内可申请退款 | 成功率未公开；耗时未公开；P95 未公开 | 2captcha.com/api-docs/recaptcha-v2；/recaptcha-grid | 需实测 |
| 2Captcha | 二维码人机验证 | 未文档化（reCAPTCHA token 路线） | RecaptchaV2/V3Task* | reCAPTCHA | token | Proxyless 与自带代理两套；proxyType http/socks4/socks5；建议同出口 IP | $1.00–$2.99/1k | 成功才扣；余额 30/60 天内可申请退款 | 成功率未公开；耗时未公开；P95 未公开 | 2captcha.com/api-docs/recaptcha-v2 | 需实测 |
| 2Captcha | 3D混合图文验证 | 部分（CoordinatesTask/DrawAround/BoundingBox 通用图像；无专用 3D） | CoordinatesTask / DrawAroundTask / BoundingBoxTask | 通用图像 | 坐标 / 轨迹 / 框 | Proxyless 与自带代理两套；proxyType http/socks4/socks5；建议同出口 IP | $1.20/1k 起 | 成功才扣；余额 30/60 天内可申请退款 | 成功率未公开；耗时未公开；P95 未公开 | 2captcha.com/api-docs/coordinates；/draw-around；/bounding-box | 部分 |
| 2Captcha | 拼图类验证 | 支持 | CapyTaskProxyless/CapyTask；GeeTestTask* | Capy Puzzle、GeeTest | token / 坐标 | Proxyless 与自带代理两套；proxyType http/socks4/socks5；建议同出口 IP | Capy $2.99/1k；GeeTest $2.99/1k | 成功才扣；余额 30/60 天内可申请退款 | 成功率未公开；耗时未公开；P95 未公开 | 2captcha.com/api-docs/capy-puzzle-captcha；/geetest | 主力 |
| 2Captcha | 拖拽类图文验证 | 支持 | DragAndDropTask | 通用拖拽 | 坐标 | Proxyless 与自带代理两套；proxyType http/socks4/socks5；建议同出口 IP | $1.20/1k | 成功才扣；余额 30/60 天内可申请退款 | 成功率未公开；耗时未公开；P95 未公开 | 2captcha.com/api-docs/drag-and-drop | 主力 |
| 2Captcha | 轨迹绘制验证码 | 支持 | DrawAroundTask | 通用轨迹绘制 | 轨迹坐标 | Proxyless 与自带代理两套；proxyType http/socks4/socks5；建议同出口 IP | 未单列（pricing API 有 canvasCaptcha $1.20/1k，DrawAroundTask 需后台确认） | 成功才扣；余额 30/60 天内可申请退款 | 成功率未公开；耗时未公开；P95 未公开 | 2captcha.com/api-docs/draw-around | 部分 |
| 2Captcha | 长按式人机验证 | 不支持（PerimeterX 页面明确不可用/在开发；pricing API 列 $2.99 但无文档；高价定制） | 无（PerimeterX 无文档） | HUMAN/PerimeterX | — | Proxyless 与自带代理两套；proxyType http/socks4/socks5；建议同出口 IP | pricing API $2.99/1k（不可用） | 成功才扣；余额 30/60 天内可申请退款 | 成功率未公开；耗时未公开；P95 未公开 | 2captcha.com/p/perimeterx-solver；/api/v2/customer/prices?currency=usd | 排除/定制 |
| Anti-Captcha | 滑块类图像验证 | 支持 | GeeTestTaskProxyless/GeeTestTask；AntiGateTask | GeeTest v3/v4、自定义滑块 | GeeTest 3 tokens/5 values；AntiGate cookies/指纹 | Proxyless 与自带代理两套；AntiGate 仅 HTTPS 代理；ImageToCoordinates 传图 | GeeTest $1.80/1k；Custom $2.00/1k | 按任务扣费；失败可用 reportIncorrect* 申诉退款；退款政策正文未核实 | 成功率未公开；官网标 5s；P95 未公开 | anti-captcha.com/apidoc/task-types/GeeTestTaskProxyless；/AntiGateTask | 主力 |
| Anti-Captcha | 图标点选式验证 | 支持 | GeeTestTask*；ImageToCoordinatesTask | GeeTest、通用图标 | token / 坐标 | Proxyless 与自带代理两套；AntiGate 仅 HTTPS 代理；ImageToCoordinates 传图 | GeeTest $1.80/1k；Coordinates $2.00/1k | 按任务扣费；失败可用 reportIncorrect* 申诉退款；退款政策正文未核实 | 成功率未公开；官网标 5s；P95 未公开 | anti-captcha.com/apidoc/task-types/GeeTestTaskProxyless；/ImageToCoordinatesTask | 主力 |
| Anti-Captcha | 文字点选验证 | 支持 | ImageToCoordinatesTask；AntiGateTask | 通用文字点选 | 坐标（最多 6 组） | Proxyless 与自带代理两套；AntiGate 仅 HTTPS 代理；ImageToCoordinates 传图 | $2.00/1k | 按任务扣费；失败可用 reportIncorrect* 申诉退款；退款政策正文未核实 | 成功率未公开；官网标 5s；P95 未公开 | anti-captcha.com/apidoc/task-types/ImageToCoordinatesTask | 主力 |
| Anti-Captcha | 谷歌手势验证 | 官网文章宣称人工可承接，无独立 TaskType/文档 | 无独立 TaskType（文章称随新挑战加入同一 API） | reCAPTCHA 手势 | — | Proxyless 与自带代理两套；AntiGate 仅 HTTPS 代理；ImageToCoordinates 传图 | 未公开 | 按任务扣费；失败可用 reportIncorrect* 申诉退款；退款政策正文未核实 | 成功率未公开；官网标 5s；P95 未公开 | anti-captcha.com/apidoc/articles/new_recaptcha_hand_gesture_verification_challenge | 需实测/确认 |
| Anti-Captcha | 二维码人机验证 | 支持（reCAPTCHA v2/v3 任务原生支持 QR 挑战；workers 用手机；约 50% worker 初始可解） | RecaptchaV2Task* / RecaptchaV3Task* | reCAPTCHA QR | g-recaptcha-response token | Proxyless 与自带代理两套；AntiGate 仅 HTTPS 代理；ImageToCoordinates 传图 | reCAPTCHA v2 $0.95–$2.00/1k；v3 $1.00–$2.00/1k | 按任务扣费；失败可用 reportIncorrect* 申诉退款；退款政策正文未核实 | 成功率未公开；官网标 5s；P95 未公开 | anti-captcha.com/apidoc/articles/recaptcha_qr_is_natively_supported | 主力/需实测 |
| Anti-Captcha | 3D混合图文验证 | 部分（AntiGateTask 自定义模板；ImageToCoordinates） | AntiGateTask / ImageToCoordinatesTask | 自定义 | cookies/指纹/坐标 | Proxyless 与自带代理两套；AntiGate 仅 HTTPS 代理；ImageToCoordinates 传图 | $2.00/1k | 按任务扣费；失败可用 reportIncorrect* 申诉退款；退款政策正文未核实 | 成功率未公开；官网标 5s；P95 未公开 | anti-captcha.com/apidoc/task-types/AntiGateTask | 部分 |
| Anti-Captcha | 拼图类验证 | 支持（GeeTest slide；AntiGateTask） | GeeTestTask* / AntiGateTask | GeeTest、自定义 | token / cookies | Proxyless 与自带代理两套；AntiGate 仅 HTTPS 代理；ImageToCoordinates 传图 | GeeTest $1.80/1k；Custom $2.00/1k | 按任务扣费；失败可用 reportIncorrect* 申诉退款；退款政策正文未核实 | 成功率未公开；官网标 5s；P95 未公开 | anti-captcha.com/apidoc/task-types/GeeTestTaskProxyless | 主力/部分 |
| Anti-Captcha | 拖拽类图文验证 | 支持（AntiGateTask 自定义） | AntiGateTask | 自定义 | cookies/指纹 | Proxyless 与自带代理两套；AntiGate 仅 HTTPS 代理；ImageToCoordinates 传图 | $2.00/1k | 按任务扣费；失败可用 reportIncorrect* 申诉退款；退款政策正文未核实 | 成功率未公开；官网标 5s；P95 未公开 | anti-captcha.com/apidoc/task-types/AntiGateTask | 部分 |
| Anti-Captcha | 轨迹绘制验证码 | 支持（AntiGateTask 自定义） | AntiGateTask | 自定义 | cookies/指纹 | Proxyless 与自带代理两套；AntiGate 仅 HTTPS 代理；ImageToCoordinates 传图 | $2.00/1k | 按任务扣费；失败可用 reportIncorrect* 申诉退款；退款政策正文未核实 | 成功率未公开；官网标 5s；P95 未公开 | anti-captcha.com/apidoc/task-types/AntiGateTask | 部分 |
| Anti-Captcha | 长按式人机验证 | 无专用 PerimeterX 任务；AntiGateTask 可定制人工流程，需确认 | AntiGateTask（定制） | HUMAN/PerimeterX | cookies/指纹 | Proxyless 与自带代理两套；AntiGate 仅 HTTPS 代理；ImageToCoordinates 传图 | $2.00/1k（定制） | 按任务扣费；失败可用 reportIncorrect* 申诉退款；退款政策正文未核实 | 成功率未公开；官网标 5s；P95 未公开 | anti-captcha.com/apidoc/task-types/AntiGateTask | 需定制 |
| 超级鹰 | 滑块类图像验证 | 支持（图像识别返回坐标/距离） | codetype 9900/9602/9101-9104/9004-9009 | 通用图像滑块/缺口 | pic_str：x,y|x,y | 无需代理（上传图片）；浏览器/指纹由调用方负责 | 9900 8题分/定位+8；9602 36题分；9101 16；9004 40 | 上传成功即扣；3 分钟内报错返分（不含指令分） | 成功率未公开；智能毫秒/人工慢；60s 超时 | chaojiying.com/price.html；/api-99.html；/api-52.html | 降本候选 |
| 超级鹰 | 图标点选式验证 | 支持 | codetype 9901/9902/9101-9104/9004-9009 | 通用图标/图形块 | pic_str：x,y|x,y | 无需代理（上传图片）；浏览器/指纹由调用方负责 | 9901 16；9902 24；9101 16；9004 40 | 上传成功即扣；3 分钟内报错返分（不含指令分） | 成功率未公开；智能毫秒/人工慢；60s 超时 | chaojiying.com/api-99.html；/api-52.html | 降本候选 |
| 超级鹰 | 文字点选验证 | 支持 | codetype 9800/9801/9101-9104/9004-9009 | 通用文字点选 | pic_str：文字,x,y 或 x,y|x,y | 无需代理（上传图片）；浏览器/指纹由调用方负责 | 9800 6/定位最低28；9801 9/定位最低28；9101 16 | 上传成功即扣；3 分钟内报错返分（不含指令分） | 成功率未公开；智能毫秒/人工慢；60s 超时 | chaojiying.com/api-98.html；/api-52.html | 降本候选 |
| 超级鹰 | 谷歌手势验证 | 不支持（无 token/相机手势；仅图像坐标） | 无 | 无 | — | 无需代理（上传图片）；浏览器/指纹由调用方负责 | — | 上传成功即扣；3 分钟内报错返分（不含指令分） | 成功率未公开；智能毫秒/人工慢；60s 超时 | chaojiying.com/price.html | 排除 |
| 超级鹰 | 二维码人机验证 | 不支持 | 无 | 无 | — | 无需代理（上传图片）；浏览器/指纹由调用方负责 | — | 上传成功即扣；3 分钟内报错返分（不含指令分） | 成功率未公开；智能毫秒/人工慢；60s 超时 | chaojiying.com/price.html | 排除 |
| 超级鹰 | 3D混合图文验证 | 部分（9101-9104/9004-9009 通用坐标，需图上有明确提示） | codetype 9101-9104/9004-9009 | 通用图像 | 坐标 | 无需代理（上传图片）；浏览器/指纹由调用方负责 | 9101 16；9004 40 | 上传成功即扣；3 分钟内报错返分（不含指令分） | 成功率未公开；智能毫秒/人工慢；60s 超时 | chaojiying.com/api-52.html | 部分 |
| 超级鹰 | 拼图类验证 | 支持（9602 水平拼图两坐标；9900 图形块） | codetype 9602/9900 | 通用拼图/图形块 | 坐标 | 无需代理（上传图片）；浏览器/指纹由调用方负责 | 9602 36；9900 8/定位+8 | 上传成功即扣；3 分钟内报错返分（不含指令分） | 成功率未公开；智能毫秒/人工慢；60s 超时 | chaojiying.com/price.html；/api-99.html | 降本候选 |
| 超级鹰 | 拖拽类图文验证 | 部分（9900/9602 坐标，需自己拖） | codetype 9900/9602 | 通用 | 坐标 | 无需代理（上传图片）；浏览器/指纹由调用方负责 | 9900 8/定位+8；9602 36 | 上传成功即扣；3 分钟内报错返分（不含指令分） | 成功率未公开；智能毫秒/人工慢；60s 超时 | chaojiying.com/price.html | 部分 |
| 超级鹰 | 轨迹绘制验证码 | 不支持（只返回坐标，不返回轨迹） | 无 | 无 | — | 无需代理（上传图片）；浏览器/指纹由调用方负责 | — | 上传成功即扣；3 分钟内报错返分（不含指令分） | 成功率未公开；智能毫秒/人工慢；60s 超时 | chaojiying.com/price.html | 排除 |
| 超级鹰 | 长按式人机验证 | 不支持 | 无 | 无 | — | 无需代理（上传图片）；浏览器/指纹由调用方负责 | — | 上传成功即扣；3 分钟内报错返分（不含指令分） | 成功率未公开；智能毫秒/人工慢；60s 超时 | chaojiying.com/price.html | 排除 |
| 图鉴（ttshitu） | 滑块类图像验证 | 支持 | typeid 18/33/34/3400（缺口）；1033（拖动拼图） | 通用图像滑块/缺口 | result：X 或 X,Y 或坐标 | 无需代理（上传图片）；浏览器/指纹由调用方负责 | 滑块坐标 1分/次（¥10/1k）；常规 2厘/次（¥2/1k） | 按次计费；失败/退款规则未公开 | 成功率未公开；耗时未公开；60s 超时 | ttshitu.com/docs/index.html；/price.html | 降本候选 |
| 图鉴（ttshitu） | 图标点选式验证 | 支持 | typeid 19/20/21/22/27（点选坐标） | 通用图标/文字点选 | result：坐标 | 无需代理（上传图片）；浏览器/指纹由调用方负责 | 点选 1分/次起（¥10/1k；3坐标 0.016元/次=¥16/1k） | 按次计费；失败/退款规则未公开 | 成功率未公开；耗时未公开；60s 超时 | ttshitu.com/docs/index.html；/price.html | 降本候选 |
| 图鉴（ttshitu） | 文字点选验证 | 支持 | typeid 19/20/21/22/27 + remark | 通用文字点选 | result：坐标 | 无需代理（上传图片）；浏览器/指纹由调用方负责 | 同上 | 按次计费；失败/退款规则未公开 | 成功率未公开；耗时未公开；60s 超时 | ttshitu.com/docs/index.html；/price.html | 降本候选 |
| 图鉴（ttshitu） | 谷歌手势验证 | 不支持（无 token/相机手势） | 无 | 无 | — | 无需代理（上传图片）；浏览器/指纹由调用方负责 | — | 按次计费；失败/退款规则未公开 | 成功率未公开；耗时未公开；60s 超时 | ttshitu.com/docs/index.html | 排除 |
| 图鉴（ttshitu） | 二维码人机验证 | 不支持 | 无 | 无 | — | 无需代理（上传图片）；浏览器/指纹由调用方负责 | — | 按次计费；失败/退款规则未公开 | 成功率未公开；耗时未公开；60s 超时 | ttshitu.com/docs/index.html | 排除 |
| 图鉴（ttshitu） | 3D混合图文验证 | 部分（19-27 通用点选，需 remark 说明） | typeid 19-27 | 通用图像 | 坐标 | 无需代理（上传图片）；浏览器/指纹由调用方负责 | ¥10–¥25/1k | 按次计费；失败/退款规则未公开 | 成功率未公开；耗时未公开；60s 超时 | ttshitu.com/docs/index.html | 部分 |
| 图鉴（ttshitu） | 拼图类验证 | 支持 | typeid 53（拼图）；1033（拖动拼图） | 通用拼图 | result：坐标/角度 | 无需代理（上传图片）；浏览器/指纹由调用方负责 | 拼图 1.6分/次（¥16/1k） | 按次计费；失败/退款规则未公开 | 成功率未公开；耗时未公开；60s 超时 | ttshitu.com/price.html | 降本候选 |
| 图鉴（ttshitu） | 拖拽类图文验证 | 支持 | typeid 1033（拖动拼图） | 通用拖拽拼图 | result：坐标 | 无需代理（上传图片）；浏览器/指纹由调用方负责 | 拼图 1.6分/次（¥16/1k） | 按次计费；失败/退款规则未公开 | 成功率未公开；耗时未公开；60s 超时 | ttshitu.com/price.html | 降本候选 |
| 图鉴（ttshitu） | 轨迹绘制验证码 | 支持 | typeid 48（轨迹类型） | 通用轨迹 | result：轨迹 | 无需代理（上传图片）；浏览器/指纹由调用方负责 | 轨迹 3分/次（¥30/1k） | 按次计费；失败/退款规则未公开 | 成功率未公开；耗时未公开；60s 超时 | ttshitu.com/price.html | 降本候选 |
| 图鉴（ttshitu） | 长按式人机验证 | 不支持 | 无 | 无 | — | 无需代理（上传图片）；浏览器/指纹由调用方负责 | — | 按次计费；失败/退款规则未公开 | 成功率未公开；耗时未公开；60s 超时 | ttshitu.com/price.html | 排除 |
| 云码（jfbym） | 滑块类图像验证 | 支持 | type 20111/22222/20226 | 通用双图/单图滑块 | 距离 px | 图片上传无需代理；reCAPTCHA token 可选 proxy/proxytype | 0.01/0.008/0.01元/次（¥10/¥8/¥10 per 1k） | 按次；失败/退款规则未公开 | 成功率未公开；数英 20ms 内；图片 1–2s | jfbym.com/price.html；/demo.html | 降本候选 |
| 云码（jfbym） | 图标点选式验证 | 支持 | type 319190/30332/30104/30105 | 通用图标/定制图标 | 坐标 | 图片上传无需代理；reCAPTCHA token 可选 proxy/proxytype | 0.01元/次（¥10/1k） | 按次；失败/退款规则未公开 | 成功率未公开；数英 20ms 内；图片 1–2s | jfbym.com/price.html | 降本候选 |
| 云码（jfbym） | 文字点选验证 | 支持 | type 30100/300010/30119/6246/30103/30112/30116 | 通用/定制文字点选 | 坐标 | 图片上传无需代理；reCAPTCHA token 可选 proxy/proxytype | 0.01–0.02元/次（¥10–¥20/1k） | 按次；失败/退款规则未公开 | 成功率未公开；数英 20ms 内；图片 1–2s | jfbym.com/price.html | 降本候选 |
| 云码（jfbym） | 谷歌手势验证 | 未文档化（reCAPTCHA token 40010/40011，相机手势未说明） | type 40010/40011 | reCAPTCHA v2/v3 | token | 图片上传无需代理；reCAPTCHA token 可选 proxy/proxytype | 0.032元/次（¥32/1k） | 按次；失败/退款规则未公开 | 成功率未公开；数英 20ms 内；图片 1–2s | jfbym.com/price.html；/demo.html | 需实测 |
| 云码（jfbym） | 二维码人机验证 | 未文档化（reCAPTCHA token 路线） | type 40010/40011 | reCAPTCHA | token | 图片上传无需代理；reCAPTCHA token 可选 proxy/proxytype | 0.032元/次（¥32/1k） | 按次；失败/退款规则未公开 | 成功率未公开；数英 20ms 内；图片 1–2s | jfbym.com/price.html | 需实测 |
| 云码（jfbym） | 3D混合图文验证 | 部分（空间推理点选 30109/30110/50009/30101） | type 30109/30110/50009/30101 | 通用空间推理 | 坐标 | 图片上传无需代理；reCAPTCHA token 可选 proxy/proxytype | 0.01–0.012元/次（¥10–¥12/1k） | 按次；失败/退款规则未公开 | 成功率未公开；数英 20ms 内；图片 1–2s | jfbym.com/price.html | 部分 |
| 云码（jfbym） | 拼图类验证 | 支持（30108 推理拼图；30221 六宫格点选另计） | type 30108 | 通用拼图 | 坐标/交换 | 图片上传无需代理；reCAPTCHA token 可选 proxy/proxytype | 0.008元/次（¥8/1k） | 按次；失败/退款规则未公开 | 成功率未公开；数英 20ms 内；图片 1–2s | jfbym.com/price.html | 降本候选 |
| 云码（jfbym） | 拖拽类图文验证 | 支持（20111/22222 滑块拖动；30108 交换拼图） | type 20111/22222/30108 | 通用拖拽 | 距离/坐标 | 图片上传无需代理；reCAPTCHA token 可选 proxy/proxytype | ¥8–¥10/1k | 按次；失败/退款规则未公开 | 成功率未公开；数英 20ms 内；图片 1–2s | jfbym.com/price.html | 降本候选/部分 |
| 云码（jfbym） | 轨迹绘制验证码 | 支持 | type 100016/100018/100015 | 通用轨迹/多段轨迹/JD轨迹 | 轨迹 | 图片上传无需代理；reCAPTCHA token 可选 proxy/proxytype | 0.04/0.02/0.02元/次（¥40/¥20/¥20/1k） | 按次；失败/退款规则未公开 | 成功率未公开；数英 20ms 内；图片 1–2s | jfbym.com/price.html | 降本候选 |
| 云码（jfbym） | 长按式人机验证 | 不支持 | 无 | 无 | — | 图片上传无需代理；reCAPTCHA token 可选 proxy/proxytype | — | 按次；失败/退款规则未公开 | 成功率未公开；数英 20ms 内；图片 1–2s | jfbym.com/price.html | 排除 |
| EzCaptcha | 滑块类图像验证 | 支持（DataDome slider） | DataDomeTaskProxyless | DataDome | payload/cookie | Proxyless 内置代理；FunCaptcha 可选代理，轮换需 sticky；中国代理 cn=true | step1 $0.1/k + step2 $0.1/k + step3 $2.5/k（价格页简写 step1 $0.1/k、step2 $2.5/k） | 预充值；失败是否扣费未公开 | 成功率未公开；官网标 <5s（PerimeterX） | ezcaptcha.atlassian.net/wiki/spaces/IS/pages/36372655 | 备选 |
| EzCaptcha | 图标点选式验证 | 部分（仅 reCAPTCHA/FunCaptcha 网格分类，不是 GeeTest/Yidun 图标点选） | ReCaptchaV2Classification / FuncaptchaClassification | reCAPTCHA v2、FunCaptcha | objects 数组 | Proxyless 内置代理；FunCaptcha 可选代理，轮换需 sticky；中国代理 cn=true | $0.5/1k | 预充值；失败是否扣费未公开 | 成功率未公开；官网标 <5s（PerimeterX） | ezcaptcha.atlassian.net/wiki/spaces/IS/pages/921534466；/13598754 | 备选 |
| EzCaptcha | 文字点选验证 | 不支持 | 无 | 无 | — | Proxyless 内置代理；FunCaptcha 可选代理，轮换需 sticky；中国代理 cn=true | — | 预充值；失败是否扣费未公开 | 成功率未公开；官网标 <5s（PerimeterX） | ezcaptcha.atlassian.net/wiki/spaces/IS/pages/7929857 | 排除 |
| EzCaptcha | 谷歌手势验证 | 不支持 | 无 | 无 | — | Proxyless 内置代理；FunCaptcha 可选代理，轮换需 sticky；中国代理 cn=true | — | 预充值；失败是否扣费未公开 | 成功率未公开；官网标 <5s（PerimeterX） | ezcaptcha.atlassian.net/wiki/spaces/IS/pages/7929857 | 排除 |
| EzCaptcha | 二维码人机验证 | 未文档化（reCAPTCHA token 路线） | ReCaptchaV2/V3Task* | reCAPTCHA | token | Proxyless 内置代理；FunCaptcha 可选代理，轮换需 sticky；中国代理 cn=true | $0.6–$1.5/1k | 预充值；失败是否扣费未公开 | 成功率未公开；官网标 <5s（PerimeterX） | ezcaptcha.atlassian.net/wiki/spaces/IS/pages/7929857 | 需实测 |
| EzCaptcha | 3D混合图文验证 | 不支持 | 无 | 无 | — | Proxyless 内置代理；FunCaptcha 可选代理，轮换需 sticky；中国代理 cn=true | — | 预充值；失败是否扣费未公开 | 成功率未公开；官网标 <5s（PerimeterX） | ezcaptcha.atlassian.net/wiki/spaces/IS/pages/7929857 | 排除 |
| EzCaptcha | 拼图类验证 | 不支持 | 无 | 无 | — | Proxyless 内置代理；FunCaptcha 可选代理，轮换需 sticky；中国代理 cn=true | — | 预充值；失败是否扣费未公开 | 成功率未公开；官网标 <5s（PerimeterX） | ezcaptcha.atlassian.net/wiki/spaces/IS/pages/7929857 | 排除 |
| EzCaptcha | 拖拽类图文验证 | 不支持 | 无 | 无 | — | Proxyless 内置代理；FunCaptcha 可选代理，轮换需 sticky；中国代理 cn=true | — | 预充值；失败是否扣费未公开 | 成功率未公开；官网标 <5s（PerimeterX） | ezcaptcha.atlassian.net/wiki/spaces/IS/pages/7929857 | 排除 |
| EzCaptcha | 轨迹绘制验证码 | 不支持 | 无 | 无 | — | Proxyless 内置代理；FunCaptcha 可选代理，轮换需 sticky；中国代理 cn=true | — | 预充值；失败是否扣费未公开 | 成功率未公开；官网标 <5s（PerimeterX） | ezcaptcha.atlassian.net/wiki/spaces/IS/pages/7929857 | 排除 |
| EzCaptcha | 长按式人机验证 | 支持（PerimeterX Press&Hold；PxInvisible 另计） | PerimeterX / PxInvisibleCaptcha | HUMAN/PerimeterX | _px3/_pxvid/_pxde 等 cookie | Proxyless 内置代理；FunCaptcha 可选代理，轮换需 sticky；中国代理 cn=true | Press&Hold $2.0/1k；Invisible $0.5/1k | 预充值；失败是否扣费未公开 | 成功率未公开；官网标 <5s（PerimeterX） | ezcaptcha.atlassian.net/wiki/spaces/IS/pages/616726537 | 长按新增候选 |
| NextCaptcha | 滑块类图像验证 | 不支持 | 无 | 无 | — | Proxyless 与自带代理两套；TurnstileTask 返回 cf_clearance | — | 成功才扣；失败不扣 | 官网标 99%；<3s/<6s/<10s；P95 未公开 | nextcaptcha.com/en/apidocs | 排除 |
| NextCaptcha | 图标点选式验证 | 不支持（仅 token，无 classification） | 无 | 无 | — | Proxyless 与自带代理两套；TurnstileTask 返回 cf_clearance | — | 成功才扣；失败不扣 | 官网标 99%；<3s/<6s/<10s；P95 未公开 | nextcaptcha.com/en/apidocs | 排除 |
| NextCaptcha | 文字点选验证 | 不支持 | 无 | 无 | — | Proxyless 与自带代理两套；TurnstileTask 返回 cf_clearance | — | 成功才扣；失败不扣 | 官网标 99%；<3s/<6s/<10s；P95 未公开 | nextcaptcha.com/en/apidocs | 排除 |
| NextCaptcha | 谷歌手势验证 | 未文档化（reCAPTCHA token 路线） | ReCaptchaV2/V3Task* | reCAPTCHA | token | Proxyless 与自带代理两套；TurnstileTask 返回 cf_clearance | $0.5–$1.0/1k | 成功才扣；失败不扣 | 官网标 99%；<3s/<6s/<10s；P95 未公开 | nextcaptcha.com/price | 需实测 |
| NextCaptcha | 二维码人机验证 | 未文档化（reCAPTCHA token 路线） | ReCaptchaV2/V3Task* | reCAPTCHA | token | Proxyless 与自带代理两套；TurnstileTask 返回 cf_clearance | $0.5–$1.0/1k | 成功才扣；失败不扣 | 官网标 99%；<3s/<6s/<10s；P95 未公开 | nextcaptcha.com/price | 需实测 |
| NextCaptcha | 3D混合图文验证 | 不支持 | 无 | 无 | — | Proxyless 与自带代理两套；TurnstileTask 返回 cf_clearance | — | 成功才扣；失败不扣 | 官网标 99%；<3s/<6s/<10s；P95 未公开 | nextcaptcha.com/en/apidocs | 排除 |
| NextCaptcha | 拼图类验证 | 不支持 | 无 | 无 | — | Proxyless 与自带代理两套；TurnstileTask 返回 cf_clearance | — | 成功才扣；失败不扣 | 官网标 99%；<3s/<6s/<10s；P95 未公开 | nextcaptcha.com/en/apidocs | 排除 |
| NextCaptcha | 拖拽类图文验证 | 不支持 | 无 | 无 | — | Proxyless 与自带代理两套；TurnstileTask 返回 cf_clearance | — | 成功才扣；失败不扣 | 官网标 99%；<3s/<6s/<10s；P95 未公开 | nextcaptcha.com/en/apidocs | 排除 |
| NextCaptcha | 轨迹绘制验证码 | 不支持 | 无 | 无 | — | Proxyless 与自带代理两套；TurnstileTask 返回 cf_clearance | — | 成功才扣；失败不扣 | 官网标 99%；<3s/<6s/<10s；P95 未公开 | nextcaptcha.com/en/apidocs | 排除 |
| NextCaptcha | 长按式人机验证 | 不支持 | 无 | 无 | — | Proxyless 与自带代理两套；TurnstileTask 返回 cf_clearance | — | 成功才扣；失败不扣 | 官网标 99%；<3s/<6s/<10s；P95 未公开 | nextcaptcha.com/en/apidocs | 排除 |

## 四、关键结论
- **P0 滑块/图标点选/文字点选**：CapMonster（Yidun/GeeTest）、2Captcha（GeeTest/Yidun/Coordinates/Grid）、Anti-Captcha（GeeTest/ImageToCoordinates/AntiGate）覆盖最全；CapSolver 强在 GeeTest 滑块/图标点选；YesCaptcha 无 P0 能力。
- **国内厂商（网易易盾/极验/腾讯）**：CapMonster 与 2Captcha 有明确 Yidun/GeeTest/Tencent 任务；Anti-Captcha 有 GeeTest 但无 Yidun/Tencent；CapSolver 有 GeeTest 但无 Yidun/Tencent；YesCaptcha 无。
- **长按式（HUMAN/PerimeterX）**：EzCaptcha 新增 PerimeterX Press&Hold $2.0/1k；2Captcha 页面明确不可用/在开发（pricing API 虽列 $2.99）；Anti-Captcha 无专用任务（AntiGate 可定制）；其余无。
- **谷歌手势/二维码**：Anti-Captcha 明确 QR 原生支持（约 50% worker 初始可解），手势仅文章宣称；其余平台未文档化，需实测。
- **降本**：超级鹰/图鉴/云码按图像坐标计费，单价远低于 token 平台，但需自己完成浏览器点击/拖动/轨迹；适合 P0/P2 图像类降本。
- **文档风险**：CapMonster 文档站 Cloudflare 403（已用官方 GitHub 源核对）；图鉴 https 异常；2Captcha PerimeterX 价格与可用性矛盾；YesCaptcha FunCaptcha token 路线 2026-09-10 起不稳定。

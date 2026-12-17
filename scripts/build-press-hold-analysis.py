#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""生成「全球按压验证码平台对标分析」表格（xlsx / csv / md）。

数据基线：docs/press-and-hold-captcha-compare.*（2026-12-15/16 逐家核验）。
运行：python3 scripts/build-press-hold-analysis.py
"""

import csv
from pathlib import Path

from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "docs"
QUERY_DATE = "2026-12-15 / 16"

# ---------------------------------------------------------------- 数据

DIMENSIONS = [
    ("价格竞争力", 0.25, "5: ≤$1/1k；4: $1–2；3: $2–3.5；2: $3.5–5；1: >$5；询价不透明按 2"),
    ("HUMAN / 按压原生支持", 0.20, "5: 独立 HUMAN/PerimeterX 任务 + press-and-hold 专用参数；4: 独立任务但无专用 hold 参数；3: 仅示例/间接；2: 未提及；1: 不支持"),
    ("Roblox 适配", 0.20, "5: 官方明确 Roblox 专用/桌面端流程；4: 明确支持 Roblox；3: 仅示例提及；2: 未提及；1: 不支持"),
    ("返回凭证完整度", 0.10, "5: cookie + UA + headers + session/指纹参数；4: cookie + UA；3: 仅 cookie/UA 之一；2: 字段未文档化；1: 无"),
    ("性能透明度", 0.10, "5: 公开成功率 + 耗时 + P95；4: 公开成功率或耗时且口径明确；3: 仅整体/分类型宣称；2: 仅示例耗时；1: 全未公开"),
    ("接入与商务便利", 0.15, "5: 免费试用 + 多支付 + 文档可读 + 中文支持；4: 试用 + 主流支付；3: 试用但支付受限/需审批；2: 试用门槛高/文档异常；1: 无试用且支付不明"),
]

PLATFORMS = [
    {
        "rank": 1,
        "name": "CaptchaSolv",
        "site": "captchasolv.com",
        "url": "https://captchasolv.com/",
        "task": "HumanSecurity（别名 PerimeterX）；press-and-hold + press-once",
        "human": "原生专用",
        "roblox": "专用（仅 roblox.com；非 roblox.com 主机 errorId 12）",
        "cred": "cookie（_px3 / _px2）+ token + userAgent",
        "proxy": "示例必带；schema 标可选；IP 绑定、同出口、UA 复用；无 ProxyLess",
        "price": "$0.50",
        "price_num": 0.50,
        "perf": "成功率未公开；耗时未公开（文档示例 12.1s）；P95 未公开",
        "trial": "$0.10（邮箱验证）；官网称 Free 10K；支付方式未公开",
        "billing": "按成功计费；失败/无效不计费；目标站拒收退费未明确",
        "score": 4.30,
        "verdict": "Roblox 网页端首选",
        "verdict_kind": "first",
        "risk": "仅 roblox.com；errorId 12 未列入错误表；proxy 未标 required；无公开成功率；支付方式未公开",
        "scores": [5, 5, 5, 4, 2, 3],
        "reasons": [
            "$0.50/1k，全场最低（live getPricing）",
            "HumanSecurity / PerimeterX 专用，press-and-hold + press-once",
            "仅 roblox.com 专用，非 roblox.com 主机 errorId 12",
            "cookie（_px3/_px2）+ token + userAgent",
            "成功率未公开，仅文档示例 12.1s",
            "$0.10 试用；支付方式未公开；文档可读",
        ],
        "has_roblox": True,
        "has_perf": False,
        "has_trial": True,
    },
    {
        "rank": 2,
        "name": "Bypass Fast",
        "site": "bypass.fast",
        "url": "https://bypass.fast/",
        "task": "POST /v1/solve/perimeterx（mode=init + mode=holdcaptcha）",
        "human": "原生专用",
        "roblox": "官方站点清单含 Roblox PXbf8PROpW；含 roblox-win / roblox-mac 桌面端 in-app 流程",
        "cred": "cookie 集（_px3 / _pxhd / _pxvid / pxcts）+ session + ua + accept_language + client_hints",
        "proxy": "必须自带；init / 自身请求 / hold 同一出口；UA / 语言 / 指纹一致；session 30 分钟；无 ProxyLess",
        "price": "询价（其他 solver $2.00）",
        "price_num": None,
        "perf": "成功率未公开；init 5–15s、hold 15–50s（官方文档）；P95 未公开",
        "trial": "审批后 100 次（$0.20）；Stripe / NOWPayments；无支付宝/微信",
        "billing": "2xx 计费；4xx/5xx 免费；被拒 hold（200 success:false）仍计费；目标站拒收不单独计量",
        "score": 3.75,
        "verdict": "Roblox 桌面端 in-app 首选（需询价）",
        "verdict_kind": "first",
        "risk": "PerimeterX 价格不透明；需人工审批；被拒 hold 计费；无公开成功率",
        "scores": [2, 5, 5, 5, 3, 3],
        "reasons": [
            "PerimeterX 按账户询价，不透明（其他 solver $2/1k）",
            "/v1/solve/perimeterx，init + holdcaptcha 专用",
            "官方站点清单含 Roblox；含 roblox-win / roblox-mac 桌面端流程",
            "cookie 集 + session + ua + accept_language + client_hints",
            "公开 init 5–15s、hold 15–50s；无成功率",
            "审批后 100 次免费；Stripe / 加密；需人工审批、无支付宝/微信",
        ],
        "has_roblox": True,
        "has_perf": True,
        "has_trial": True,
    },
    {
        "rank": 3,
        "name": "Capzy",
        "site": "capzy.ai",
        "url": "https://capzy.ai/",
        "task": "AntiPerimeterXTask（$3/1k，21.6s）；PerimeterXInvisibleTask（$3/1k，13.0s）；AntiPerimeterXBlockTask 已停用",
        "human": "原生专用",
        "roblox": "部分（仅 blockPostData 示例提到 Roblox challenge_id）",
        "cred": "cookie 集 + userAgent + challengePresented + holdDurationSec + holdStrategy + challengeTimeMs + collectorEvents + ipBound + consumedBlock + blockAppId + blockHostUrl",
        "proxy": "必须（IP 绑定）；无 ProxyLess；Block Replay 已停用",
        "price": "$3.00",
        "price_num": 3.00,
        "perf": "成功率未公开（整体 99.2%，非分类型）；21.6s（AntiPerimeterXTask）/ 13.0s（Invisible）— 官网宣称；P95 未公开",
        "trial": "$0.10（约 100 次）；Stripe / PayPal；加密与电汇/ACH 即将上线；无支付宝/发票",
        "billing": "createTask 扣费；outcome error（timeout/unsolvable/null/internal）自动退款；目标站拒收退费未明确",
        "score": 3.60,
        "verdict": "备选（凭证参数最全）",
        "verdict_kind": "backup",
        "risk": "21.6s 偏慢；Block Replay 已停用；无 ProxyLess；README 的 $0.001/10s 已过时",
        "scores": [3, 5, 3, 5, 3, 3],
        "reasons": [
            "$3/1k",
            "AntiPerimeterXTask + PerimeterXInvisibleTask，含 hold 参数",
            "仅 blockPostData 示例提到 Roblox challenge_id",
            "cookie 集 + UA + hold 参数 + collectorEvents + ipBound 等",
            "分类型平均耗时 21.6s / 13.0s；整体 99.2% 非分类型",
            "$0.10 试用无需信用卡；Stripe / PayPal；加密/电汇即将上线",
        ],
        "has_roblox": False,
        "has_perf": True,
        "has_trial": True,
    },
    {
        "rank": 4,
        "name": "SolveHub",
        "site": "tiam.codes",
        "url": "https://www.tiam.codes/",
        "task": "perimeterx + roblox_captcha（Roblox 登录 captchav2 redemption token）",
        "human": "原生专用",
        "roblox": "支持（Roblox Captcha 登录类型；无需代理）",
        "cred": "cookies（_px3 / _pxvid / _pxhd）+ useragent + headers；Roblox 返回 token",
        "proxy": "PerimeterX 必须（http / https / socks5）；同 proxy + 完整 cookie + 返回 UA；Roblox Captcha 不需要代理",
        "price": "$1.50（PerimeterX）；$4.00（Roblox Captcha）",
        "price_num": 1.50,
        "perf": "成功率未公开；耗时未公开（PerimeterX 软超时 210s）；P95 未公开",
        "trial": "$0.10（邮箱 + Telegram，1 并发）；无公开卡/Alipay/微信/USDT/PayPal 自动接口；充值码/Cregis/运营结算",
        "billing": "按成功任务计费；失败/取消释放预扣；uncertain 保留预扣；目标站拒收退费未明确",
        "score": 3.50,
        "verdict": "性价比推荐（登录链路）",
        "verdict_kind": "value",
        "risk": "无公开成功率；软超时 210s；支付方式不公开；试用需 Telegram",
        "scores": [4, 4, 4, 4, 2, 2],
        "reasons": [
            "PerimeterX $1.50/1k；Roblox Captcha $4/1k",
            "perimeterx 独立任务；无专用 hold 参数",
            "roblox_captcha 登录类型，返回 redemption token",
            "cookies + useragent + headers；Roblox 返回 token",
            "成功率未公开；软超时 210s",
            "$0.10 试用需邮箱 + Telegram、1 并发；支付方式不公开",
        ],
        "has_roblox": True,
        "has_perf": False,
        "has_trial": True,
    },
    {
        "rank": 5,
        "name": "NexCaptcha",
        "site": "nexcaptcha.net",
        "url": "https://nexcaptcha.net/",
        "task": "PerimeterXTask（必填 websiteURL、websiteKey、userAgent、proxy、_px3 cookies；移动端 x-px-authorization）",
        "human": "原生专用",
        "roblox": "未提及",
        "cred": "_px3 cookies + userAgent（移动端 x-px-authorization）",
        "proxy": "必须 proxy + userAgent；同一会话不换；无 ProxyLess",
        "price": "$4.49（量级折扣 10% / 20% / 30%）",
        "price_num": 4.49,
        "perf": "97.1% / 8.7s / P95 20.4s（官网宣称，30 天口径）",
        "trial": "注册送测试额度（金额未公开）；支付宝 / 微信 / USDT / 对公转账",
        "billing": "按“目标站点接受 token”计费；超时/失败/token 被拒当小时退款",
        "score": 3.10,
        "verdict": "质量备选（唯一公开 P95）",
        "verdict_kind": "backup",
        "risk": "docs/status 子域 530；未提 Roblox；单价最高",
        "scores": [2, 4, 2, 3, 5, 4],
        "reasons": [
            "$4.49/1k，量级折扣 10% / 20% / 30%",
            "PerimeterXTask 独立任务",
            "未提及 Roblox",
            "_px3 cookies + userAgent；移动端 x-px-authorization",
            "97.1% / 8.7s / P95 20.4s（30 天口径）",
            "注册送测试额度；支付宝 / 微信 / USDT / 对公转账；docs/status 530",
        ],
        "has_roblox": False,
        "has_perf": True,
        "has_trial": True,
    },
    {
        "rank": 6,
        "name": "captchas.io",
        "site": "captchas.io",
        "url": "https://captchas.io/",
        "task": "method=px_human（v1 文档）；block_mode xhr / html；必填 key、method、block_mode、block_data、init_cookies、user_agent、pageurl、proxy",
        "human": "原生专用（仅 v1 文档）",
        "roblox": "未提及",
        "cred": "clearance cookie（字段未文档化，需实测）",
        "proxy": "支持自定义 HTTP / HTTPS / SOCKS4 / SOCKS5；px_human 表标 required；无 ProxyLess",
        "price": "$6.00（月套餐 $22 起）",
        "price_num": 6.00,
        "perf": "宣称 99%（全类型）；35–50s；P95 未公开",
        "trial": "未公开；卡 / PayPal / 加密",
        "billing": "未公开",
        "score": 2.15,
        "verdict": "老牌备选",
        "verdict_kind": "backup",
        "risk": "px_human 仅 v1 文档；v2 文档无 PerimeterX；35–50s；返回字段未文档化；无免费试用",
        "scores": [1, 4, 2, 2, 2, 2],
        "reasons": [
            "$6/1k，月套餐 $22 起",
            "method=px_human（仅 v1 文档）",
            "未提及 Roblox",
            "clearance cookie，字段未文档化",
            "宣称 99%（全类型）、35–50s；无 P95",
            "无免费试用；卡 / PayPal / 加密；v2 文档无 PerimeterX",
        ],
        "has_roblox": False,
        "has_perf": False,
        "has_trial": False,
    },
]

EXCLUDED = [
    ("2Captcha", "https://2captcha.com/", "无 HUMAN/PerimeterX 独立任务；PerimeterX 页面标注暂不可用/开发中", "https://2captcha.com/p/perimeterx-solver；API 文档 54 个方法无对应 method", "大客户可谈定制方案"),
    ("CapSolver", "https://www.capsolver.com/", "无 HUMAN/PerimeterX 任务类型", "https://docs.capsolver.com/en/guide/api-tasktype/；docs sitemap 无相关页面", "reCAPTCHA v2 $0.80/1k；Turnstile $1.20/1k"),
    ("Anti-Captcha", "https://anti-captcha.com/", "无 HUMAN/PerimeterX 任务类型", "https://anti-captcha.com/apidoc", "—"),
    ("CapMonster Cloud", "https://capmonster.cloud/en/", "无 HUMAN/PerimeterX 任务类型", "https://capmonster.cloud/en/prices/；sitemap-en 无相关页面", "reCAPTCHA v2 $0.60/1k；Turnstile $1.30/1k"),
    ("YesCaptcha", "https://yescaptcha.com/", "无 HUMAN/PerimeterX 任务类型", "https://docs.yescaptcha.com/en/ 任务类型列表", "—"),
    ("CaptchaAI", "https://captchaai.com/", "无 HUMAN/PerimeterX 任务类型", "https://captchaai.com/api-docs", "线程套餐 $15–$300/月"),
    ("DeathByCaptcha", "https://deathbycaptcha.com/", "无 HUMAN/PerimeterX 任务类型", "https://deathbycaptcha.com/api 支持类型列表", "从 $1.39/1k 起"),
    ("EndCaptcha", "https://endcaptcha.com/", "仅 image + reCAPTCHA 系列", "https://endcaptcha.com/api", "套餐 $11.99/3k 起"),
    ("SolveCaptcha", "https://solvecaptcha.com/", "无 HUMAN/PerimeterX 任务类型", "https://solvecaptcha.com/ 价格表", "reCAPTCHA v2 $0.55/1k"),
    ("CaptchaSonic", "https://captchasonic.com/en", "无 HUMAN/PerimeterX 任务类型", "https://captchasonic.com/en/docs/api", "—"),
    ("NopeCHA", "https://nopecha.com/", "仅 PerimeterX 演示页，API Reference 无对应端点", "https://nopecha.com/api-reference；https://nopecha.com/captcha/perimeterx", "订阅 $4.99–$99.99/月"),
]

COST_ROWS = [
    ("CaptchaSolv", "$0.50", 0.50, 50, 250, 500, "1.00x", "roblox.com only；不含代理费"),
    ("SolveHub（PerimeterX）", "$1.50", 1.50, 150, 750, 1500, "3.00x", "不含代理费"),
    ("SolveHub（Roblox Captcha）", "$4.00", 4.00, 400, 2000, 4000, "8.00x", "无需代理"),
    ("Capzy", "$3.00", 3.00, 300, 1500, 3000, "6.00x", "21.6s；不含代理费"),
    ("NexCaptcha", "$4.49（10 万+ 9 折 $4.041）", 4.041, 404.10, 2020.50, 4041, "8.08x", "量级折扣最高 30%，档位需确认"),
    ("captchas.io", "$6.00", 6.00, 600, 3000, 6000, "12.00x", "35–50s；不含代理费"),
    ("Bypass Fast", "询价（其他 solver $2.00）", None, None, None, None, "—", "PerimeterX 按账户报价"),
]

SCENARIOS = [
    ("Roblox 网页端（roblox.com）", "CaptchaSolv", "SolveHub（PerimeterX）", "$0.50/1k 最低价，HumanSecurity / PerimeterX 专用，press-and-hold + press-once，返回 _px3/_px2 cookie + UA", "实测 proxy 是否强制、errorId 12、目标站接受率；确认支付方式"),
    ("Roblox 桌面端 in-app（roblox-win / roblox-mac）", "Bypass Fast", "—", "唯一在官方文档写明桌面端流程并公开支持站点清单", "先询价、走审批；确认被拒 hold 计费条款"),
    ("性价比 / 登录链路", "SolveHub", "CaptchaSolv", "PerimeterX $1.50/1k；Roblox Captcha 登录类型 $4/1k 且无需代理", "确认支付/结算方式；软超时 210s 需实测"),
    ("质量优先 / 需要公开 SLA 数据", "NexCaptcha", "Capzy", "唯一公开 97.1% / 8.7s / P95 20.4s（30 天口径）", "docs/status 子域 530 需确认；未提 Roblox，需实测"),
    ("凭证参数最全 / 备选", "Capzy", "captchas.io", "返回 cookie + UA + hold 参数 + collectorEvents + ipBound 等；$3/1k", "21.6s 偏慢；Block Replay 已停用；无 ProxyLess"),
    ("老牌备选", "captchas.io", "—", "老牌平台，支持自定义代理", "px_human 仅 v1 文档；35–50s；返回字段未文档化；无免费试用"),
    ("双活架构", "CaptchaSolv + Bypass Fast / SolveHub", "—", "真正支持 HUMAN 的平台少且多为新平台，避免单点", "至少两家同时接入；按目标站接受率切换"),
]

EVIDENCE = [
    ("已验证（官方 API 文档存在独立任务类型/参数）", "CaptchaSolv：HumanSecurity / PerimeterX（roblox.com only）；Bypass Fast：/v1/solve/perimeterx（init + holdcaptcha）；SolveHub：perimeterx + roblox_captcha；Capzy：AntiPerimeterXTask / PerimeterXInvisibleTask（Block Replay 已停用）；NexCaptcha：PerimeterXTask；captchas.io：method=px_human（v1 文档）"),
    ("官方宣称（未实测）", "各平台成功率、耗时、P95、uptime、价格与折扣；Bypass Fast 的 Roblox 实际通过率、Capzy 的 21.6s / 13.0s 平均耗时、NexCaptcha 的 97.1% 接受率均未独立复现"),
    ("未验证 / 待确认", "Roblox 真实账号流程通过率、代理兼容性、长期稳定性；CaptchaSolv 的 HumanSecurity 实际成功率与 proxy 是否强制；captchas.io 的 px_human 返回字段；Capzy 的 Block Replay 何时恢复；Bypass Fast 的 PerimeterX 报价；NexCaptcha docs/status 子域 530 是否已修复"),
    ("本次修正", "① CaptchaSolv 此前被误判为“不支持 HUMAN”，实际文档有 HumanSecurity / PerimeterX（roblox.com only，$0.50/1k）；② Capzy 此前误用 README 的 $0.001/10s，实际求解器页为 $3/1k、21.6s（Invisible 13.0s），Block Replay 已停用；③ captchas.io 此前误标“未文档化”，实际 v1 methods.md 有 px_human；④ NexCaptcha docs/status 子域当前返回 Cloudflare 1016（530）"),
    ("口径说明", "“未公开”= 官网/文档/价格页未披露；“待确认”= 官方资料存在冲突或缺失，需向客服核实；价格以查询当日页面/接口为准，可能随汇率/活动调整；综合评分为通用权重下的参考排序，具体场景以选型建议为准"),
]

SOURCES = [
    "docsv2.captchasolv.com/docs/captcha-types/humansecurity",
    "captchasolv.com/solve",
    "captchasolv.com getPricing（2026-12-15 返回 humansecurity: 0.0005）",
    "bypass.fast/docs/solvers/perimeterx/overview",
    "bypass.fast/pricing",
    "tiam.codes/docs/perimeterx",
    "tiam.codes/docs/roblox_captcha",
    "capzy.ai/solvers/perimeterx",
    "capzy.ai/solvers/perimeterx-invisible",
    "capzy.ai/solvers/perimeterx-block",
    "nexcaptcha.net/captcha-types/perimeterx-human",
    "api.captchas.io/document/methods",
]

# ---------------------------------------------------------------- 样式

INK = "1F3A5F"
MUTED = "5B6472"
LINE = "D9E0E8"
HEAD_FILL = PatternFill("solid", fgColor="1F3A5F")
ALT_FILL = PatternFill("solid", fgColor="F5F8FC")
TITLE_FONT = Font(name="Microsoft YaHei", size=14, bold=True, color=INK)
SUB_FONT = Font(name="Microsoft YaHei", size=9, color=MUTED)
HEAD_FONT = Font(name="Microsoft YaHei", size=10, bold=True, color="FFFFFF")
BODY_FONT = Font(name="Microsoft YaHei", size=10, color="1F2937")
BOLD_FONT = Font(name="Microsoft YaHei", size=10, bold=True, color="1F2937")
THIN = Side(style="thin", color=LINE)
BORDER = Border(left=THIN, right=THIN, top=THIN, bottom=THIN)
WRAP = Alignment(wrap_text=True, vertical="top")
CENTER = Alignment(wrap_text=True, vertical="center", horizontal="center")

SCORE_FILL = {
    5: PatternFill("solid", fgColor="C6EFCE"),
    4: PatternFill("solid", fgColor="E2F4EA"),
    3: PatternFill("solid", fgColor="FFF2CC"),
    2: PatternFill("solid", fgColor="FDE2D0"),
    1: PatternFill("solid", fgColor="F8D7DA"),
}
SCORE_FONT = {
    5: Font(name="Microsoft YaHei", size=10, bold=True, color="177245"),
    4: Font(name="Microsoft YaHei", size=10, bold=True, color="177245"),
    3: Font(name="Microsoft YaHei", size=10, bold=True, color="8A5A00"),
    2: Font(name="Microsoft YaHei", size=10, bold=True, color="A04A00"),
    1: Font(name="Microsoft YaHei", size=10, bold=True, color="B23A3A"),
}


def style_sheet(ws, title, subtitle, headers, widths, header_row=4, freeze_col="B"):
    ncol = len(headers)
    ws.merge_cells(start_row=1, start_column=1, end_row=1, end_column=ncol)
    ws.cell(1, 1, title).font = TITLE_FONT
    ws.cell(1, 1).alignment = Alignment(vertical="center")
    ws.row_dimensions[1].height = 26
    ws.merge_cells(start_row=2, start_column=1, end_row=2, end_column=ncol)
    ws.cell(2, 1, subtitle).font = SUB_FONT
    ws.cell(2, 1).alignment = Alignment(vertical="center", wrap_text=True)
    ws.row_dimensions[2].height = 20
    for i, h in enumerate(headers, 1):
        c = ws.cell(header_row, i, h)
        c.font = HEAD_FONT
        c.fill = HEAD_FILL
        c.alignment = CENTER
        c.border = BORDER
        ws.column_dimensions[get_column_letter(i)].width = widths[i - 1]
    ws.row_dimensions[header_row].height = 30
    ws.freeze_panes = f"{freeze_col}{header_row + 1}"
    ws.auto_filter.ref = f"A{header_row}:{get_column_letter(ncol)}{header_row}"


def body_cell(ws, r, c, value, bold=False, center=False, fill=None):
    cell = ws.cell(r, c, value)
    cell.font = BOLD_FONT if bold else BODY_FONT
    cell.alignment = CENTER if center else WRAP
    cell.border = BORDER
    if fill:
        cell.fill = fill
    return cell


# ---------------------------------------------------------------- 01 分析总表

def build_main(wb):
    ws = wb.active
    ws.title = "01-分析总表"
    headers = [
        "排名", "平台", "官网", "任务类型（TaskType）", "HUMAN / 按压支持", "Roblox 适配",
        "返回凭证", "代理要求", "单价（USD/1k）", "成功率 / 耗时 / P95", "免费测试 & 结算",
        "计费 / 退款口径", "综合评分", "推荐结论", "主要风险",
    ]
    widths = [6, 14, 18, 34, 12, 30, 34, 34, 18, 30, 30, 30, 9, 22, 34]
    style_sheet(
        ws,
        "全球按压验证码平台对标分析 · 分析总表",
        f"查询日期 {QUERY_DATE} · 6 家候选按综合评分排序 · 单价为每 1,000 次成功识别 · 数据基线：docs/press-and-hold-captcha-compare.*（逐家核验）",
        headers, widths,
    )
    for idx, p in enumerate(PLATFORMS):
        r = 5 + idx
        fill = ALT_FILL if idx % 2 else None
        body_cell(ws, r, 1, p["rank"], bold=True, center=True, fill=fill)
        body_cell(ws, r, 2, p["name"], bold=True, fill=fill)
        body_cell(ws, r, 3, p["site"], fill=fill)
        body_cell(ws, r, 4, p["task"], fill=fill)
        body_cell(ws, r, 5, p["human"], center=True, fill=fill)
        body_cell(ws, r, 6, p["roblox"], fill=fill)
        body_cell(ws, r, 7, p["cred"], fill=fill)
        body_cell(ws, r, 8, p["proxy"], fill=fill)
        body_cell(ws, r, 9, p["price"], bold=True, fill=fill)
        body_cell(ws, r, 10, p["perf"], fill=fill)
        body_cell(ws, r, 11, p["trial"], fill=fill)
        body_cell(ws, r, 12, p["billing"], fill=fill)
        sc = body_cell(ws, r, 13, p["score"], bold=True, center=True, fill=fill)
        sc.number_format = "0.00"
        body_cell(ws, r, 14, p["verdict"], bold=True, fill=fill)
        body_cell(ws, r, 15, p["risk"], fill=fill)
        ws.row_dimensions[r].height = 96
    ws.cell(5 + len(PLATFORMS) + 1, 1, "注：综合评分 = Σ(维度得分 × 权重)，满分 5 分；权重与评分口径见「02-评分模型」，逐项依据见「03-评分依据」。").font = SUB_FONT
    ws.merge_cells(start_row=5 + len(PLATFORMS) + 1, start_column=1, end_row=5 + len(PLATFORMS) + 1, end_column=15)


# ---------------------------------------------------------------- 02 评分模型

def build_scoring(wb):
    ws = wb.create_sheet("02-评分模型")
    headers = ["维度", "权重", "评分口径（1–5 分）"] + [p["name"] for p in PLATFORMS] + ["加权说明"]
    widths = [20, 8, 52] + [11] * len(PLATFORMS) + [30]
    style_sheet(
        ws,
        "评分模型 · 权重与得分矩阵",
        "满分 5 分；加权总分 = Σ(维度得分 × 权重)。权重为通用选型口径，可按业务场景在「05-选型建议」中调整侧重。",
        headers, widths,
    )
    for i, (dim, weight, rubric) in enumerate(DIMENSIONS):
        r = 5 + i
        body_cell(ws, r, 1, dim, bold=True)
        wc = body_cell(ws, r, 2, weight, center=True)
        wc.number_format = "0%"
        body_cell(ws, r, 3, rubric)
        for j, p in enumerate(PLATFORMS):
            s = p["scores"][i]
            c = body_cell(ws, r, 4 + j, s, bold=True, center=True, fill=SCORE_FILL[s])
            c.font = SCORE_FONT[s]
        body_cell(ws, r, 4 + len(PLATFORMS), "—")
        ws.row_dimensions[r].height = 44

    total_row = 5 + len(DIMENSIONS)
    body_cell(ws, total_row, 1, "加权总分", bold=True, fill=PatternFill("solid", fgColor="E9EEF5"))
    body_cell(ws, total_row, 2, 1.0, bold=True, center=True, fill=PatternFill("solid", fgColor="E9EEF5")).number_format = "0%"
    body_cell(ws, total_row, 3, "Σ(得分 × 权重)，满分 5.00", fill=PatternFill("solid", fgColor="E9EEF5"))
    for j, p in enumerate(PLATFORMS):
        c = body_cell(ws, total_row, 4 + j, p["score"], bold=True, center=True, fill=PatternFill("solid", fgColor="E9EEF5"))
        c.number_format = "0.00"
    body_cell(ws, total_row, 4 + len(PLATFORMS), "按总分降序排名", fill=PatternFill("solid", fgColor="E9EEF5"))

    rank_row = total_row + 1
    body_cell(ws, rank_row, 1, "排名", bold=True)
    body_cell(ws, rank_row, 2, "—", center=True)
    body_cell(ws, rank_row, 3, "总分高者优先；同分按 Roblox 适配、价格依次比较")
    for j, p in enumerate(PLATFORMS):
        body_cell(ws, rank_row, 4 + j, p["rank"], bold=True, center=True)
    body_cell(ws, rank_row, 4 + len(PLATFORMS), "—")

    note_row = rank_row + 2
    ws.cell(note_row, 1, "评分色阶：5 深绿 / 4 浅绿 / 3 黄 / 2 橙 / 1 红。").font = SUB_FONT
    ws.merge_cells(start_row=note_row, start_column=1, end_row=note_row, end_column=4 + len(PLATFORMS))


# ---------------------------------------------------------------- 03 评分依据

def build_reasons(wb):
    ws = wb.create_sheet("03-评分依据")
    headers = ["平台", "综合评分"] + [d[0] for d in DIMENSIONS]
    widths = [16, 10] + [30] * len(DIMENSIONS)
    style_sheet(
        ws,
        "评分依据 · 逐项打分理由",
        "每个得分对应的原始事实；数据来自官方文档 / 价格页 / 实时价格接口（2026-12-15/16 核验）。",
        headers, widths,
    )
    for i, p in enumerate(PLATFORMS):
        r = 5 + i
        body_cell(ws, r, 1, p["name"], bold=True)
        body_cell(ws, r, 2, p["score"], bold=True, center=True).number_format = "0.00"
        for j, reason in enumerate(p["reasons"]):
            s = p["scores"][j]
            c = body_cell(ws, r, 3 + j, f"[{s} 分] {reason}")
            c.fill = SCORE_FILL[s]
        ws.row_dimensions[r].height = 46


# ---------------------------------------------------------------- 04 成本测算

def build_cost(wb):
    ws = wb.create_sheet("04-成本测算")
    headers = ["平台 / 方案", "公开单价（USD/1k）", "10 万次/月", "50 万次/月", "100 万次/月", "相对 CaptchaSolv 倍数", "备注"]
    widths = [26, 26, 14, 14, 14, 18, 34]
    style_sheet(
        ws,
        "成本测算 · 按月识别量（USD，不含代理费）",
        f"查询日期 {QUERY_DATE} · 按公开单价线性测算；Bypass Fast 的 PerimeterX 需询价；NexCaptcha 按 10% 档折扣测算，更高量级折扣需确认。",
        headers, widths,
    )
    for i, (name, price_txt, price_num, c100, c500, c1000, mult, note) in enumerate(COST_ROWS):
        r = 5 + i
        fill = ALT_FILL if i % 2 else None
        body_cell(ws, r, 1, name, bold=True, fill=fill)
        body_cell(ws, r, 2, price_txt, fill=fill)
        for col, val in ((3, c100), (4, c500), (5, c1000)):
            if val is None:
                body_cell(ws, r, col, "询价", center=True, fill=fill)
            else:
                c = body_cell(ws, r, col, val, center=True, fill=fill)
                c.number_format = '"$"#,##0.00'
        body_cell(ws, r, 6, mult, center=True, fill=fill)
        body_cell(ws, r, 7, note, fill=fill)
        ws.row_dimensions[r].height = 30

    note_row = 5 + len(COST_ROWS) + 1
    ws.cell(note_row, 1, "测算示例：10 万次/月时，CaptchaSolv $50 vs captchas.io $600，价差 12 倍；若按 Roblox 登录链路（SolveHub Roblox Captcha $4/1k）为 $400/月。").font = SUB_FONT
    ws.merge_cells(start_row=note_row, start_column=1, end_row=note_row, end_column=7)


# ---------------------------------------------------------------- 05 选型建议

def build_scenarios(wb):
    ws = wb.create_sheet("05-选型建议")
    headers = ["场景", "首选", "备选", "理由", "前置条件 / 待确认"]
    widths = [30, 26, 24, 52, 44]
    style_sheet(
        ws,
        "选型建议 · 按场景",
        "综合评分为通用参考；实际采购按场景优先级选择，并至少保留一家备选做双活。",
        headers, widths,
    )
    for i, (scene, first, backup, reason, todo) in enumerate(SCENARIOS):
        r = 5 + i
        fill = ALT_FILL if i % 2 else None
        body_cell(ws, r, 1, scene, bold=True, fill=fill)
        body_cell(ws, r, 2, first, bold=True, fill=fill)
        body_cell(ws, r, 3, backup, fill=fill)
        body_cell(ws, r, 4, reason, fill=fill)
        body_cell(ws, r, 5, todo, fill=fill)
        ws.row_dimensions[r].height = 44

    start = 5 + len(SCENARIOS) + 1
    ws.cell(start, 1, "测试与商务要点").font = Font(name="Microsoft YaHei", size=12, bold=True, color=INK)
    points = [
        ("计费口径", "要求“目标站点接受 token 才计费”；Bypass Fast 被拒 hold 仍计费，需单独谈；Capzy 在 createTask 扣费、outcome error 自动退。"),
        ("代理一致性", "HUMAN cookie 与出口 IP 绑定；solve 与业务请求必须同一 sticky 出口，UA / 语言 / 指纹一致。"),
        ("实测指标", "提交成功率、目标站点接受率、P50 / P95、cookie 复用成功率、被拒率、退款到账时间。"),
        ("商务条款", "批量折扣、并发上限、SLA、付款方式（支付宝 / 微信 / USDT）、发票与合同。"),
        ("风险控制", "真正支持 HUMAN 的平台少且多为新平台；建议至少双活（CaptchaSolv + Bypass Fast / SolveHub）。"),
    ]
    for i, (k, v) in enumerate(points):
        r = start + 1 + i
        body_cell(ws, r, 1, k, bold=True)
        ws.merge_cells(start_row=r, start_column=2, end_row=r, end_column=5)
        body_cell(ws, r, 2, v)
        ws.row_dimensions[r].height = 30


# ---------------------------------------------------------------- 06 排除清单

def build_excluded(wb):
    ws = wb.create_sheet("06-排除清单")
    headers = ["平台名称", "官网", "排除原因", "证据", "备注"]
    widths = [18, 30, 46, 56, 30]
    style_sheet(
        ws,
        "已排除平台 · 11 家",
        "均无 HUMAN / PerimeterX 独立任务类型；不纳入按压验证码（Press-and-Hold）选型。",
        headers, widths,
    )
    for i, (name, url, reason, evidence, note) in enumerate(EXCLUDED):
        r = 5 + i
        fill = ALT_FILL if i % 2 else None
        body_cell(ws, r, 1, name, bold=True, fill=fill)
        body_cell(ws, r, 2, url, fill=fill)
        body_cell(ws, r, 3, reason, fill=fill)
        body_cell(ws, r, 4, evidence, fill=fill)
        body_cell(ws, r, 5, note, fill=fill)
        ws.row_dimensions[r].height = 34


# ---------------------------------------------------------------- 07 证据与核验

def build_evidence(wb):
    ws = wb.create_sheet("07-证据与核验")
    headers = ["类别", "内容"]
    widths = [34, 120]
    style_sheet(
        ws,
        "证据等级与核验说明",
        f"查询日期 {QUERY_DATE} · 区分“已验证 / 官方宣称 / 未验证”，避免把官方宣传当成实测结论。",
        headers, widths,
    )
    for i, (k, v) in enumerate(EVIDENCE):
        r = 5 + i
        body_cell(ws, r, 1, k, bold=True)
        body_cell(ws, r, 2, v)
        ws.row_dimensions[r].height = 56

    start = 5 + len(EVIDENCE) + 1
    ws.cell(start, 1, "数据来源（2026-12-15 直接抓取）").font = Font(name="Microsoft YaHei", size=12, bold=True, color=INK)
    for i, src in enumerate(SOURCES):
        r = start + 1 + i
        body_cell(ws, r, 1, f"来源 {i + 1}", bold=True)
        body_cell(ws, r, 2, src)


# ---------------------------------------------------------------- CSV / MD

def build_csv():
    path = OUT / "press-and-hold-captcha-analysis.csv"
    headers = [
        "排名", "平台", "官网", "任务类型（TaskType）", "HUMAN/按压支持", "Roblox 适配", "返回凭证",
        "代理要求", "单价（USD/1k）", "成功率/耗时/P95", "免费测试 & 结算", "计费/退款口径",
        "综合评分", "推荐结论", "主要风险",
    ]
    with path.open("w", encoding="utf-8-sig", newline="") as f:
        w = csv.writer(f)
        w.writerow(headers)
        for p in PLATFORMS:
            w.writerow([
                p["rank"], p["name"], p["url"], p["task"], p["human"], p["roblox"], p["cred"],
                p["proxy"], p["price"], p["perf"], p["trial"], p["billing"], f'{p["score"]:.2f}',
                p["verdict"], p["risk"],
            ])
    return path


def build_md():
    path = OUT / "press-and-hold-captcha-analysis.md"
    lines = []
    lines.append("# 全球按压验证码平台对标分析")
    lines.append("")
    lines.append(f"查询日期：{QUERY_DATE}。数据基线：`docs/press-and-hold-captcha-compare.*`（逐家核验）。")
    lines.append("")
    lines.append("## 一、核心分析总表")
    lines.append("")
    lines.append("| 排名 | 平台 | 任务类型 | Roblox 适配 | 单价（USD/1k） | 成功率 / 耗时 / P95 | 综合评分 | 推荐结论 |")
    lines.append("|---|---|---|---|---|---|---|---|")
    for p in PLATFORMS:
        lines.append(
            f'| {p["rank"]} | [{p["name"]}]({p["url"]}) | {p["task"]} | {p["roblox"]} | {p["price"]} | {p["perf"]} | {p["score"]:.2f} | {p["verdict"]} |'
        )
    lines.append("")
    lines.append("## 二、评分模型")
    lines.append("")
    lines.append("| 维度 | 权重 | 评分口径 |")
    lines.append("|---|---|---|")
    for dim, weight, rubric in DIMENSIONS:
        lines.append(f"| {dim} | {int(weight * 100)}% | {rubric} |")
    lines.append("")
    lines.append("| 平台 | " + " | ".join(d[0] for d in DIMENSIONS) + " | 加权总分 | 排名 |")
    lines.append("|---|" + "---|" * len(DIMENSIONS) + "---|---|")
    for p in PLATFORMS:
        lines.append(
            f'| {p["name"]} | ' + " | ".join(str(s) for s in p["scores"]) + f' | {p["score"]:.2f} | {p["rank"]} |'
        )
    lines.append("")
    lines.append("## 三、成本测算（USD，不含代理费）")
    lines.append("")
    lines.append("| 平台 / 方案 | 公开单价（USD/1k） | 10 万次/月 | 50 万次/月 | 100 万次/月 | 相对 CaptchaSolv | 备注 |")
    lines.append("|---|---|---|---|---|---|---|")
    for name, price_txt, _, c100, c500, c1000, mult, note in COST_ROWS:
        fmt = lambda v: "询价" if v is None else f"${v:,.2f}"
        lines.append(f"| {name} | {price_txt} | {fmt(c100)} | {fmt(c500)} | {fmt(c1000)} | {mult} | {note} |")
    lines.append("")
    lines.append("## 四、选型建议")
    lines.append("")
    lines.append("| 场景 | 首选 | 备选 | 理由 | 前置条件 / 待确认 |")
    lines.append("|---|---|---|---|---|")
    for scene, first, backup, reason, todo in SCENARIOS:
        lines.append(f"| {scene} | {first} | {backup} | {reason} | {todo} |")
    lines.append("")
    lines.append("## 五、已排除平台（11 家）")
    lines.append("")
    lines.append("| 平台 | 官网 | 排除原因 | 证据 | 备注 |")
    lines.append("|---|---|---|---|---|")
    for name, url, reason, evidence, note in EXCLUDED:
        lines.append(f"| {name} | {url} | {reason} | {evidence} | {note} |")
    lines.append("")
    lines.append("## 六、证据等级与核验说明")
    lines.append("")
    for k, v in EVIDENCE:
        lines.append(f"- **{k}**：{v}")
    lines.append("")
    lines.append("## 七、数据来源")
    lines.append("")
    for src in SOURCES:
        lines.append(f"- {src}")
    lines.append("")
    path.write_text("\n".join(lines), encoding="utf-8")
    return path


def main():
    OUT.mkdir(exist_ok=True)
    wb = Workbook()
    build_main(wb)
    build_scoring(wb)
    build_reasons(wb)
    build_cost(wb)
    build_scenarios(wb)
    build_excluded(wb)
    build_evidence(wb)
    xlsx = OUT / "press-and-hold-captcha-analysis.xlsx"
    wb.save(xlsx)
    csv_path = build_csv()
    md_path = build_md()
    print("generated:", xlsx, csv_path, md_path)


if __name__ == "__main__":
    main()

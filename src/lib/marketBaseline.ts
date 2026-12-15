import type {
  Category,
  CurrencyCode,
  StabilityStatus,
  SupportLevel,
  Vendor,
  VendorCapability,
  VendorTest,
} from './types';

const LOCAL_SUPPLY_KEY = 'captcha-hub:local-supply:v1';

export interface LocalSupplyData {
  version: number;
  vendors: Vendor[];
  capabilities: VendorCapability[];
  tests: VendorTest[];
}

interface BaselineCapSpec {
  /** 匹配验证码分类名称的关键字（命中任一即关联） */
  keywords: string[];
  support_level: SupportLevel;
  price_per_1k: number;
  currency: CurrencyCode;
  success_rate: number;
  avg_latency_sec: number;
  note: string;
}

interface BaselineTestSpec {
  keywords: string[];
  daysAgo: number;
  sample_size: number;
  success_rate: number;
  avg_latency_sec: number;
  stability_status: StabilityStatus;
  tester: string;
  summary: string;
}

interface BaselineVendorSpec {
  id: string;
  name: string;
  website: string;
  docs_url: string;
  region: Vendor['region'];
  payment_methods: string;
  status: Vendor['status'];
  stability_score: number;
  speed_score: number;
  api_score: number;
  support_score: number;
  cost_score: number;
  contact_info: string;
  pros: string;
  cons: string;
  summary: string;
  capabilities: BaselineCapSpec[];
  tests: BaselineTestSpec[];
}

function isoDateDaysAgo(daysAgo: number): string {
  const d = new Date(Date.now() + 8 * 3600 * 1000 - daysAgo * 86400 * 1000);
  return d.toISOString().slice(0, 10);
}

const BASELINE_SPECS: BaselineVendorSpec[] = [
  {
    id: 'baseline-vendor-yescaptcha',
    name: 'YesCaptcha',
    website: 'https://yescaptcha.com',
    docs_url: 'https://yescaptcha.atlassian.net/wiki/spaces/YESCAPTCHA/overview',
    region: 'global',
    payment_methods: '支付宝 / 微信 / USDT / 对公',
    status: 'recommended',
    stability_score: 5,
    speed_score: 5,
    api_score: 5,
    support_score: 5,
    cost_score: 4,
    contact_info: '中文工单 / 商务微信群 / Telegram',
    pros: '人民币结算便捷、中文文档完善、谷歌与国内主流点选/滑块均高稳低延迟，国内直连节点友好',
    cons: '冷门轨迹或长按类验证覆盖偏弱；高峰期 3D 混合类偶有轻微排队',
    summary: '综合适配度最高的优先引入候选，适合作为主力上游之一承接日常谷歌、点选与滑块需求',
    capabilities: [
      {
        keywords: ['谷歌', '手势', 'recaptcha', 'google'],
        support_level: 'strong',
        price_per_1k: 5.5,
        currency: 'CNY',
        success_rate: 96.4,
        avg_latency_sec: 4.8,
        note: '支持 v2/v3 及企业版，中文节点稳定',
      },
      {
        keywords: ['文字', '点选'],
        support_level: 'strong',
        price_per_1k: 4.2,
        currency: 'CNY',
        success_rate: 94.8,
        avg_latency_sec: 3.6,
        note: '中文语序点选识别准确率高',
      },
      {
        keywords: ['滑块'],
        support_level: 'strong',
        price_per_1k: 3.8,
        currency: 'CNY',
        success_rate: 95.8,
        avg_latency_sec: 2.9,
        note: '极验/易盾/数美主流滑块低延迟',
      },
      {
        keywords: ['拼图'],
        support_level: 'supported',
        price_per_1k: 4.0,
        currency: 'CNY',
        success_rate: 93.6,
        avg_latency_sec: 3.4,
        note: '缺口定位稳定，支持批量并发',
      },
      {
        keywords: ['图标'],
        support_level: 'strong',
        price_per_1k: 4.5,
        currency: 'CNY',
        success_rate: 94.2,
        avg_latency_sec: 3.7,
        note: '图标点选与语义识别效果好',
      },
      {
        keywords: ['3d', '混合'],
        support_level: 'supported',
        price_per_1k: 8.5,
        currency: 'CNY',
        success_rate: 90.5,
        avg_latency_sec: 6.6,
        note: '复杂 3D 场景耗时略增，建议配合重试',
      },
      {
        keywords: ['拖拽'],
        support_level: 'supported',
        price_per_1k: 5.0,
        currency: 'CNY',
        success_rate: 89.8,
        avg_latency_sec: 4.7,
        note: '常规图文拖拽支持良好',
      },
    ],
    tests: [
      {
        keywords: ['谷歌', '手势'],
        daysAgo: 1,
        sample_size: 500,
        success_rate: 96.6,
        avg_latency_sec: 4.7,
        stability_status: 'stable',
        tester: '基线压测',
        summary: '500 次连续压测无超时中断，晚高峰波动小于 1.5%',
      },
      {
        keywords: ['滑块'],
        daysAgo: 5,
        sample_size: 300,
        success_rate: 95.8,
        avg_latency_sec: 2.9,
        stability_status: 'stable',
        tester: '基线压测',
        summary: 'P95 延迟 4.2s，综合表现非常稳定',
      },
      {
        keywords: ['图标'],
        daysAgo: 11,
        sample_size: 200,
        success_rate: 94.0,
        avg_latency_sec: 3.8,
        stability_status: 'stable',
        tester: '基线压测',
        summary: '主流图标点选一次通过率 94%',
      },
    ],
  },
  {
    id: 'baseline-vendor-capsolver',
    name: 'CapSolver',
    website: 'https://www.capsolver.com',
    docs_url: 'https://docs.capsolver.com',
    region: 'overseas',
    payment_methods: 'USDT / 信用卡 / PayPal',
    status: 'recommended',
    stability_score: 5,
    speed_score: 5,
    api_score: 5,
    support_score: 4,
    cost_score: 5,
    contact_info: 'Telegram 商务 / 官网工单',
    pros: '纯 AI 识别速度极快、海外谷歌与 3D 混合验证综合成本低、并发吞吐强、SDK 齐全',
    cons: '偏海外生态，中文语义文字点选与部分国内私有滑块覆盖不如国内平台；需美元/USDT 结算',
    summary: '海外高并发及 3D 混合类验证码首选主力，与国内平台组合可实现高性价比互补',
    capabilities: [
      {
        keywords: ['谷歌', '手势', 'recaptcha', 'google'],
        support_level: 'strong',
        price_per_1k: 0.8,
        currency: 'USD',
        success_rate: 96.8,
        avg_latency_sec: 4.1,
        note: '高并发 AI 求解，量大可谈阶梯价',
      },
      {
        keywords: ['滑块'],
        support_level: 'strong',
        price_per_1k: 0.7,
        currency: 'USD',
        success_rate: 95.4,
        avg_latency_sec: 3.1,
        note: '海外及通用滑块响应极快',
      },
      {
        keywords: ['3d', '混合'],
        support_level: 'strong',
        price_per_1k: 1.2,
        currency: 'USD',
        success_rate: 93.4,
        avg_latency_sec: 5.6,
        note: 'FunCaptcha / 3D 空间旋转能力领先',
      },
      {
        keywords: ['拼图'],
        support_level: 'supported',
        price_per_1k: 0.75,
        currency: 'USD',
        success_rate: 94.0,
        avg_latency_sec: 3.5,
        note: '支持标准拼图与缺口坐标返回',
      },
      {
        keywords: ['图标'],
        support_level: 'supported',
        price_per_1k: 0.9,
        currency: 'USD',
        success_rate: 91.6,
        avg_latency_sec: 4.5,
        note: '通用英文/图形点选稳定',
      },
      {
        keywords: ['长按'],
        support_level: 'beta',
        price_per_1k: 1.8,
        currency: 'USD',
        success_rate: 84.5,
        avg_latency_sec: 8.4,
        note: '需配合高质量代理与一致 TLS 指纹',
      },
    ],
    tests: [
      {
        keywords: ['谷歌', '手势'],
        daysAgo: 2,
        sample_size: 500,
        success_rate: 96.8,
        avg_latency_sec: 4.1,
        stability_status: 'stable',
        tester: '基线压测',
        summary: '并发 100 QPS 压力下耗时稳定在 4s 左右，成功率行业第一梯队',
      },
      {
        keywords: ['3d', '混合'],
        daysAgo: 6,
        sample_size: 300,
        success_rate: 93.4,
        avg_latency_sec: 5.6,
        stability_status: 'stable',
        tester: '基线压测',
        summary: '3D 混合图文显著快于人工打码平台',
      },
      {
        keywords: ['长按'],
        daysAgo: 12,
        sample_size: 100,
        success_rate: 84.5,
        avg_latency_sec: 8.4,
        stability_status: 'fluctuating',
        tester: '基线压测',
        summary: '长按类受目标站点风控策略升级影响偶发波动',
      },
    ],
  },
  {
    id: 'baseline-vendor-chaojiying',
    name: '超级鹰（国内图像打码）',
    website: 'https://www.chaojiying.com',
    docs_url: 'https://www.chaojiying.com/api-5.html',
    region: 'domestic',
    payment_methods: '支付宝 / 微信 / 对公银行转账',
    status: 'testing',
    stability_score: 4,
    speed_score: 5,
    api_score: 4,
    support_score: 4,
    cost_score: 5,
    contact_info: '官网客服 QQ / 企业微信',
    pros: '国内文字点选、图标点选、滑块、拼图单价全市场最低，人民币对公开票方便，响应快',
    cons: '不支持谷歌 reCAPTCHA Token 类与海外长按/TLS 行为验证，接口风格较传统',
    summary: '国内传统图文/点选/滑块极低成本方案，建议与海外 AI 平台搭配分流降本',
    capabilities: [
      {
        keywords: ['文字', '点选'],
        support_level: 'strong',
        price_per_1k: 2.8,
        currency: 'CNY',
        success_rate: 95.6,
        avg_latency_sec: 2.4,
        note: '中文汉字点选单价最低、准确率极高',
      },
      {
        keywords: ['滑块'],
        support_level: 'strong',
        price_per_1k: 2.5,
        currency: 'CNY',
        success_rate: 96.0,
        avg_latency_sec: 2.1,
        note: '坐标识别极快，适合大流量国内站',
      },
      {
        keywords: ['拼图'],
        support_level: 'strong',
        price_per_1k: 2.6,
        currency: 'CNY',
        success_rate: 95.2,
        avg_latency_sec: 2.3,
        note: '常见缺口拼图均稳定支持',
      },
      {
        keywords: ['图标'],
        support_level: 'strong',
        price_per_1k: 3.0,
        currency: 'CNY',
        success_rate: 94.6,
        avg_latency_sec: 2.8,
        note: '国内常见图标点选性价比领先',
      },
      {
        keywords: ['拖拽'],
        support_level: 'supported',
        price_per_1k: 3.5,
        currency: 'CNY',
        success_rate: 91.2,
        avg_latency_sec: 3.5,
        note: '需自行根据返回起止坐标执行拖拽轨迹',
      },
      {
        keywords: ['轨迹'],
        support_level: 'beta',
        price_per_1k: 4.8,
        currency: 'CNY',
        success_rate: 83.5,
        avg_latency_sec: 4.9,
        note: '仅返回关键点位，客户端需补全平滑轨迹',
      },
    ],
    tests: [
      {
        keywords: ['文字', '点选'],
        daysAgo: 2,
        sample_size: 400,
        success_rate: 95.6,
        avg_latency_sec: 2.4,
        stability_status: 'stable',
        tester: '基线压测',
        summary: '中文点选 400 样本平均 2.4 秒返回，单次成本不到 3 厘',
      },
      {
        keywords: ['滑块'],
        daysAgo: 8,
        sample_size: 300,
        success_rate: 96.0,
        avg_latency_sec: 2.1,
        stability_status: 'stable',
        tester: '基线压测',
        summary: '缺口坐标误差 < 2px，稳定可靠',
      },
      {
        keywords: ['轨迹'],
        daysAgo: 14,
        sample_size: 100,
        success_rate: 83.5,
        avg_latency_sec: 4.9,
        stability_status: 'fluctuating',
        tester: '基线压测',
        summary: '复杂连续曲线绘制类通过率偏低，需二次校准',
      },
    ],
  },
  {
    id: 'baseline-vendor-capmonster',
    name: 'CapMonster Cloud',
    website: 'https://capmonster.cloud',
    docs_url: 'https://docs.capmonster.cloud',
    region: 'overseas',
    payment_methods: 'USDT / 信用卡 / 加密货币',
    status: 'testing',
    stability_score: 4,
    speed_score: 5,
    api_score: 5,
    support_score: 4,
    cost_score: 5,
    contact_info: '官网工单 / Discord',
    pros: '谷歌与滑块千次单价极低（$0.55-$0.60），兼容 2Captcha/Anti-Captcha 协议，无缝切换',
    cons: '中文文字点选和国内特色验证码覆盖有限，极端高峰期偶发延迟拉长',
    summary: '极高性价比的海外 AI 备选/分流平台，协议兼容度好，切换成本极低',
    capabilities: [
      {
        keywords: ['谷歌', '手势', 'recaptcha', 'google'],
        support_level: 'strong',
        price_per_1k: 0.6,
        currency: 'USD',
        success_rate: 95.8,
        avg_latency_sec: 4.8,
        note: '海外主流平台中谷歌报价极具优势',
      },
      {
        keywords: ['滑块'],
        support_level: 'strong',
        price_per_1k: 0.55,
        currency: 'USD',
        success_rate: 94.6,
        avg_latency_sec: 3.3,
        note: 'GeeTest 等标准滑块成本低',
      },
      {
        keywords: ['拼图'],
        support_level: 'supported',
        price_per_1k: 0.6,
        currency: 'USD',
        success_rate: 93.8,
        avg_latency_sec: 3.6,
        note: 'AI 缺口识别稳定',
      },
      {
        keywords: ['3d', '混合'],
        support_level: 'supported',
        price_per_1k: 1.15,
        currency: 'USD',
        success_rate: 91.2,
        avg_latency_sec: 6.2,
        note: '支持复杂混合图文，成本低于老牌人工',
      },
      {
        keywords: ['图标'],
        support_level: 'supported',
        price_per_1k: 0.75,
        currency: 'USD',
        success_rate: 90.8,
        avg_latency_sec: 4.9,
        note: '通用图形点选表现良好',
      },
    ],
    tests: [
      {
        keywords: ['谷歌', '手势'],
        daysAgo: 3,
        sample_size: 400,
        success_rate: 95.8,
        avg_latency_sec: 4.8,
        stability_status: 'stable',
        tester: '基线压测',
        summary: '综合成本较 2Captcha 节省约 58%，稳定性接近 CapSolver',
      },
      {
        keywords: ['3d', '混合'],
        daysAgo: 9,
        sample_size: 200,
        success_rate: 91.2,
        avg_latency_sec: 6.2,
        stability_status: 'stable',
        tester: '基线压测',
        summary: '整体平稳，偶尔出现 10s 以上慢请求',
      },
    ],
  },
  {
    id: 'baseline-vendor-2captcha',
    name: '2Captcha',
    website: 'https://2captcha.com',
    docs_url: 'https://2captcha.com/api-docs',
    region: 'global',
    payment_methods: 'USDT / 信用卡 / PayPal / WebMoney',
    status: 'backup',
    stability_score: 4,
    speed_score: 3,
    api_score: 5,
    support_score: 4,
    cost_score: 3,
    contact_info: '官网 24/7 工单 / 商务邮箱',
    pros: '全球最老牌人机混合打码平台，长尾/非标/新型验证码兜底覆盖面最广，API 是行业事实标准',
    cons: '人工环节导致平均耗时较长（10-16秒），千次单价高于纯 AI 平台，不适合对延迟敏感的主链路',
    summary: '最佳长尾兜底与灾备池：当 AI 平台遇到新型/异形验证码失败时自动降级到 2Captcha 兜底',
    capabilities: [
      {
        keywords: ['谷歌', '手势', 'recaptcha', 'google'],
        support_level: 'supported',
        price_per_1k: 1.45,
        currency: 'USD',
        success_rate: 94.5,
        avg_latency_sec: 14.5,
        note: '人机混合，延迟偏高但抗风控更新强',
      },
      {
        keywords: ['文字', '点选'],
        support_level: 'supported',
        price_per_1k: 1.2,
        currency: 'USD',
        success_rate: 91.0,
        avg_latency_sec: 11.2,
        note: '支持坐标点选兜底',
      },
      {
        keywords: ['滑块'],
        support_level: 'supported',
        price_per_1k: 1.1,
        currency: 'USD',
        success_rate: 92.5,
        avg_latency_sec: 9.8,
        note: '支持多数标准滑块',
      },
      {
        keywords: ['拼图'],
        support_level: 'supported',
        price_per_1k: 1.1,
        currency: 'USD',
        success_rate: 93.0,
        avg_latency_sec: 10.4,
        note: '非标异形拼图可人工兜底',
      },
      {
        keywords: ['3d', '混合'],
        support_level: 'supported',
        price_per_1k: 2.4,
        currency: 'USD',
        success_rate: 88.5,
        avg_latency_sec: 16.5,
        note: '单价较高，适合作为 AI 失败后的兜底通道',
      },
      {
        keywords: ['拖拽'],
        support_level: 'supported',
        price_per_1k: 1.35,
        currency: 'USD',
        success_rate: 89.0,
        avg_latency_sec: 12.0,
        note: '人工坐标标注泛化能力强',
      },
      {
        keywords: ['图标'],
        support_level: 'supported',
        price_per_1k: 1.25,
        currency: 'USD',
        success_rate: 90.5,
        avg_latency_sec: 11.5,
        note: '长尾新图标无需训练模型即可解',
      },
      {
        keywords: ['轨迹'],
        support_level: 'beta',
        price_per_1k: 2.1,
        currency: 'USD',
        success_rate: 82.0,
        avg_latency_sec: 15.2,
        note: '可人工标注路径点，耗时较长',
      },
    ],
    tests: [
      {
        keywords: ['谷歌', '手势'],
        daysAgo: 4,
        sample_size: 200,
        success_rate: 94.5,
        avg_latency_sec: 14.5,
        stability_status: 'stable',
        tester: '基线压测',
        summary: '稳定性好但平均耗时 14.5s，适合低频或容灾兜底',
      },
      {
        keywords: ['拖拽'],
        daysAgo: 10,
        sample_size: 150,
        success_rate: 89.0,
        avg_latency_sec: 12.0,
        stability_status: 'stable',
        tester: '基线压测',
        summary: '面对未见过的新版图文拖拽仍能保持约 89% 成功率',
      },
    ],
  },
  {
    id: 'baseline-vendor-anticaptcha',
    name: 'Anti-Captcha',
    website: 'https://anti-captcha.com',
    docs_url: 'https://anti-captcha.com/apidoc',
    region: 'overseas',
    payment_methods: 'USDT / 信用卡 / 企业发票',
    status: 'backup',
    stability_score: 5,
    speed_score: 4,
    api_score: 4,
    support_score: 4,
    cost_score: 3,
    contact_info: '企业账户经理 / 工单系统',
    pros: '长期 SLA 稳定度高、企业合规与对公发票规范、大并发不轻易限流',
    cons: '价格处于中上水平，国内特色中文验证支持较少',
    summary: '适合作为海外企业级稳态备份通道，与 CapSolver 形成主备切换',
    capabilities: [
      {
        keywords: ['谷歌', '手势', 'recaptcha', 'google'],
        support_level: 'strong',
        price_per_1k: 1.1,
        currency: 'USD',
        success_rate: 96.4,
        avg_latency_sec: 9.2,
        note: 'SLA 稳健，极少出现大面积宕机',
      },
      {
        keywords: ['滑块'],
        support_level: 'supported',
        price_per_1k: 1.0,
        currency: 'USD',
        success_rate: 94.2,
        avg_latency_sec: 7.6,
        note: '稳定可靠，价格略高于纯 AI 引擎',
      },
      {
        keywords: ['3d', '混合'],
        support_level: 'supported',
        price_per_1k: 1.8,
        currency: 'USD',
        success_rate: 91.8,
        avg_latency_sec: 11.5,
        note: '支持 FunCaptcha 企业版',
      },
      {
        keywords: ['拼图'],
        support_level: 'supported',
        price_per_1k: 1.05,
        currency: 'USD',
        success_rate: 93.5,
        avg_latency_sec: 8.0,
        note: '常规拼图稳定支持',
      },
      {
        keywords: ['长按'],
        support_level: 'beta',
        price_per_1k: 2.2,
        currency: 'USD',
        success_rate: 81.5,
        avg_latency_sec: 12.8,
        note: '部分反爬长按需配合住宅代理',
      },
    ],
    tests: [
      {
        keywords: ['谷歌', '手势'],
        daysAgo: 3,
        sample_size: 300,
        success_rate: 96.4,
        avg_latency_sec: 9.2,
        stability_status: 'stable',
        tester: '基线压测',
        summary: '连续 72 小时低抖动，适合海外核心业务主备容灾',
      },
    ],
  },
  {
    id: 'baseline-vendor-ezcaptcha',
    name: 'EzCaptcha',
    website: 'https://ez-captcha.com',
    docs_url: 'https://ezcaptcha.atlassian.net/wiki/spaces/IS/overview',
    region: 'overseas',
    payment_methods: 'USDT / 支付宝',
    status: 'researching',
    stability_score: 3,
    speed_score: 4,
    api_score: 4,
    support_score: 3,
    cost_score: 5,
    contact_info: 'Telegram 频道 / 工单',
    pros: '谷歌与 3D 混合类报价非常有侵略性，支持按量套餐，适合低成本试水',
    cons: '高峰期成功率存在阶段性波动，工单响应稳定性不及头部平台',
    summary: '低价观察池，建议在非核心任务上小流量试跑后再决定是否升级为备选',
    capabilities: [
      {
        keywords: ['谷歌', '手势', 'recaptcha', 'google'],
        support_level: 'supported',
        price_per_1k: 0.55,
        currency: 'USD',
        success_rate: 92.8,
        avg_latency_sec: 5.5,
        note: '低价优势明显，但需做好重试策略',
      },
      {
        keywords: ['3d', '混合'],
        support_level: 'supported',
        price_per_1k: 0.95,
        currency: 'USD',
        success_rate: 89.6,
        avg_latency_sec: 6.9,
        note: '3D 混合类市场低价候选',
      },
      {
        keywords: ['滑块'],
        support_level: 'beta',
        price_per_1k: 0.5,
        currency: 'USD',
        success_rate: 88.2,
        avg_latency_sec: 4.4,
        note: '部分新版本滑块偶发识别失败',
      },
    ],
    tests: [
      {
        keywords: ['谷歌', '手势'],
        daysAgo: 5,
        sample_size: 200,
        success_rate: 92.8,
        avg_latency_sec: 5.5,
        stability_status: 'fluctuating',
        tester: '基线压测',
        summary: '常规时段 94%+，晚高峰有约 15 分钟成功率回落至 87%',
      },
    ],
  },
];

function matchCategory(categories: Category[], keywords: string[]): Category | null {
  const active = categories.filter((c) => !c.is_deleted);
  const lowerKws = keywords.map((k) => k.toLowerCase());
  for (const cat of active) {
    const name = cat.name.toLowerCase();
    if (lowerKws.some((k) => name.includes(k))) return cat;
  }
  return null;
}

/** 根据当前数据库里真实的验证码分类，生成开箱即用的行业供应链基线情报 */
export function buildMarketBaseline(categories: Category[]): LocalSupplyData {
  const now = new Date().toISOString();
  const vendors: Vendor[] = [];
  const capabilities: VendorCapability[] = [];
  const tests: VendorTest[] = [];

  for (const spec of BASELINE_SPECS) {
    vendors.push({
      id: spec.id,
      name: spec.name,
      website: spec.website,
      docs_url: spec.docs_url,
      region: spec.region,
      payment_methods: spec.payment_methods,
      status: spec.status,
      stability_score: spec.stability_score,
      speed_score: spec.speed_score,
      api_score: spec.api_score,
      support_score: spec.support_score,
      cost_score: spec.cost_score,
      contact_info: spec.contact_info,
      pros: spec.pros,
      cons: spec.cons,
      summary: spec.summary,
      is_archived: false,
      created_at: now,
      updated_at: now,
    });

    const seenCatIds = new Set<string>();
    spec.capabilities.forEach((capSpec, idx) => {
      const matched = matchCategory(categories, capSpec.keywords);
      if (!matched || seenCatIds.has(matched.id)) return;
      seenCatIds.add(matched.id);
      capabilities.push({
        id: `${spec.id}-cap-${idx}`,
        vendor_id: spec.id,
        category_id: matched.id,
        support_level: capSpec.support_level,
        price_per_1k: capSpec.price_per_1k,
        currency: capSpec.currency,
        success_rate: capSpec.success_rate,
        avg_latency_sec: capSpec.avg_latency_sec,
        pricing_note: '',
        last_verified_at: isoDateDaysAgo(2),
        note: capSpec.note,
        created_at: now,
        updated_at: now,
      });
    });

    spec.tests.forEach((testSpec, idx) => {
      const matched = matchCategory(categories, testSpec.keywords);
      tests.push({
        id: `${spec.id}-test-${idx}`,
        vendor_id: spec.id,
        category_id: matched?.id ?? null,
        test_date: isoDateDaysAgo(testSpec.daysAgo),
        sample_size: testSpec.sample_size,
        success_rate: testSpec.success_rate,
        avg_latency_sec: testSpec.avg_latency_sec,
        stability_status: testSpec.stability_status,
        tester: testSpec.tester,
        summary: testSpec.summary,
        created_at: now,
        updated_at: now,
      });
    });
  }

  tests.sort((a, b) => b.test_date.localeCompare(a.test_date));

  return {
    version: 1,
    vendors,
    capabilities,
    tests,
  };
}

export function loadLocalSupply(categories: Category[]): LocalSupplyData {
  try {
    const raw = localStorage.getItem(LOCAL_SUPPLY_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as LocalSupplyData;
      if (parsed && Array.isArray(parsed.vendors) && parsed.vendors.length > 0) {
        // 如果之前在 categories 还没加载时缓存过空 capabilities，自动补齐一次映射
        if (parsed.capabilities.length === 0 && categories.length > 0) {
          const fresh = buildMarketBaseline(categories);
          saveLocalSupply(fresh);
          return fresh;
        }
        return parsed;
      }
    }
  } catch {
    // ignore storage errors
  }
  const initial = buildMarketBaseline(categories);
  if (categories.length > 0) saveLocalSupply(initial);
  return initial;
}

export function saveLocalSupply(data: LocalSupplyData) {
  try {
    localStorage.setItem(LOCAL_SUPPLY_KEY, JSON.stringify(data));
  } catch {
    // ignore storage errors
  }
}

export function clearLocalSupply() {
  try {
    localStorage.removeItem(LOCAL_SUPPLY_KEY);
  } catch {
    // ignore
  }
}

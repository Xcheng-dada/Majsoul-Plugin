import path from 'path'
import fs from 'fs'
import { fileURLToPath } from 'url'
import { FEATURE_CONFIG_DEFAULTS } from './utils/Config.js'

// 支持锅巴（Guoba-Plugin）后台管理插件配置。
// 锅巴会扫描插件根目录的 guoba.support.js，载入 supportGuoba 暴露的配置项。

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const PROTOCOL_CFG_PATH = path.join(__dirname, 'config/majsoul-protocol.json')
const FEATURE_CFG_PATH = path.join(__dirname, 'config/config.json')

// 协议通道配置默认值，文件缺失/损坏时兜底
const DEFAULT_PROTOCOL_CONFIG = {
  enabled: true,
  mode: 'js',
  baseUrl: 'http://127.0.0.1:5088',
  apiKey: '',
  timeoutMs: 20000,
  autoLaunch: true,
  apiDir: 'api'
}

function readJson (filePath, fallback) {
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'))
  } catch {
    return { ...fallback }
  }
}

export function supportGuoba () {
  return {
    pluginInfo: {
      name: 'Majsoul-Plugin',
      title: '雀魂插件',
      description: '雀魂多功能插件：查询/牌谱Review/场况/抽卡/订阅播报',
      author: '小橙c',
      authorLink: 'https://github.com/Xcheng-dada',
      link: 'https://github.com/Xcheng-dada/Majsoul-Plugin',
      isV3: true,
      isV2: false,
      // 配置项大于等于 3 个时自动显示在左侧菜单
      showInMenu: 'auto',
      icon: 'mdi:cards-playing-outline',
      iconColor: '#3b82f6',
      iconPath: path.join(__dirname, 'resources/help/texture2d/ICON.png')
    },
    configInfo: {
      schemas: [
        {
          label: '协议通道',
          component: 'SOFT_GROUP_BEGIN'
        },
        {
          field: 'enabled',
          label: '启用取谱',
          bottomHelpMessage: '是否通过协议通道拉取牌谱与玩家数据',
          component: 'Switch'
        },
        {
          field: 'mode',
          label: '通道模式',
          bottomHelpMessage: 'js = 内置纯 JS 网关直连雀魂官方服务器（不需要本地 API 程序，推荐）；local = 本地 API 通道（Majsoul.ProtocolLogin.Api，Windows/Linux 均有程序，127.0.0.1:5088）',
          component: 'Select',
          componentProps: {
            options: [
              { label: 'js（内置纯 JS 通道，推荐）', value: 'js' },
              { label: 'local（本地 API 程序）', value: 'local' }
            ],
            placeholder: 'js'
          }
        },
        {
          field: 'baseUrl',
          label: 'API 地址',
          bottomHelpMessage: '【仅 local 模式】本地 API 服务地址，默认 http://127.0.0.1:5088。js 模式下此项无效',
          component: 'Input',
          componentProps: {
            placeholder: 'http://127.0.0.1:5088'
          }
        },
        {
          field: 'apiKey',
          label: 'API 密钥',
          bottomHelpMessage: '本地 API 需要鉴权时填写，通过 X-Api-Key 请求头发送，一般留空即可',
          component: 'Input',
          componentProps: {
            placeholder: '可留空'
          }
        },
        {
          field: 'timeoutMs',
          label: '请求超时（毫秒）',
          bottomHelpMessage: '本地 API 请求超时时间，默认 20000',
          component: 'InputNumber',
          componentProps: {
            min: 1000,
            step: 1000,
            placeholder: '20000'
          }
        },
        {
          field: 'autoLaunch',
          label: '自动拉起 API 程序',
          bottomHelpMessage: '【仅 local 模式】API 未运行时是否自动启动本地 API 程序。js 模式下永不拉起外部程序',
          component: 'Switch'
        },
        {
          field: 'apiDir',
          label: 'API 程序目录',
          bottomHelpMessage: '【仅 local 模式】存放 Majsoul.ProtocolLogin.Api 可执行文件的目录，相对插件根目录或绝对路径',
          component: 'Input',
          componentProps: {
            placeholder: 'api'
          }
        },
        {
          label: '功能配置',
          component: 'SOFT_GROUP_BEGIN'
        },
        {
          label: '抽卡经济',
          component: 'SOFT_GROUP_BEGIN'
        },
        {
          field: 'signJadeMin',
          label: '签到辉玉下限',
          bottomHelpMessage: '每日签到随机获得的辉玉下限，默认 150',
          component: 'InputNumber',
          componentProps: {
            min: 0,
            placeholder: '150'
          }
        },
        {
          field: 'signJadeMax',
          label: '签到辉玉上限',
          bottomHelpMessage: '每日签到随机获得的辉玉上限，默认 250',
          component: 'InputNumber',
          componentProps: {
            min: 0,
            placeholder: '250'
          }
        },
        {
          field: 'signCritRate',
          label: '签到暴击概率（%）',
          bottomHelpMessage: '签到辉玉触发暴击的概率，暴击时当日辉玉翻倍，默认 8%',
          component: 'InputNumber',
          componentProps: {
            min: 0,
            max: 100,
            placeholder: '8'
          }
        },
        {
          field: 'singleGachaJade',
          label: '单抽辉玉价格',
          bottomHelpMessage: '#雀魂寻觅 使用辉玉单抽的价格，默认 200',
          component: 'InputNumber',
          componentProps: {
            min: 1,
            placeholder: '200'
          }
        },
        {
          field: 'tenGachaJade',
          label: '十连辉玉价格',
          bottomHelpMessage: '#雀魂十连 使用辉玉十连的价格，默认 1800',
          component: 'InputNumber',
          componentProps: {
            min: 1,
            placeholder: '1800'
          }
        },
        {
          field: 'halfHourSinglePullLimit',
          label: '单抽上限/30分钟（次）',
          bottomHelpMessage: '每人每 30 分钟最多单抽次数，防止刷屏；0 表示不限制，默认 3',
          component: 'InputNumber',
          componentProps: {
            min: 0,
            placeholder: '3'
          }
        },
        {
          field: 'halfHourTenPullLimit',
          label: '十连上限/30分钟（次）',
          bottomHelpMessage: '每人每 30 分钟最多十连次数，防止刷屏；0 表示不限制，默认 3',
          component: 'InputNumber',
          componentProps: {
            min: 0,
            placeholder: '3'
          }
        },
        {
          field: 'faithNormalCost',
          label: '信仰兑换普通雀士',
          bottomHelpMessage: '#雀魂兑换 普通雀士所需的信仰值，默认 150',
          component: 'InputNumber',
          componentProps: {
            min: 1,
            placeholder: '150'
          }
        },
        {
          field: 'faithLimitedCost',
          label: '信仰兑换限定雀士',
          bottomHelpMessage: '#雀魂兑换 限定雀士所需的信仰值，默认 300',
          component: 'InputNumber',
          componentProps: {
            min: 1,
            placeholder: '300'
          }
        },
        {
          field: 'faithDiscountStart',
          label: '常驻雀士兑换折扣开始',
          bottomHelpMessage: '限时活动：北京时间，格式 2027-01-01 11:00；留空或与结束时间填错则活动关闭',
          component: 'Input',
          componentProps: {
            placeholder: '2027-01-01 11:00'
          }
        },
        {
          field: 'faithDiscountEnd',
          label: '常驻雀士兑换折扣结束',
          bottomHelpMessage: '限时活动结束时间（北京时间），格式 2027-01-13 04:59；只写到分钟时该整分钟仍算活动内',
          component: 'Input',
          componentProps: {
            placeholder: '2027-01-13 04:59'
          }
        },
        {
          field: 'faithDiscountPercent',
          label: '常驻雀士兑换折扣（%）',
          bottomHelpMessage: '活动期间常驻雀士兑换价为原价的百分比：8 折填 80（默认 80）；每人活动期内限用 1 次；折扣范围为 2025-12-31 前常驻雀士（同命运初逢，不含 2026 年新增）',
          component: 'InputNumber',
          componentProps: {
            min: 1,
            max: 100,
            placeholder: '80'
          }
        },
        {
          field: 'subscribeInterval4',
          label: '四麻订阅检查间隔（分钟）',
          bottomHelpMessage: '订阅播报每多久检查一次四麻新对局，默认 3 分钟',
          component: 'InputNumber',
          componentProps: {
            min: 1,
            placeholder: '3'
          }
        },
        {
          field: 'subscribeInterval3',
          label: '三麻订阅检查间隔（分钟）',
          bottomHelpMessage: '订阅播报每多久检查一次三麻新对局，默认 5 分钟',
          component: 'InputNumber',
          componentProps: {
            min: 1,
            placeholder: '5'
          }
        },
        {
          label: '牌谱屋请求',
          component: 'SOFT_GROUP_BEGIN'
        },
        {
          field: 'paipuHosts',
          label: '牌谱屋节点',
          bottomHelpMessage: '多个节点用英文逗号分隔。节点由牌谱屋作者按 token 授权，默认只用主节点 5-data.amae-koromo.com；其他节点实测不稳定且易触发 429，未获作者许可请勿添加',
          component: 'Input',
          componentProps: {
            placeholder: '5-data.amae-koromo.com'
          }
        },
        {
          field: 'paipuTimeout',
          label: '牌谱屋请求超时（毫秒）',
          bottomHelpMessage: '牌谱屋对局记录接口响应波动很大（实测同一请求 0.5s~10s，偶发 20s+），超时过短会把其实能通的请求判为失败。默认 30000',
          component: 'InputNumber',
          componentProps: {
            min: 1000,
            step: 1000,
            placeholder: '30000'
          }
        },
        {
          field: 'paipuMaxRetries',
          label: '牌谱屋请求重试次数',
          bottomHelpMessage: '单次请求失败后的最大尝试次数（与节点数量无关），默认 3',
          component: 'InputNumber',
          componentProps: {
            min: 1,
            max: 10,
            placeholder: '3'
          }
        },
        {
          field: 'paipuMaxPerMinute',
          label: '牌谱屋限流（次/分钟）',
          bottomHelpMessage: '牌谱屋作者要求最高 1 QPS（60 次/分钟），默认 30 留余量。调高可能导致 429 限流甚至封禁',
          component: 'InputNumber',
          componentProps: {
            min: 1,
            max: 60,
            placeholder: '30'
          }
        },
        {
          field: 'paipuCleanupDays',
          label: '牌谱自动清理天数',
          bottomHelpMessage: '超过该天数的旧牌谱与头像缓存会自动清理，默认 15 天',
          component: 'InputNumber',
          componentProps: {
            min: 1,
            placeholder: '15'
          }
        },
        {
          field: 'recordsLimit',
          label: '对局查询默认返回场数',
          bottomHelpMessage: '#雀魂对局 默认返回的场次数（上限 20），默认 5 场',
          component: 'InputNumber',
          componentProps: {
            min: 1,
            max: 20,
            placeholder: '5'
          }
        }
      ],
      // 获取配置数据（用于前端填充显示，合并本地 API 配置与功能配置）
      getConfigData () {
        const protocol = readJson(PROTOCOL_CFG_PATH, DEFAULT_PROTOCOL_CONFIG)
        const feature = readJson(FEATURE_CFG_PATH, FEATURE_CONFIG_DEFAULTS)
        return { ...protocol, ...feature }
      },
      // 保存配置（前端点确定后调用，按字段归属写入对应配置文件）
      setConfigData (data, { Result }) {
        const protocol = readJson(PROTOCOL_CFG_PATH, DEFAULT_PROTOCOL_CONFIG)
        const feature = readJson(FEATURE_CFG_PATH, FEATURE_CONFIG_DEFAULTS)
        for (const [keyPath, value] of Object.entries(data)) {
          if (Object.prototype.hasOwnProperty.call(DEFAULT_PROTOCOL_CONFIG, keyPath)) {
            protocol[keyPath] = value
          } else if (Object.prototype.hasOwnProperty.call(FEATURE_CONFIG_DEFAULTS, keyPath)) {
            feature[keyPath] = value
          }
        }
        fs.writeFileSync(PROTOCOL_CFG_PATH, JSON.stringify(protocol, null, 2), 'utf8')
        fs.writeFileSync(FEATURE_CFG_PATH, JSON.stringify(feature, null, 2), 'utf8')
        return Result.ok({}, '保存成功~')
      }
    }
  }
}

// plugins/Majsoul-Plugin/utils/MingyunPool.js
// 「命运初逢」限时活动池，樱花和竹林共用北京时间排期
// 官方规则：
//   - 寻觅前可选「命运初逢-樱花」或「命运初逢-竹林」两条路线
//   - 仅可十连寻觅，享受 8 折
//   - 至多 50 次寻觅必定获得 1 位未拥有的雀士
//   - 抽满 50 次后卡池立即关闭（该 QQ 账号无法再进入，自动回到默认池）
//   - 可寻觅范围为 2025-12-31 前已加入常驻寻觅的雀士（2026 年新增的 6 位不参与）
//   - 开始寻觅后路线锁定，不能再切换（按 QQ 账号记在设置表 mingyun_lock:<uid>）
//   - 保底进度记在 mingyun_pity:<uid>（累计未获得未拥有雀士的抽数，满 50 强制出）
//   - 累计寻觅次数记在 mingyun_pulls:<uid>（抽满 50 次后关闭）

export const MINGYUN_POOLS = {
  mingyun_female: { route: 'female', label: '樱花', title: '樱花 命运初逢', officialName: '命运初逢-樱花' },
  mingyun_male: { route: 'male', label: '竹林', title: '竹林 命运初逢', officialName: '命运初逢-竹林' }
};

// 2026 年新增、不参与「命运初逢」的常驻雀士（2025-12-31 之后加入常驻寻觅）
export const MINGYUN_EXCLUDED = ['筱原米亚', '金乌', '墨菲', '泠星', '阿南刻', '狛良'];

export const MINGYUN_PITY = 50;       // 至多 50 次必得 1 位未拥有雀士
export const MINGYUN_MAX_PULLS = 50;  // 抽满 50 次后卡池立即关闭（按 QQ 账号计）
export const MINGYUN_DISCOUNT = 0.8;  // 十连 8 折（原价 1800 → 1440）
const MINGYUN_START_TEXT = '2027-01-01 11:00';
export const MINGYUN_START_AT = Date.parse(MINGYUN_START_TEXT.replace(' ', 'T') + ':00+08:00');
export const MINGYUN_END_AT = new Date('2027-01-13T04:59:00+08:00').getTime();

export function getMingyunStatus (now = Date.now()) {
  if (now < MINGYUN_START_AT) {
    return { open: false, message: `「命运初逢」尚未开放，将于北京时间 ${MINGYUN_START_TEXT} 开放` };
  }
  if (now >= MINGYUN_END_AT) return { open: false, message: '「命运初逢」活动已结束' };
  return { open: true, message: '' };
}

export function isMingyunPool (poolId) {
  return typeof poolId === 'string' && Object.prototype.hasOwnProperty.call(MINGYUN_POOLS, poolId);
}

export function mingyunLockKey (userId) {
  return `mingyun_lock:${userId}`;
}

export function mingyunPityKey (userId) {
  return `mingyun_pity:${userId}`;
}

export function mingyunPullsKey (userId) {
  return `mingyun_pulls:${userId}`;
}

/**
 * 把用户输入（樱花/竹林/命运初逢-樱花/…）归一化成命运初逢池 ID
 * @param {string} input
 * @returns {'mingyun_female'|'mingyun_male'|null}
 */
export function mingyunPoolId (input) {
  const t = String(input || '').trim();
  if (!t) return null;
  if (/竹林|zhulin/i.test(t) || /^male$/i.test(t)) return 'mingyun_male';
  if (/樱花|sakura/i.test(t) || /^female$/i.test(t)) return 'mingyun_female';
  return null;
}

/**
 * 取命运初逢某条路线的雀士名单（已剔除 2026 年新增）
 * @param {object} pool gachaLoader() 的配置对象
 * @param {string} poolId mingyun_female / mingyun_male
 * @returns {string[]}
 */
export function mingyunRoster (pool, poolId) {
  const info = MINGYUN_POOLS[poolId];
  if (!info || !pool) return [];
  const list = pool[info.route];
  if (!Array.isArray(list)) return [];
  return list.filter(name => !MINGYUN_EXCLUDED.includes(name));
}

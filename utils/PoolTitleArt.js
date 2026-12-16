// plugins/Majsoul-Plugin/utils/PoolTitleArt.js
// 卡池标题艺术字素材映射：把卡池显示名映射到 resources/gacha/ 下的官方艺术字 PNG
// 素材名规则见 resources/gacha/ 目录（pool_<卡池标识>.png）
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { createCanvas } from '@napi-rs/canvas';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const GACHA_DIR = path.join(__dirname, '..', 'resources', 'gacha');

// 卡池显示名 → 艺术字文件名（按优先级从上到下匹配）
// 注意：更具体的名称必须排在更宽泛的名称之前（如「樱花烂漫Ⅰ」要先于「樱花烂漫」）
const TITLE_ART = [
  // ---- 贵人池（custom:<池名>，池名即艺术字内容，优先精确匹配）----
  // 贵人池标题会带「（樱花/竹林特别寻觅）」后缀，findPoolTitleArt 会先剥掉后缀再查这里
  ['赤影骁歌', 'pool_sakura_chiyin.png'],
  ['银雳蛇杞', 'pool_sakura_yinliang.png'],
  ['凤鸣竹云', 'pool_sakura_fengming.png'],
  ['早春魅影', 'pool_sakura_zaochun.png'],
  ['仲夏魅影', 'pool_sakura_zhongxia.png'],

  // ---- 新春甄选 ----
  ['新春甄选（樱花）', 'pool_xinchun_sakura.png'],
  ['新春甄选（竹林）', 'pool_xinchun_zhulin.png'],

  // ---- 定向寻觅 ----
  ['樱花 定向寻觅', 'pool_dingxiang_sakura.png'],
  ['竹林 定向寻觅', 'pool_dingxiang_zhulin.png'],
  ['定向寻觅', 'pool_dingxiang.png'],

  // ---- 常驻寻觅（樱花之路 / 竹林之路，官方带「-常驻寻觅-」小字）----
  ['樱花之路', 'pool_sakura_changzhu.png'],
  ['竹林之路', 'pool_zhulin_changzhu.png'],

  // ---- 命运初逢（新常规池系列：普通 / 樱花版 / 竹林版）----
  ['樱花 命运初逢', 'pool_sakura_mingyun.png'],
  ['竹林 命运初逢', 'pool_zhulin_mingyun.png'],
  ['命运初逢', 'pool_mingyun.png'],

  // ---- 樱花系列（带罗马数字的优先）----
  ['樱花烂漫Ⅳ', 'pool_sakura_lanman4.png'],
  ['樱花烂漫Ⅲ', 'pool_sakura_lanman3.png'],
  ['樱花烂漫Ⅱ', 'pool_sakura_lanman2.png'],
  ['樱花烂漫Ⅰ', 'pool_sakura_lanman1.png'],
  ['樱花烂漫', 'pool_sakura_lanman.png'],
  ['金秋魅影Ⅳ', 'pool_sakura_moying4.png'],
  ['金秋魅影Ⅲ', 'pool_sakura_moying3.png'],
  ['金秋魅影Ⅱ', 'pool_sakura_moying2.png'],
  ['金秋魅影Ⅰ', 'pool_sakura_moying1.png'],
  ['金秋魅影', 'pool_sakura_moying.png'],
  ['冬日魅影Ⅳ', 'pool_sakura_dongri4.png'],
  ['冬日魅影Ⅲ', 'pool_sakura_dongri3.png'],
  ['冬日魅影Ⅱ', 'pool_sakura_dongri2.png'],
  ['冬日魅影Ⅰ', 'pool_sakura_dongri1.png'],
  ['冬日魅影', 'pool_sakura_dongri.png'],

  // ---- 竹林系列 ----
  ['竹林深篁Ⅱ', 'pool_zhulin_shenhuang2.png'],
  ['竹林深篁Ⅰ', 'pool_zhulin_shenhuang1.png'],
  ['竹林深篁', 'pool_zhulin_shenhuang.png'],
  ['金秋华光Ⅱ', 'pool_zhulin_jinqiu2.png'],
  ['金秋华光Ⅰ', 'pool_zhulin_jinqiu1.png'],
  ['金秋华光', 'pool_zhulin_jinqiu.png'],
  ['冬日华光Ⅱ', 'pool_zhulin_dongri2.png'],
  ['冬日华光Ⅰ', 'pool_zhulin_dongri1.png'],
  ['冬日华光', 'pool_zhulin_dongri.png'],
  ['竹林早春', 'pool_zhulin_zaochun.png'],
  ['竹林仲夏', 'pool_zhulin_zhongxia.png'],

  // ---- 联动（樱花/竹林特别寻觅）----
  // ① 图片里已自带「特别寻觅 + 樱花/竹林 + 联动名」→ 整张直接画，不再补文字
  //    （芙莉莲的联动名在图里偏小，但确实存在，故也不需要补文字）
  ['蔚蓝档案（樱花特别寻觅）', 'pool_sakura_bluearchive.png'],
  ['蔚蓝档案（竹林特别寻觅）', 'pool_zhulin_bluearchive.png'],
  ['葬送的芙莉莲（樱花特别寻觅）', 'pool_sakura_collab_fulilian.png'],
  ['葬送的芙莉莲（竹林特别寻觅）', 'pool_zhulin_collab_fulilian.png'],
  // ② 以下素材只画「樱花/竹林 + 特别寻觅」，不含池名 → 只能当后缀用，
  //    池名由调用方补文字（联动池分男池/女池，只画联动名区分不出来）
  ['刀剑神域（樱花特别寻觅）', 'pool_sakura_special_daojian.png'],
  ['刀剑神域（竹林特别寻觅）', 'pool_zhulin_special_daojian.png'],
  ['斗牌传说（樱花特别寻觅）', 'pool_sakura_special_doupai.png'],
  ['斗牌传说（竹林特别寻觅）', 'pool_zhulin_special_doupai.png'],
  ['偶像大师闪耀色彩（樱花特别寻觅）', 'pool_sakura_special_imas.png'],
  ['偶像大师闪耀色彩（竹林特别寻觅）', 'pool_zhulin_special_imas.png'],
  ['（樱花特别寻觅）', 'pool_sakura_special2.png'],
  ['（竹林特别寻觅）', 'pool_zhulin_special2.png']
];

/**
 * 按卡池显示名找艺术字素材的绝对路径
 * @param {string} title 卡池显示名，如「樱花烂漫」「赤影骁歌（樱花特别寻觅）」
 * @returns {string|null} 素材绝对路径，找不到返回 null
 */
export function findPoolTitleArt (title) {
  if (!title) return null;
  let s = String(title).trim();

  // 贵人池/自定义UP池/联动池的标题会带「（樱花特别寻觅）」「（竹林特别寻觅）」后缀。
  //
  // 匹配策略（顺序很重要）：
  //   1) 先剥后缀，用池主体名找专属艺术字（如「赤影骁歌」「蔚蓝档案」）
  //   2) 找不到再用带后缀的完整名（专属的「蔚蓝档案（樱花特别寻觅）」）
  //   3) 最后才回退到通用后缀键「（樱花特别寻觅）」/「（竹林特别寻觅）」
  //      —— 联动池没有专属素材时走这条（如「狂赌之渊（樱花特别寻觅）」）
  //
  // ⚠️ 不能用 includes + 任意顺序：短 key「樱花」会抢走
  //    「狂赌之渊（樱花特别寻觅）」，错配成樱花之路的艺术字。
  const hasSuffix = /（(樱花|竹林)特别寻觅）$/.test(s);
  const stripped = s.replace(/（(樱花|竹林)特别寻觅）$/, '').trim();
  const suffixKey = hasSuffix ? (s.match(/（(樱花|竹林)特别寻觅）$/)?.[0] || '') : '';

  const lookups = [];
  if (stripped) lookups.push(stripped);       // 1) 主体名
  if (hasSuffix && s) lookups.push(s);          // 2) 完整名
  if (suffixKey) lookups.push(suffixKey);       // 3) 通用后缀

  for (const q of lookups) {
    // 同一轮里长 key 优先，避免子串误配
    const sorted = [...TITLE_ART].sort((a, b) => b[0].length - a[0].length);
    for (const [key, file] of sorted) {
      if (q === key || q.includes(key)) {
        const p = path.join(GACHA_DIR, file);
        if (fs.existsSync(p)) return p;
      }
    }
  }
  return null;
}

/**
 * 在 TITLE_ART 里找「含池名的完整标题图」。
 *
 * ⚠️ 排除 `pool_*_special_*.png`：这类素材只画「樱花/竹林 + 特别寻觅」，
 *    **不含池名**，画出来看不出是哪个池，只能当后缀用。
 * ⚠️ 同时按樱花/竹林配色过滤，避免樱花版被拿去当竹林版的图。
 *
 * @param {string} main 池主体名（已剥掉「（樱花特别寻觅）」后缀）
 * @param {'sakura'|'zhulin'} mark 配色
 * @returns {string|null} 素材绝对路径
 */
function pickOwnArt (main, mark) {
  const other = mark === 'sakura' ? 'zhulin' : 'sakura';
  const sorted = [...TITLE_ART].sort((a, b) => b[0].length - a[0].length);
  for (const [key, file] of sorted) {
    if (!key.includes(main)) continue;                 // 键里必须含主体名
    if (key === '（樱花特别寻觅）' || key === '（竹林特别寻觅）') continue;  // 通用后缀
    if (file.includes('_special')) continue;           // 后缀素材，不是主体图
    if (file.includes('sakura') && file.includes('zhulin')) continue;  // 配色不明，跳过
    if (file.includes(other) && !file.includes(mark)) continue;        // 配色不符
    const p = path.join(GACHA_DIR, file);
    if (fs.existsSync(p)) return p;
  }
  return null;
}

/**
 * 素材只含「樱花/竹林 + 特别寻觅」的联动池：后缀艺术字用该池配色版，
 * 池名由调用方用文字补全。
 */
const COLLAB_SUFFIX_ART = {
  斗牌传说: { sakura: 'pool_sakura_special_doupai.png', zhulin: 'pool_zhulin_special_doupai.png' },
  偶像大师闪耀色彩: { sakura: 'pool_sakura_special_imas.png', zhulin: 'pool_zhulin_special_imas.png' },
  刀剑神域: { sakura: 'pool_sakura_special_daojian.png', zhulin: 'pool_zhulin_special_daojian.png' }
};

/**
 * 拆分卡池显示名，供卡池一览/排期图/寻觅结果共用。
 *
 * 设计原则（用户要求，m05130）：
 *   - 联动池分**男池/女池**（同一联动两套立绘），只画联动名区分不出来，
 *     所以**必须补文字池名**；
 *   - 但素材本身已含池名时（蔚蓝档案、葬送的芙莉莲）不补文字，整张直接画；
 *   - 「素材只是樱花/竹林 + 特别寻觅」时 → suffix 返回文字，调用方补池名文字。
 *
 * @param {string} title 卡池显示名
 * @returns {{main:string, art:string|null, artHasSuffix:boolean, suffix:string, suffixArt:string|null}}
 */
export function splitPoolTitleArt (title) {
  const empty = { main: '', art: null, artHasSuffix: false, suffix: '', suffixArt: null };
  if (!title) return empty;
  const s = String(title).trim();

  const m = s.match(/^(.+?)（(樱花|竹林)特别寻觅）$/);
  if (!m) {
    // 非常规联动池：直接用专属艺术字（樱花烂漫/竹林深篁/贵人池等）
    return { main: s, art: findPoolTitleArt(s), artHasSuffix: true, suffix: '', suffixArt: null };
  }

  const main = m[1].trim();
  const mark = m[2] === '樱花' ? 'sakura' : 'zhulin';
  const suffixText = `（${m[2]}特别寻觅）`;

  // 1) 有「含池名的完整标题图」→ 整张画，不补文字（蔚蓝档案 / 葬送的芙莉莲）
  const own = pickOwnArt(main, mark);
  if (own) {
    return { main, art: own, artHasSuffix: true, suffix: '', suffixArt: null };
  }

  // 2) 素材不含池名 → 返回文字后缀，调用方补文字池名
  const sufFile = COLLAB_SUFFIX_ART[main]?.[mark]
    || (mark === 'sakura' ? 'pool_sakura_special2.png' : 'pool_zhulin_special2.png');
  const sufPath = path.join(GACHA_DIR, sufFile);
  return {
    main,
    art: null,
    artHasSuffix: false,
    suffix: suffixText,
    suffixArt: fs.existsSync(sufPath) ? sufPath : null
  };
}

// ---- 标题艺术字尺寸归一化（卡池一览 / 排期 / 寻觅结果共用）----
// resources/gacha 里各素材的「樱花/竹林」主字占画布高度的比例差得很大
// （0.564 ~ 0.902）：联动池标题上半部常有「雀魂×联动名」logo，
// 主字只占画布的一半多一点。若统一按画布高度缩放，这些图的字会明显偏小。
// 故改成「按主字实际字高」归一化：先测出主字字高占比，再反算画布该画多大。
const _glyphRatioCache = new WeakMap();

/**
 * 测量素材里「主字」（樱花/竹林大字）的字高占画布高度的比例，以及主字顶边的位置。
 * 主字行 = ink 宽度内不透明像素占比 > 25% 的连续行里最长的一段。
 * 测不到时回退 { ratio: 0.86, top: 0.14 }（常规樱花系素材的典型值）。
 * @returns {{ ratio:number, top:number }} top 为主字顶边 / 画布高
 */
export function measureGlyph (img) {
  if (_glyphRatioCache.has(img)) return _glyphRatioCache.get(img);
  const w = img.width;
  const h = img.height;
  const canvas = createCanvas(w, h);
  const ctx = canvas.getContext('2d');
  ctx.drawImage(img, 0, 0);
  const { data } = ctx.getImageData(0, 0, w, h);

  // 列投影 → ink 左右边界
  const colMax = new Uint8Array(w);
  for (let y = 0; y < h; y++) {
    const base = y * w * 4;
    for (let x = 0; x < w; x++) {
      const a = data[base + x * 4 + 3];
      if (a > colMax[x]) colMax[x] = a;
    }
  }
  let c0 = 0;
  let c1 = w - 1;
  while (c0 < w && colMax[c0] <= 16) c0++;
  while (c1 > c0 && colMax[c1] <= 16) c1--;

  // 行投影（只统计 ink 宽度内）→ 取最长的连续「密」行段
  const inkW = c1 - c0 + 1;
  const dense = new Uint8Array(h);
  for (let y = 0; y < h; y++) {
    const base = y * w * 4;
    let cnt = 0;
    for (let x = c0; x <= c1; x++) if (data[base + x * 4 + 3] > 16) cnt++;
    dense[y] = cnt > inkW * 0.25 ? 1 : 0;
  }
  let bestS = 0;
  let bestE = 0;
  let s = -1;
  for (let y = 0; y <= h; y++) {
    const d = y < h ? dense[y] : 0;
    if (d) {
      if (s < 0) s = y;
    } else if (s >= 0) {
      if (y - s > bestE - bestS) { bestS = s; bestE = y; }
      s = -1;
    }
  }

  const ratio = bestE > bestS ? (bestE - bestS) / h : 0;
  const info = (ratio > 0.2 && ratio <= 1)
    ? { ratio, top: bestS / h }
    : { ratio: 0.86, top: 0.14 };
  _glyphRatioCache.set(img, info);
  return info;
}

/**
 * 按主字字高归一化后的绘制尺寸与垂直偏移。
 * @param {object} img 已加载的素材
 * @param {number} glyphH 目标主字字高（px）
 * @param {number} [maxH] 画布最大高度（防止窄长宽比的图撑出行高）
 * @param {number} [maxW] 画布最大宽度
 * @returns {{w:number, h:number, offY:number}} offY 为把主字垂直居中所需要的额外偏移
 */
export function artSize (img, glyphH, maxH = Infinity, maxW = Infinity) {
  const { ratio, top } = measureGlyph(img);
  let h = glyphH / ratio;
  let w = img.width * h / img.height;
  if (h > maxH) { const k = maxH / h; h *= k; w *= k; }
  if (w > maxW) { const k = maxW / w; h *= k; w *= k; }
  // 主字中心相对画布中心的偏移：让主字（而不是整张画布）垂直居中
  const offY = -(top + ratio / 2 - 0.5) * h;
  return { w: Math.round(w), h: Math.round(h), offY: Math.round(offY) };
}

export { GACHA_DIR };

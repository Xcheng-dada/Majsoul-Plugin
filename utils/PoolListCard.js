// plugins/Majsoul-Plugin/utils/PoolListCard.js
// 卡池一览图：官方寻觅鸟居背景 + 黑色滤镜（不加金框）
// 布局：上方左侧当前卡池（艺术字）+ 右侧 UP 雀士头像（UP 角标、名字在下）
//       下方可用卡池列表（全部艺术字，联动池带「特定装扮UP」标签，限时池带「剩余时间」）
import { createCanvas, loadImage } from '@napi-rs/canvas';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { FONT } from '../components/fonts.js';
import { findPoolTitleArt, splitPoolTitleArt, artSize } from './PoolTitleArt.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const RESOURCES_ROOT = path.join(__dirname, '..', 'resources');
const GACHA_DIR = path.join(RESOURCES_ROOT, 'gacha');
const PERSON_DIR = path.join(RESOURCES_ROOT, 'person');
const POOLS_BG = path.join(GACHA_DIR, 'pools_bg.png');
const UP_BADGE = path.join(GACHA_DIR, 'up_badge.png');
const BADGE_LEFTTIME = path.join(GACHA_DIR, 'badge_lefttime.png');       // 「剩余时间」
const BADGE_SPECIAL_SAKURA = path.join(GACHA_DIR, 'badge_special_sakura.png'); // 「特定装扮UP!」紫（樱花）
const BADGE_SPECIAL_ZHULIN = path.join(GACHA_DIR, 'badge_special_zhulin.png'); // 「特定装扮UP!」绿（竹林）

const DARK_ALPHA = 0.52;

// ---- 布局常量 ----
const W = 1040;
const PAD_X = 72;
const TITLE_Y = 62;

// 上方：当前卡池 + UP 雀士（同一横带）
const BAND_LABEL_Y = 140;      // 「当前卡池」「UP 雀士」小标签 y
const BAND_CY = 214;           // 该横带的垂直中心（艺术字与头像共用）
const CUR_ART_H = 62;          // 当前池艺术字名义高度（真正尺寸按主字字高归一化）
const CUR_GLYPH_H = 54;        // 当前池主字目标字高
const CUR_ART_MAX_H = 96;      // 当前池画布高度上限
const CUR_SUF_H = 44;          // 当前池「樱花/竹林 特别寻觅」后缀图的高度（固定）
const AV = 86;                 // UP 头像尺寸
const AV_GAP = 24;
const NAME_SIZE = 19;
const UP_LABEL_GAP = 56;       // 当前池艺术字与 UP 区的间距

const ROW_ART_H = 44;          // 列表行艺术字名义高度（真正尺寸按主字字高归一化）
const ROW_GLYPH_H = 38;        // 列表行主字目标字高
const ROW_ART_MAX_H = 62;      // 列表行画布高度上限
const ROW_H = 64;          // 普通行（只有池名）
const ROW_GAP = 8;
const ROW_SUF_H = 40;      // 列表行「樱花/竹林 特别寻觅」后缀图高度（固定）

// 顶部当前池 UP 装扮缩略图（与 UP 雀士头像同尺寸，视觉才统一）
const TOP_DECOR_TS = AV;
// UP 装扮独立一行（放在 UP 雀士下方，避免与雀士抢宽度）
// DECOR_TOP 为该行缩略图的顶部 y，DECOR_LABEL_Y 为「UP 装扮」标签的垂直中心
const DECOR_LABEL_Y = BAND_CY + AV / 2 + 10 + NAME_SIZE + 34;
const DECOR_TOP = DECOR_LABEL_Y - 18;
const FOOTER_H = 92;                   // 底部：头像+昵称（左）与提示（右）
const FOOTER_AV = 64;                  // 底部头像尺寸
// 「剩余时间」角标与倒计时数字之间的间距（角标图自带 2px 透明边，故留 12px 才不显黏）
const BADGE_TEXT_GAP = 12;

const _cache = new Map();
async function loadRes (p) {
  if (_cache.has(p)) return _cache.get(p);
  const img = await loadImage(await fs.promises.readFile(p));
  _cache.set(p, img);
  return img;
}

/** 雀士名 → 头像文件路径（resources/person/） */
function findPersonImage (name) {
  const n = String(name || '').trim();
  if (!n) return null;
  for (const ext of ['.png', '.jpg', '.jpeg', '.webp']) {
    const p = path.join(PERSON_DIR, n + ext);
    if (fs.existsSync(p)) return p;
  }
  return null;
}

const DECOR_DIR = path.join(RESOURCES_ROOT, 'decoration');
const DECOR_EXT = ['.jpg', '.png', '.jpeg', '.webp'];

/**
 * 装扮名 → 图片路径。
 * 联动池/自定义UP池的装扮在自己的子目录里（如 decoration/saki1/），
 * 所以先查池目录再回退到 decoration 根目录。
 * @param {string} name 装扮文件名（可带或不带扩展名）
 * @param {string} [poolName] 池名（用于定位子目录）
 */
function findDecorationImage (name, poolName) {
  const n = String(name || '').trim();
  if (!n) return null;
  const dirs = [];
  if (poolName && poolName !== 'normal') {
    let d = String(poolName);
    if (d.startsWith('custom:')) d = d.slice('custom:'.length);
    if (d.includes('|')) d = d.split('|')[0];
    if (d) dirs.push(path.join(DECOR_DIR, d));
  }
  dirs.push(DECOR_DIR);
  for (const dir of dirs) {
    if (path.extname(n)) {
      const p = path.join(dir, n);
      if (fs.existsSync(p)) return p;
    } else {
      for (const ext of DECOR_EXT) {
        const p = path.join(dir, n + ext);
        if (fs.existsSync(p)) return p;
      }
    }
  }
  return null;
}

/** 中英数字混排绘制 */
function drawMixed (ctx, text, x, y, size, color, align, cjkFont, numFont, weight = 'bold') {
  const s = String(text ?? '');
  if (!s) return 0;
  const { segs, total } = splitMixed(ctx, s, size, cjkFont, numFont, weight);
  let sx = x;
  if (align === 'center') sx = x - total / 2;
  else if (align === 'right') sx = x - total;

  const prevAlign = ctx.textAlign;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  for (const seg of segs) {
    ctx.font = `${weight} ${size}px ${seg.isNum ? numFont : cjkFont}`;
    ctx.fillText(seg.text, sx, y);
    sx += seg.w;
  }
  ctx.textAlign = prevAlign;
  return total;
}

/**
 * 按「数字段用 numFont、其余用 cjkFont」切段并测量总宽。
 * ⚠️ 必须与 drawMixed 使用同一套字体分段，否则量出来的宽度和实际绘制不一致，
 *    右对齐时会导致文字压到左侧元素（如「剩余时间」角标）。
 */
function splitMixed (ctx, text, size, cjkFont, numFont, weight = 'bold') {
  const isNum = (c) => /[0-9A-Za-z.]/.test(c);
  const segs = [];
  let cur = '', curIsNum = null;
  for (const ch of String(text ?? '')) {
    const n = isNum(ch);
    if (curIsNum === null || n === curIsNum) { cur += ch; curIsNum = n; }
    else { segs.push({ text: cur, isNum: curIsNum }); cur = ch; curIsNum = n; }
  }
  if (cur) segs.push({ text: cur, isNum: curIsNum });

  let total = 0;
  for (const seg of segs) {
    ctx.font = `${weight} ${size}px ${seg.isNum ? numFont : cjkFont}`;
    seg.w = ctx.measureText(seg.text).width;
    total += seg.w;
  }
  return { segs, total };
}

/** 混排文本的真实绘制宽度（与 drawMixed 完全一致） */
function measureMixed (ctx, text, size, cjkFont, numFont, weight = 'bold') {
  return splitMixed(ctx, text, size, cjkFont, numFont, weight).total;
}

/**
 * 缩略图下方的名称（与雀士名下同一行同字号）。
 * 装扮名通常较长（如「和牌-冷血射击」），先缩字号，仍超宽则省略号截断。
 */
function drawThumbCaption (ctx, text, cx, cy, maxW) {
  const s = String(text || '').trim();
  if (!s) return;
  let size = NAME_SIZE;
  ctx.font = `bold ${size}px ${FONT.name}`;
  while (size > 11 && ctx.measureText(s).width > maxW) {
    size -= 1;
    ctx.font = `bold ${size}px ${FONT.name}`;
  }
  let t = s;
  if (ctx.measureText(t).width > maxW) {
    while (t.length > 1 && ctx.measureText(t + '…').width > maxW) t = t.slice(0, -1);
    t += '…';
  }
  drawMixed(ctx, t, cx, cy, size, '#FFF6E0', 'center', FONT.name, FONT.hei);
}

/**
 * 画一个圆形/圆角图片缩略图（带金边）
 */
function drawThumb (ctx, img, x, y, size, radius) {
  const c = createCanvas(size, size);
  const cx = c.getContext('2d');
  cx.save();
  cx.beginPath();
  if (typeof cx.roundRect === 'function') cx.roundRect(0, 0, size, size, radius);
  else cx.rect(0, 0, size, size);
  cx.clip();
  const side = Math.min(img.width, img.height);
  cx.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, size, size);
  cx.restore();
  cx.beginPath();
  if (typeof cx.roundRect === 'function') cx.roundRect(1, 1, size - 2, size - 2, radius);
  else cx.rect(0, 0, size, size);
  cx.strokeStyle = '#D6AF6E';
  cx.lineWidth = 2;
  cx.stroke();
  ctx.drawImage(c, x, y);
}


/**
 * 渲染卡池一览图
 * @param {object} options
 * @param {string} options.currentName 当前卡池显示名
 * @param {string[]} [options.upNames] 当前池 UP 雀士名称列表
 * @param {string[]} [options.upDecorNames] 当前池 UP 装扮名称列表
 * @param {string} [options.currentCountdown] 当前池剩余时间（限时池才显示）
 * @param {Array<{name:string, countdown?:string, isCurrent?:boolean, upNames?:string[], upDecorNames?:string[]}>} options.pools 可用卡池
 * @param {string} [options.footer] 底部提示
 * @param {string} [options.nickname] 用户昵称（左下角，个人卡池各不相同）
 * @param {string} [options.avatar] 头像 URL 或本地路径
 * @returns {Promise<string>} base64:// 图片
 */
export async function renderPoolListCard ({ currentName, currentPoolId = '', upNames = [], upDecorNames = [], currentCountdown = '', pools = [], footer, nickname, avatar }) {
  const upList = (upNames || []).filter(Boolean);
  const upDecorList = (upDecorNames || []).filter(Boolean);

  // 当前池艺术字：尺寸必须在布局阶段算好（归一化后画布高度会超过名义值，
  // 影响倒计时与横带下沿）
  const curSplit = splitPoolTitleArt(currentName);
  const curMainArt = curSplit.art ? await loadRes(curSplit.art).catch(() => null) : null;
  const curSufArt = (!curSplit.artHasSuffix && curSplit.suffixArt)
    ? await loadRes(curSplit.suffixArt).catch(() => null)
    : null;

  // 池名宽度预算：素材不含池名时（curSufArt 且无 curMainArt）要补文字池名
  const curNeedsText = !curMainArt && !!curSufArt;
  const CUR_TEXT_MAX_W = 220;
  let curTextSize = 30;
  let curTextW = 0;
  let curText = '';
  if (curNeedsText) {
    curText = curSplit.main || currentName || '未知卡池';
    const mctx = createCanvas(1, 1).getContext('2d');
    mctx.font = `bold ${curTextSize}px ${FONT.name}`;
    while (curTextSize > 22 && mctx.measureText(curText).width > CUR_TEXT_MAX_W) {
      curTextSize -= 2;
      mctx.font = `bold ${curTextSize}px ${FONT.name}`;
    }
    curTextW = Math.min(mctx.measureText(curText).width, CUR_TEXT_MAX_W);
  }
  // 后缀图尺寸：固定高度，宽度按原始比例
  const curSufW = curSufArt ? Math.round(curSufArt.width * CUR_SUF_H / curSufArt.height) : 0;

  const curArt = curMainArt ? artSize(curMainArt, CUR_GLYPH_H, CUR_ART_MAX_H) : null;
  const curArtH = curArt ? curArt.h : CUR_ART_H;
  const curArtTop = curArt ? BAND_CY - curArtH / 2 + curArt.offY : BAND_CY - CUR_ART_H / 2;

  // ---- 动态布局 ----
  // 顶部横带底部 = 头像名 / 当前池倒计时 / UP 装扮行 三者的最大下沿
  const AV_BOTTOM = BAND_CY + AV / 2 + 10 + NAME_SIZE;         // 头像 + 名字
  // 当前池图形的下沿：主体图用归一化后的画布底，后缀图用固定高度底
  const curVisualBottom = curNeedsText
    ? BAND_CY + CUR_SUF_H / 2
    : curArtTop + curArtH;
  const CUR_CD_Y = curVisualBottom + 24;                       // 当前池倒计时
  // UP 装扮独占一行时，其底部 = 缩略图底 + 名字
  const hasTopDecor = (upDecorNames || []).some(n => !!findDecorationImage(n, currentPoolId));
  const DECOR_BOTTOM = hasTopDecor
    ? DECOR_TOP + TOP_DECOR_TS + 10 + NAME_SIZE
    : 0;
  const bandBottom = Math.max(
    AV_BOTTOM,
    currentCountdown ? CUR_CD_Y + 8 : 0,
    DECOR_BOTTOM
  );
  const LIST_TITLE_Y = bandBottom + 46;   // 「可用卡池」标签 y
  const LIST_TOP = LIST_TITLE_Y + 30;     // 列表首行顶部

  // 行内 UP 缩略图：统一单行布局，不再为 UP 内容额外加高整行
  const rowHs = pools.map(() => ROW_H);
  const rowsH = rowHs.length
    ? rowHs.reduce((a, b) => a + b, 0) + (pools.length - 1) * ROW_GAP
    : ROW_H;
  const H = LIST_TOP + rowsH + FOOTER_H;

  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext('2d');

  // ---- 背景：cover 铺满 + 黑色滤镜（不加金框）----
  const bg = await loadRes(POOLS_BG);
  const s = Math.max(W / bg.width, H / bg.height);
  const dw = bg.width * s, dh = bg.height * s;
  ctx.drawImage(bg, (W - dw) / 2, (H - dh) / 2, dw, dh);
  ctx.fillStyle = `rgba(0,0,0,${DARK_ALPHA})`;
  ctx.fillRect(0, 0, W, H);

  // ---- 标题 ----
  drawMixed(ctx, '卡池一览', W / 2, TITLE_Y, 38, '#FFE9B8', 'center', FONT.name, FONT.hei);

  // ===== 上方横带：左 = 当前卡池，右 = UP 雀士 =====
  // 左侧小标签
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = `bold 20px ${FONT.hei}`;
  ctx.fillStyle = '#C9BFA8';
  ctx.fillText('当前卡池', PAD_X, BAND_LABEL_Y);

  // 当前池艺术字（联动池若官方素材不含池名，则补上主体文字 + 后缀艺术字）
  let curW = 0;
  if (curMainArt && curArt) {
    ctx.drawImage(curMainArt, PAD_X, curArtTop, curArt.w, curArt.h);
    curW = curArt.w;
  } else if (curSufArt) {
    // 联动池的官方素材只有「樱花/竹林 + 特别寻觅」，不含池名 → 补文字池名
    // （联动池分男池/女池，只画联动名区分不出来，故必须写池名）
    drawMixed(ctx, curText, PAD_X, BAND_CY, curTextSize, '#FFE9B8', 'left', FONT.name, FONT.hei);
    ctx.drawImage(curSufArt, PAD_X + curTextW + 14, BAND_CY - CUR_SUF_H / 2, curSufW, CUR_SUF_H);
    curW = curTextW + 14 + curSufW;
  } else {
    // 既无主体图也无后缀图的池：纯文字
    ctx.font = `bold 34px ${FONT.name}`;
    curW = Math.min(ctx.measureText(currentName || '未知卡池').width, 360);
    drawMixed(ctx, currentName || '未知卡池', PAD_X, BAND_CY + 10, 34, '#FFF6E0', 'left', FONT.name, FONT.hei);
  }

  // 当前池剩余时间（限时池才显示，画在池名艺术字下方）
  if (currentCountdown) {
    drawMixed(ctx, currentCountdown, PAD_X, CUR_CD_Y, 19, '#9FD8A0', 'left', FONT.kai, FONT.hei, 'normal');
  }

  // UP 雀士：放在当前卡池右侧
  const upStartX = PAD_X + curW + UP_LABEL_GAP;
  if (upList.length) {
    ctx.font = `bold 20px ${FONT.hei}`;
    ctx.fillStyle = '#C9BFA8';
    ctx.textAlign = 'left';
    ctx.fillText('UP 雀士', upStartX, BAND_LABEL_Y);

    let upBadge = null;
    try { upBadge = await loadRes(UP_BADGE); } catch { /* 缺失则不加角标 */ }

    const avTop = BAND_CY - AV / 2;
    for (let i = 0; i < upList.length; i++) {
      const name = upList[i];
      const x = upStartX + i * (AV + AV_GAP);

      // 头像（圆角裁切 + 金边）
      const p = findPersonImage(name);
      if (p) {
        try {
          const img = await loadRes(p);
          const c = createCanvas(AV, AV);
          const cx = c.getContext('2d');
          cx.save();
          cx.beginPath();
          if (typeof cx.roundRect === 'function') cx.roundRect(0, 0, AV, AV, 14);
          else cx.rect(0, 0, AV, AV);
          cx.clip();
          const side = Math.min(img.width, img.height);
          cx.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, AV, AV);
          cx.restore();
          cx.beginPath();
          if (typeof cx.roundRect === 'function') cx.roundRect(1, 1, AV - 2, AV - 2, 14);
          else cx.rect(0, 0, AV, AV);
          cx.strokeStyle = '#D6AF6E';
          cx.lineWidth = 2.5;
          cx.stroke();
          ctx.drawImage(c, x, avTop);
        } catch { /* 头像失败跳过 */ }
      } else {
        ctx.fillStyle = 'rgba(255,255,255,0.14)';
        ctx.fillRect(x, avTop, AV, AV);
      }

      // UP 角标（右下角）
      if (upBadge) {
        const w = 52, h = Math.round(w * upBadge.height / upBadge.width);
        ctx.drawImage(upBadge, x + AV - w + 4, avTop + AV - h + 4, w, h);
      }

      // 名字（头像下方居中）
      drawMixed(ctx, name, x + AV / 2, avTop + AV + 10 + NAME_SIZE / 2, NAME_SIZE,
        '#FFF6E0', 'center', FONT.name, FONT.hei);
    }
  }

  // 当前池 UP 装扮：单独占一行（放在 UP 雀士下方）
  // ⚠️ 与雀士同排时，4 个雀士就占满宽度，装扮只能挤下 1 个；
  //    改为独立一行后可以平铺全部装扮。
  if (upDecorList.length) {
    const TS = TOP_DECOR_TS;     // 缩略图边长（= AV，与雀士头像一致）
    const TGAP = AV_GAP;
    const decorImgs = [];
    for (const name of upDecorList) {
      const imgPath = findDecorationImage(name, currentPoolId);
      if (!imgPath) continue;
      const img = await loadRes(imgPath).catch(() => null);
      if (img) decorImgs.push({ img, name });
    }

    if (decorImgs.length) {
      // 标签放在当前池艺术字右侧的留白处（或直接整行从 PAD_X 起）
      const label = 'UP 装扮';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.font = `bold 20px ${FONT.hei}`;
      ctx.fillStyle = '#C9BFA8';
      ctx.fillText(label, PAD_X, DECOR_LABEL_Y);
      ctx.font = `bold 20px ${FONT.hei}`;
      const labelW = ctx.measureText(label).width + 20;

      let dx = PAD_X + labelW;
      const maxX = W - PAD_X;
      for (const { img, name } of decorImgs) {
        if (dx + TS > maxX) break;
        drawThumb(ctx, img, dx, DECOR_TOP, TS, 14);
        drawThumbCaption(ctx, name, dx + TS / 2, DECOR_TOP + TS + 10 + NAME_SIZE / 2, TS + 6);
        dx += TS + TGAP;
      }
    }
  }

  // ---- 分隔线 ----
  const sepY = LIST_TITLE_Y - 22;
  ctx.strokeStyle = 'rgba(214,175,110,0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(PAD_X, sepY);
  ctx.lineTo(W - PAD_X, sepY);
  ctx.stroke();

  // ---- 「可用卡池」标签 ----
  ctx.textAlign = 'left';
  ctx.font = `bold 20px ${FONT.hei}`;
  ctx.fillStyle = '#C9BFA8';
  ctx.fillText('可用卡池', PAD_X, LIST_TITLE_Y);

  // ---- 列表素材（懒加载）----
  let badgeLefttime = null, badgeSakura = null, badgeZhulin = null;
  try { badgeLefttime = await loadRes(BADGE_LEFTTIME); } catch { /* 缺失则不画 */ }
  try { badgeSakura = await loadRes(BADGE_SPECIAL_SAKURA); } catch { /* 缺失则不画 */ }
  try { badgeZhulin = await loadRes(BADGE_SPECIAL_ZHULIN); } catch { /* 缺失则不画 */ }

  // ---- 卡池列表 ----
  const rowW = W - PAD_X * 2;
  const RIGHT_X = W - PAD_X - 22;
  let rowY = LIST_TOP;
  for (let i = 0; i < pools.length; i++) {
    const p = pools[i];
    const rowH = rowHs[i];
    const y = rowY;
    const cy = y + rowH / 2;
    const isCur = !!p.isCurrent;
    // 仅联动池带「特定装扮UP」标签；贵人池（custom:<池名>）暂无，用 isCollab 显式区分
    const isCollab = !!p.isCollab;
    // 该池是否有可渲染的 UP 内容（当前池的 UP 已在顶部展示，行内不重复）
    const hasUp = !isCur && (
      (Array.isArray(p.upNames) && p.upNames.length) ||
      (Array.isArray(p.upDecorNames) && p.upDecorNames.length)
    );

    // 行底：当前池金边高亮
    ctx.beginPath();
    if (typeof ctx.roundRect === 'function') ctx.roundRect(PAD_X, y, rowW, rowH, 10);
    else ctx.rect(PAD_X, y, rowW, rowH);
    ctx.fillStyle = isCur ? 'rgba(214,175,110,0.20)' : 'rgba(0,0,0,0.34)';
    ctx.fill();
    ctx.strokeStyle = isCur ? 'rgba(214,175,110,0.85)' : 'rgba(214,175,110,0.22)';
    ctx.lineWidth = isCur ? 2 : 1.2;
    ctx.stroke();

    // 池名：素材自带池名则整张画；只有「特别寻觅」后缀素材时补文字池名
    const artCy = cy;
    const split = splitPoolTitleArt(p.name);
    const mainArt = split.art ? await loadRes(split.art).catch(() => null) : null;
    let artRight = PAD_X + 22;
    if (mainArt) {
      const sz = artSize(mainArt, ROW_GLYPH_H, ROW_ART_MAX_H);
      ctx.drawImage(mainArt, artRight, artCy - sz.h / 2 + sz.offY, sz.w, sz.h);
      artRight += sz.w;
    } else {
      // 联动池素材不含池名 → 写文字池名（分男池/女池，只画联动名区分不出来）
      let fontSize = 24;
      ctx.font = `bold ${fontSize}px ${FONT.name}`;
      const label = split.main || p.name || '未知卡池';
      while (fontSize > 18 && ctx.measureText(label).width > 220) {
        fontSize -= 2;
        ctx.font = `bold ${fontSize}px ${FONT.name}`;
      }
      const tw = Math.min(ctx.measureText(label).width, 240);
      drawMixed(ctx, label, artRight, artCy, fontSize,
        isCur ? '#FFE9B8' : '#E6DCC8', 'left', FONT.name, FONT.hei);
      artRight += tw;
    }

    // 后缀艺术字（「樱花/竹林 特别寻觅」）：主体图已自带后缀则跳过，固定高度
    if (!split.artHasSuffix && split.suffixArt) {
      const sArt = await loadRes(split.suffixArt).catch(() => null);
      if (sArt) {
        artRight += 10;
        const sH = ROW_SUF_H;
        const sW = Math.round(sArt.width * sH / sArt.height);
        ctx.drawImage(sArt, artRight, artCy - sH / 2, sW, sH);
        artRight += sW;
      }
    }

    // 联动池标签：樱花版（紫）/ 竹林版（绿）
    let badgeRight = artRight;
    if (isCollab) {
      const badge = /竹林/.test(p.name) ? badgeZhulin : badgeSakura;
      if (badge) {
        const bh = 26;
        const bw = Math.round(badge.width * bh / badge.height);
        ctx.drawImage(badge, artRight + 14, artCy - bh / 2, bw, bh);
        badgeRight = artRight + 14 + bw;
      }
    }

    // 该池的 UP 雀士 / UP 装扮：单行排在池名右侧的空白区域
    // （非当前池才显示，当前池的已在顶部展示）
    if (hasUp) {
      const TGAP = 6;
      const gapLeft = 20;
      const TS_MAX = 30;                              // 行内缩略图边长（上限）
      const TS_MIN = 20;                              // 压缩下限，再小就看不清了

      // 先量右侧倒计时宽度，避免缩略图压到它
      let cdReserve = 0;
      if (p.countdown) {
        const lh = 22;
        const lw = badgeLefttime ? Math.round(badgeLefttime.width * lh / badgeLefttime.height) : 0;
        cdReserve = measureMixed(ctx, p.countdown, 19, FONT.kai, FONT.hei, 'normal') + lw + BADGE_TEXT_GAP + 16;
      } else if (p.pendingText) {
        cdReserve = measureMixed(ctx, p.pendingText, 19, FONT.kai, FONT.hei, 'normal') + 16;
      }
      const hardMaxX = Math.max(badgeRight + 40, RIGHT_X - cdReserve);
      let cx = badgeRight + gapLeft;

      const drawLabel = (text) => {
        if (cx + 24 > hardMaxX) return;
        ctx.font = `bold 14px ${FONT.hei}`;
        ctx.fillStyle = '#C9BFA8';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(text, cx, cy);
        const w = ctx.measureText(text).width;
        cx += w + 6;
      };

      // 先把图片全部解析出来（不画），再按可用宽度决定缩略图边长：
      // 一行内 4 雀士 + 5 装扮时，固定 30px 会放不下最后一个装扮被 break 掉。
      const charImgs = [];
      if (Array.isArray(p.upNames)) {
        for (const nm of p.upNames) {
          const ip = findPersonImage(nm);
          if (!ip) continue;
          const img = await loadRes(ip).catch(() => null);
          if (img) charImgs.push(img);
        }
      }
      const decorImgs = [];
      if (Array.isArray(p.upDecorNames)) {
        for (const nm of p.upDecorNames) {
          const ip = findDecorationImage(nm, p.id);
          if (!ip) continue;
          const img = await loadRes(ip).catch(() => null);
          if (img) decorImgs.push(img);
        }
      }

      // 标签宽度（与 drawLabel 一致：文字宽 + 6）
      ctx.font = `bold 14px ${FONT.hei}`;
      const upLabelW = charImgs.length ? ctx.measureText('UP').width + 6 : 0;
      const decorLabelW = decorImgs.length ? ctx.measureText('装扮').width + 6 : 0;
      const gapBetween = (charImgs.length && decorImgs.length) ? 8 : 0;

      const nThumb = charImgs.length + decorImgs.length;
      let TS = TS_MAX;
      if (nThumb > 0) {
        const fixed = upLabelW + decorLabelW + gapBetween;
        const avail = hardMaxX - cx - fixed;
        // nThumb 个缩略图 + (nThumb-1) 个间距 塞进 avail
        const fit = Math.floor((avail - (nThumb - 1) * TGAP) / nThumb);
        TS = Math.max(TS_MIN, Math.min(TS_MAX, fit));
      }

      if (charImgs.length) {
        drawLabel('UP');
        for (const img of charImgs) {
          if (cx + TS > hardMaxX) break;
          drawThumb(ctx, img, cx, cy - TS / 2, TS, 8);
          cx += TS + TGAP;
        }
        cx += 8;
      }

      // UP 装扮：没有可用图片就整个跳过（不画「装扮」标签，也不留灰块）
      if (decorImgs.length) {
        const before = cx;
        drawLabel('装扮');
        // 标签都没画下（提前 return）时 cx 不变，此时不再画缩略图
        if (cx > before) {
          for (const img of decorImgs) {
            if (cx + TS > hardMaxX) break;
            drawThumb(ctx, img, cx, cy - TS / 2, TS, 8);
            cx += TS + TGAP;
          }
        }
      }
    }

    // 右侧：当前标记 / 剩余时间（仅开放中）+ 倒计时 / 未开启提示（不配「剩余时间」标签）
    if (isCur) {
      // 当前池：显示「当前使用」，若为限时池再显示剩余时间
      let curRight = RIGHT_X;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.font = `bold 19px ${FONT.hei}`;
      ctx.fillStyle = '#FFC97A';
      ctx.fillText('当前使用', curRight, cy);
      const curTagW = ctx.measureText('当前使用').width;
      ctx.textAlign = 'left';

      if (p.countdown) {
        const cdW = measureMixed(ctx, p.countdown, 19, FONT.kai, FONT.hei, 'normal');
        drawMixed(ctx, p.countdown, curRight - curTagW - 16, cy, 19,
          '#9FD8A0', 'right', FONT.kai, FONT.hei, 'normal');
        if (badgeLefttime) {
          const lh = 22;
          const lw = Math.round(badgeLefttime.width * lh / badgeLefttime.height);
          const bx = curRight - curTagW - 16 - cdW - BADGE_TEXT_GAP - lw;
          ctx.drawImage(badgeLefttime, bx, cy - lh / 2, lw, lh);
        }
      } else if (p.pendingText) {
        const pw = measureMixed(ctx, p.pendingText, 19, FONT.kai, FONT.hei, 'normal');
        drawMixed(ctx, p.pendingText, curRight - curTagW - 16, cy, 19,
          '#8FA3B8', 'right', FONT.kai, FONT.hei, 'normal');
        if (badgeLefttime) {
          const lh = 22;
          const lw = Math.round(badgeLefttime.width * lh / badgeLefttime.height);
          const bx = curRight - curTagW - 16 - pw - BADGE_TEXT_GAP - lw;
          ctx.drawImage(badgeLefttime, bx, cy - lh / 2, lw, lh);
        }
      }
    } else if (p.countdown) {
      // 开放中且有结束时间：先量倒计时宽度，再在其左侧画「剩余时间」素材
      const cdW = measureMixed(ctx, p.countdown, 19, FONT.kai, FONT.hei, 'normal');
      drawMixed(ctx, p.countdown, RIGHT_X, cy, 19,
        '#9FD8A0', 'right', FONT.kai, FONT.hei, 'normal');
      if (badgeLefttime) {
        const lh = 22;
        const lw = Math.round(badgeLefttime.width * lh / badgeLefttime.height);
        const bx = RIGHT_X - cdW - BADGE_TEXT_GAP - lw;
        ctx.drawImage(badgeLefttime, bx, cy - lh / 2, lw, lh);
      }
    } else if (p.pendingText) {
      // 尚未开启（仅主人可见）：纯文字提示，不加「剩余时间」标签
      drawMixed(ctx, p.pendingText, RIGHT_X, cy, 19,
        '#8FA3B8', 'right', FONT.kai, FONT.hei, 'normal');
    }

    rowY += rowH + ROW_GAP;
  }

  // ---- 底部：左下头像 + 昵称（个人卡池各不相同），右下切换提示 ----
  const avX = PAD_X;
  const avY = H - FOOTER_H / 2 - FOOTER_AV / 2 + 6;
  const rowCy = avY + FOOTER_AV / 2;

  if (avatar) {
    try {
      let buf;
      if (/^https?:\/\//.test(avatar)) {
        const res = await fetch(avatar);
        if (res.ok) buf = Buffer.from(await res.arrayBuffer());
      } else {
        buf = await fs.promises.readFile(avatar);
      }
      if (buf) {
        const img = await loadImage(buf);
        const c = createCanvas(FOOTER_AV, FOOTER_AV);
        const cx = c.getContext('2d');
        cx.save();
        cx.beginPath();
        if (typeof cx.roundRect === 'function') cx.roundRect(0, 0, FOOTER_AV, FOOTER_AV, 12);
        else cx.rect(0, 0, FOOTER_AV, FOOTER_AV);
        cx.clip();
        const side = Math.min(img.width, img.height);
        cx.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, FOOTER_AV, FOOTER_AV);
        cx.restore();
        cx.beginPath();
        if (typeof cx.roundRect === 'function') cx.roundRect(1, 1, FOOTER_AV - 2, FOOTER_AV - 2, 12);
        else cx.rect(0, 0, FOOTER_AV, FOOTER_AV);
        cx.strokeStyle = '#D6AF6E';
        cx.lineWidth = 2.5;
        cx.stroke();
        ctx.drawImage(c, avX, avY);
      }
    } catch { /* 头像失败静默跳过 */ }
  }

  if (nickname) {
    const name = String(nickname);
    const nameX = avX + FOOTER_AV + 16;
    const availW = 420;
    let size = 26;
    ctx.font = `bold ${size}px ${FONT.name}`;
    while (size > 14 && ctx.measureText(name).width > availW) {
      size -= 2;
      ctx.font = `bold ${size}px ${FONT.name}`;
    }
    let out = name;
    if (ctx.measureText(out).width > availW) {
      while (out.length > 1 && ctx.measureText(out + '…').width > availW) out = out.slice(0, -1);
      out += '…';
    }
    drawMixed(ctx, out, nameX, rowCy, size, '#E8DCC0', 'left', FONT.name, FONT.hei);
  }

  if (footer) {
    drawMixed(ctx, footer, W - PAD_X, rowCy, 17, '#A89C86', 'right', FONT.hei, FONT.hei, 'normal');
  }

  return `base64://${canvas.toBuffer('image/png').toString('base64')}`;
}

/**
 * 渲染卡池排期图（#查看卡池计划）
 * @param {object} options
 * @param {Array<{name:string, status:'pending'|'open'|'early', timeText:string}>} options.rows 排期行
 * @param {string} [options.footer] 底部提示
 * @returns {Promise<string>} base64:// 图片
 */
export async function renderPoolScheduleCard ({ rows = [], footer }) {
  const ROW_H_S = 66;
  const TITLE_Y_S = 62;
  const LIST_TOP_S = 118;
  const H = LIST_TOP_S + Math.max(rows.length, 1) * ROW_H_S
    + (rows.length > 1 ? (rows.length - 1) * ROW_GAP : 0) + FOOTER_H;

  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext('2d');

  // 背景 + 滤镜（与卡池一览一致，无金框）
  const bg = await loadRes(POOLS_BG);
  const s = Math.max(W / bg.width, H / bg.height);
  const dw = bg.width * s, dh = bg.height * s;
  ctx.drawImage(bg, (W - dw) / 2, (H - dh) / 2, dw, dh);
  ctx.fillStyle = `rgba(0,0,0,${DARK_ALPHA})`;
  ctx.fillRect(0, 0, W, H);

  // 标题
  drawMixed(ctx, '卡池排期', W / 2, TITLE_Y_S, 38, '#FFE9B8', 'center', FONT.name, FONT.hei);

  const rowW = W - PAD_X * 2;
  const RIGHT_X = W - PAD_X - 22;
  const STATUS = {
    pending: { text: '未开启', color: '#8FA3B8' },
    open: { text: '开启中', color: '#9FD8A0' },
    early: { text: '已提前开启', color: '#FFC97A' }
  };

  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    const y = LIST_TOP_S + i * (ROW_H_S + ROW_GAP);
    const st = STATUS[r.status] || STATUS.open;

    ctx.beginPath();
    if (typeof ctx.roundRect === 'function') ctx.roundRect(PAD_X, y, rowW, ROW_H_S, 10);
    else ctx.rect(PAD_X, y, rowW, ROW_H_S);
    ctx.fillStyle = r.status === 'open' ? 'rgba(214,175,110,0.18)' : 'rgba(0,0,0,0.34)';
    ctx.fill();
    ctx.strokeStyle = r.status === 'open' ? 'rgba(214,175,110,0.8)' : 'rgba(214,175,110,0.22)';
    ctx.lineWidth = r.status === 'open' ? 2 : 1.2;
    ctx.stroke();

    // 池名：素材自带池名则整张画；只有「特别寻觅」后缀素材时补文字池名
    const split = splitPoolTitleArt(r.name);
    let cursorX = PAD_X + 22;
    const rowCy = y + ROW_H_S / 2;

    const mainArt = split.art ? await loadRes(split.art).catch(() => null) : null;
    if (mainArt) {
      const sz = artSize(mainArt, 34, 62, 300);
      ctx.drawImage(mainArt, cursorX, rowCy - sz.h / 2 + sz.offY, sz.w, sz.h);
      cursorX += sz.w;
    } else {
      // 联动池素材不含池名 → 写文字池名（分男池/女池，只画联动名区分不出来）
      const label = split.main || r.name || '未知卡池';
      let fontSize = 26;
      ctx.font = `bold ${fontSize}px ${FONT.name}`;
      while (fontSize > 20 && ctx.measureText(label).width > 240) {
        fontSize -= 2;
        ctx.font = `bold ${fontSize}px ${FONT.name}`;
      }
      const tw = Math.min(ctx.measureText(label).width, 240);
      drawMixed(ctx, label, cursorX, rowCy, fontSize, '#E6DCC8', 'left', FONT.name, FONT.hei);
      cursorX += tw;
    }

    // 后缀艺术字（「樱花/竹林 特别寻觅」）：主体图已自带后缀则跳过，固定高度
    if (!split.artHasSuffix && split.suffixArt) {
      const sArt = await loadRes(split.suffixArt).catch(() => null);
      if (sArt) {
        cursorX += 12;
        const sH = 34;
        const sW = Math.round(sArt.width * sH / sArt.height);
        ctx.drawImage(sArt, cursorX, rowCy - sH / 2, sW, sH);
        cursorX += sW;
      }
    }

    // 状态标签
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = `bold 20px ${FONT.hei}`;
    ctx.fillStyle = st.color;
    ctx.fillText(st.text, cursorX + 16, rowCy);

    // 右侧时间
    if (r.timeText) {
      drawMixed(ctx, r.timeText, RIGHT_X, y + ROW_H_S / 2, 17,
        '#B9C4D2', 'right', FONT.hei, FONT.hei, 'normal');
    }
  }

  // 空状态
  if (!rows.length) {
    drawMixed(ctx, '当前没有卡池排期', W / 2, LIST_TOP_S + 30, 26, '#8FA3B8',
      'center', FONT.name, FONT.hei, 'normal');
  }

  if (footer) {
    drawMixed(ctx, footer, W / 2, H - 38, 19, '#A89C86', 'center', FONT.hei, FONT.hei, 'normal');
  }

  return `base64://${canvas.toBuffer('image/png').toString('base64')}`;
}



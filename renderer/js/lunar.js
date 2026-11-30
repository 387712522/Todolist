/* ============ 农历换算（1900-2049，表格法）+ 节气/节日 ============ */
/* 用于日历视图日期格显示农历；超出支持年份返回空串 */
const LUNAR_INFO = [
  0x04bd8,0x04ae0,0x0a570,0x054d5,0x0d260,0x0d950,0x16554,0x056a0,0x09ad0,0x055d2, // 1900-1909
  0x04ae0,0x0a5b6,0x0a4d0,0x0d250,0x1d255,0x0b540,0x0d6a0,0x0ada2,0x095b0,0x14977, // 1910-1919
  0x04970,0x0a4b0,0x0b4b5,0x06a50,0x06d40,0x1ab54,0x02b60,0x09570,0x052f2,0x04970, // 1920-1929
  0x06566,0x0d4a0,0x0ea50,0x06e95,0x05ad0,0x02b60,0x186e3,0x092e0,0x1c8d7,0x0c950, // 1930-1939
  0x0d4a0,0x1d8a6,0x0b550,0x056a0,0x1a5b4,0x025d0,0x092d0,0x0d2b2,0x0a950,0x0b557, // 1940-1949
  0x06ca0,0x0b550,0x15355,0x04da0,0x0a5b0,0x14573,0x052b0,0x0a9a8,0x0e950,0x06aa0, // 1950-1959
  0x0aea6,0x0ab50,0x04b60,0x0aae4,0x0a570,0x05260,0x0f263,0x0d950,0x05b57,0x056a0, // 1960-1969
  0x096d0,0x04dd5,0x04ad0,0x0a4d0,0x0d4d4,0x0d250,0x0d558,0x0b540,0x0b6a0,0x195a6, // 1970-1979
  0x095b0,0x049b0,0x0a974,0x0a4b0,0x0b27a,0x06a50,0x06d40,0x0af46,0x0ab60,0x09570, // 1980-1989
  0x04af5,0x04970,0x064b0,0x074a3,0x0ea50,0x06b58,0x05ac0,0x0ab60,0x096d5,0x092e0, // 1990-1999
  0x0c960,0x0d954,0x0d4a0,0x0da50,0x07552,0x056a0,0x0abb7,0x025d0,0x092d0,0x0cab5, // 2000-2009
  0x0a950,0x0b4a0,0x0baa4,0x0ad50,0x055d9,0x04ba0,0x0a5b0,0x15176,0x052b0,0x0a930, // 2010-2019
  0x07954,0x06aa0,0x0ad50,0x05b52,0x04b60,0x0a6e6,0x0a4e0,0x0d260,0x0ea65,0x0d530, // 2020-2029
  0x05aa0,0x076a3,0x096d0,0x04afb,0x04ad0,0x0a4d0,0x1d0b6,0x0d250,0x0d520,0x0dd45, // 2030-2039
  0x0b5a0,0x056d0,0x055b2,0x049b0,0x0a577,0x0a4b0,0x0aa50,0x1b255,0x06d20,0x0ada0, // 2040-2049
];
const LUNAR_MONTHS = ['正', '二', '三', '四', '五', '六', '七', '八', '九', '十', '冬', '腊'];
const LUNAR_DAYS = ['初一','初二','初三','初四','初五','初六','初七','初八','初九','初十',
  '十一','十二','十三','十四','十五','十六','十七','十八','十九','二十',
  '廿一','廿二','廿三','廿四','廿五','廿六','廿七','廿八','廿九','三十'];

function _lunarLeapMonth(y) { return LUNAR_INFO[y - 1900] & 0xf; }
function _lunarLeapDays(y) {
  const m = _lunarLeapMonth(y);
  if (!m) return 0;
  return (LUNAR_INFO[y - 1900] & 0x10000) ? 30 : 29;
}
function _lunarMonthDays(y, m) { return (LUNAR_INFO[y - 1900] & (0x10000 >> m)) ? 30 : 29; }
function _lunarYearDays(y) {
  let sum = 348;
  for (let i = 0x8000; i > 0x8; i >>= 1) sum += (LUNAR_INFO[y - 1900] & i) ? 1 : 0;
  return sum + _lunarLeapDays(y);
}

/* 公历 Date → { leap, month, day }（农历），不支持年份返回 null */
function solarToLunar(date) {
  const y = date.getFullYear();
  if (y < 1900 || y > 2049) return null;
  let offset = Math.floor((Date.UTC(y, date.getMonth(), date.getDate()) - Date.UTC(1900, 0, 31)) / 86400000);
  let ly = 1900, temp = 0;
  for (; ly < 2050 && offset > 0; ly++) { temp = _lunarYearDays(ly); offset -= temp; }
  if (offset < 0) { offset += temp; ly--; }
  const leap = _lunarLeapMonth(ly);
  let isLeap = false;
  let m;
  for (m = 1; m < 13 && offset > 0; m++) {
    if (leap > 0 && m === leap + 1 && !isLeap) { --m; isLeap = true; temp = _lunarLeapDays(ly); }
    else temp = _lunarMonthDays(ly, m);
    if (isLeap && m === leap + 1) isLeap = false;
    offset -= temp;
  }
  if (offset === 0 && leap > 0 && m === leap + 1) {
    if (isLeap) { isLeap = false; }
    else { isLeap = true; --m; }
  }
  if (offset < 0) { offset += temp; --m; }
  return { leap: isLeap ? leap : 0, month: m, day: offset + 1 };
}

/* ---------- 节气（天文算法：太阳视黄经每过 15° 为一个节气，按北京时间） ---------- */
const SOLAR_TERMS = ['春分','清明','谷雨','立夏','小满','芒种','夏至','小暑','大暑','立秋','处暑','白露',
  '秋分','寒露','霜降','立冬','小雪','大雪','冬至','小寒','大寒','立春','雨水','惊蛰']; // 对应黄经 k*15°，k=0..23

/* 太阳视黄经（Meeus 低精度公式，精度约 0.01°，足够按天定位节气） */
function _solarLambda(jd) {
  const T = (jd - 2451545) / 36525;
  const L0 = 280.46646 + 36000.76983 * T + 0.0003032 * T * T;
  const M = (357.52911 + 35999.05029 * T) * Math.PI / 180;
  const C = (1.914602 - 0.004817 * T - 0.000014 * T * T) * Math.sin(M)
    + (0.019993 - 0.000101 * T) * Math.sin(2 * M)
    + 0.000289 * Math.sin(3 * M);
  const Om = (125.04 - 1934.136 * T) * Math.PI / 180;
  const dpsi = -0.004778 * Math.sin(Om);
  let lam = L0 + C + dpsi - 0.00569;
  return ((lam % 360) + 360) % 360;
}
/* 北京时间某日 0 点的儒略日 */
function _jdBeijing(y, m, d) {
  return Date.UTC(y, m - 1, d) / 86400000 + 2440587.5 - 8 / 24;
}
/* 某天是否包含节气时刻（北京时间当日 0 点起 24 小时内太阳视黄经跨过 15° 整数倍），返回节气名或 '' */
function _solarTermOfDay(y, m, d) {
  const jd0 = _jdBeijing(y, m, d);
  const l0 = _solarLambda(jd0), diff = ((_solarLambda(jd0 + 1) - l0 + 360) % 360);
  if (diff <= 0 || diff >= 2) return ''; // 一天内黄经增量约 0.98°～1.02°，异常时跳过
  // 检查 24 个 15° 边界中是否有落在 (0, diff] 内的
  for (let k = 0; k < 24; k++) {
    const rel = ((k * 15 - l0) % 360 + 360) % 360;
    if (rel > 0 && rel <= diff) return SOLAR_TERMS[k];
  }
  return '';
}
function solarTerm(date) {
  return _solarTermOfDay(date.getFullYear(), date.getMonth() + 1, date.getDate());
}

/* ---------- 农历/公历节日 ---------- */
const SOLAR_FESTIVALS = { '1-1': '元旦', '5-1': '劳动节', '10-1': '国庆节' };
function lunarFestival(date) {
  const sf = SOLAR_FESTIVALS[`${date.getMonth() + 1}-${date.getDate()}`];
  if (sf) return sf;
  const l = solarToLunar(date);
  if (!l) return '';
  const key = `${l.leap ? 'r' : ''}${l.month}-${l.day}`;
  switch (key) {
    case '1-1': return '春节';
    case '1-15': return '元宵节';
    case '5-5': return '端午节';
    case '7-7': return '七夕节';
    case '7-15': return '中元节';
    case '8-15': return '中秋节';
    case '9-9': return '重阳节';
    case '12-8': return '腊八节';
  }
  // 除夕：农历年的最后一天（次日为正月初一）
  const next = new Date(date); next.setDate(next.getDate() + 1);
  const nl = solarToLunar(next);
  if (nl && nl.month === 1 && nl.day === 1) return '除夕';
  return '';
}

/* ---------- 日历格农历显示（优先级：节日 > 节气 > 农历日名/月名） ---------- */
function lunarLabel(date) {
  const fest = lunarFestival(date);
  if (fest) return { text: fest, cls: 'festival' };
  const term = solarTerm(date);
  if (term) return { text: term, cls: 'term' };
  const l = solarToLunar(date);
  if (!l) return { text: '', cls: '' };
  return {
    text: l.day === 1 ? (l.leap ? '闰' : '') + LUNAR_MONTHS[l.month - 1] + '月' : LUNAR_DAYS[l.day - 1],
    cls: '',
  };
}
/* 兼容旧调用：仅返回文本 */
function lunarText(date) {
  const l = solarToLunar(date);
  if (!l) return '';
  return l.day === 1 ? (l.leap ? '闰' : '') + LUNAR_MONTHS[l.month - 1] + '月' : LUNAR_DAYS[l.day - 1];
}

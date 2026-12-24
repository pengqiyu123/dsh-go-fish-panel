// 把原生面板提交的表单值变成 dsh-fish 的配置 patch，再经 updateConfig 原子落盘。
// 只写用户真正改动的键；默认值/归一化/文件锁由 dsh-fish 的 settings.js 负责。
import { DEFAULTS, KNOBS, PAGES, getDotted, setDotted } from './settings-schema.js';
import { readConfig, updateConfig } from './fish-api.js';
import { fallbackRoot } from './fish-api.js';
import { homedir } from 'node:os';
import { join } from 'node:path';

export const ROOT = () => process.env.DSH_FISH_HOME || fallbackRoot();
export { DEFAULTS, KNOBS, PAGES };

const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;
const isTime = (v) => typeof v === 'string' && TIME_RE.test(v);
const pair = (v, dflt) => (Array.isArray(v) && v.length === 2 && isTime(v[0]) && isTime(v[1]) ? v : dflt);
const asList = (v, dflt) => (Array.isArray(v) ? v.map((x) => String(x)).filter(Boolean) : dflt);

/** 面板显示用的当前值：扁平名 → 值。config 应来自 dsh-fish loadConfig 的归一化结果。 */
export function currentFrom(config = {}) {
  const out = {};
  for (const k of KNOBS) {
    const raw = getDotted(config, k.path);
    const dflt = getDotted(DEFAULTS, k.path);
    if (k.kind === 'win') {
      const follow = k.follow ? raw == null : false;
      const cur = pair(raw, pair(k.follow && follow ? config.window : dflt, ['20:00', '23:00']));
      out[k.key + 'Start'] = cur[0];
      out[k.key + 'End'] = cur[1];
      if (k.follow) out[k.key + 'Follow'] = follow;
    } else if (k.kind === 'tri') {
      out[k.key] = raw === true ? 'on' : raw === false ? 'off' : 'auto';
    } else if (k.kind === 'enum') {
      out[k.key] = String(raw ?? dflt ?? '');
    } else if (k.kind === 'list') {
      out[k.key] = asList(raw === undefined || raw === null ? dflt : raw, []).join('，');
    } else if (k.kind === 'bool') {
      const v = raw === undefined || raw === null ? dflt : raw;
      out[k.key] = Boolean(v);
    } else if (k.kind === 'text') {
      const v = raw === undefined || raw === null ? dflt : raw;
      out[k.key] = String(v ?? '');
    } else {
      const v = Number(raw === undefined || raw === null ? dflt : raw);
      out[k.key] = Number.isFinite(v) ? v : Number(dflt) || 0;
    }
  }
  return out;
}

/** 面板上所有可能出现的表单键名（时段键拆成 Start/End，带 follow 的多一个 Follow）。 */
const FIELD_NAMES = new Set(KNOBS.flatMap((k) => (k.kind === 'win'
  ? [k.key + 'Start', k.key + 'End', ...(k.follow ? [k.key + 'Follow'] : [])]
  : [k.key])));

/** 把表单提交拍平成「裸键名 → 值」；App 的 key 是 bind 完整路径，这里取最后一段。 */
export function unwrap(value) {
  const out = {};
  const seen = new Set();
  const bare = (k) => {
    const i = k.lastIndexOf('.');
    return i >= 0 ? k.slice(i + 1) : k;
  };
  const walk = (v, depth) => {
    if (v === null || typeof v !== 'object' || Array.isArray(v) || depth > 5 || seen.has(v)) return;
    seen.add(v);
    for (const k of Object.keys(v)) {
      const b = bare(k);
      if (FIELD_NAMES.has(b)) {
        if (!(b in out)) out[b] = v[k];
      } else {
        walk(v[k], depth + 1);
      }
    }
  };
  walk(value, 0);
  return out;
}

/** 逗号分隔的一行 → 字符串数组（中英文逗号、顿号、换行都认）。 */
export function parseList(text) {
  const out = [];
  for (const raw of String(text ?? '').split(/[,，、\n]/)) {
    const s = raw.trim();
    if (s && !out.includes(s)) out.push(s);
  }
  return out;
}

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const asBool = (val) => (val === true || val === 'true' || val === 1 || val === '1');
const isTimezone = (tz) => {
  if (!tz) return true;
  try {
    new Intl.DateTimeFormat('en', { timeZone: tz }).format(new Date());
    return true;
  } catch {
    return false;
  }
};

/**
 * 把面板提交的值并成 patch 并写入。
 * 只写真正变了的键；数值按范围夹紧，时段两段合法且不同才写；坏配置拒绝覆盖。
 */
export async function applyFormAsync(value) {
  const { config, broken } = await readConfig();
  if (broken) throw new Error('config.json 读不出来，先修复配置文件');
  const v = unwrap(value);
  const patch = {};
  let changed = 0;
  const notes = [];
  const mark = (path, next) => {
    setDotted(patch, path, next);
    changed += 1;
  };

  for (const k of KNOBS) {
    if (k.kind === 'win') {
      const sKey = k.key + 'Start';
      const eKey = k.key + 'End';
      const fKey = k.key + 'Follow';
      if (!(sKey in v) && !(eKey in v) && !(fKey in v)) continue;
      const had = getDotted(config, k.path);
      const dflt = pair(getDotted(DEFAULTS, k.path), ['20:00', '23:00']);
      if (k.follow && asBool(v[fKey])) {
        if (had == null) continue;
        mark(k.path, null);
        continue;
      }
      const cur = pair(had, k.follow && had == null && Array.isArray(config.window) ? config.window : dflt);
      const a = isTime(String(v[sKey] ?? '')) ? String(v[sKey]) : cur[0];
      const b = isTime(String(v[eKey] ?? '')) ? String(v[eKey]) : cur[1];
      if (a === b) {
        notes.push(k.label + '：起止不能一样');
        continue;
      }
      if (k.follow && had == null && Array.isArray(config.window) && same([a, b], config.window)) continue;
      if (same(pair(had, dflt), [a, b])) continue;
      mark(k.path, [a, b]);
      if (k.path === 'window' && Array.isArray(config.windows) && config.windows.length > 0) {
        // windows 是全量、window 是第一段；改第一段时把 windows[0] 一起更新，避免被 normalize 还原。
        setDotted(patch, 'windows', config.windows.map((x, i) => (i === 0 ? [a, b] : x)));
      }
      continue;
    }

    if (!(k.key in v)) continue;
    const val = v[k.key];
    const had = getDotted(config, k.path);

    if (k.kind === 'bool') {
      if (typeof val !== 'boolean' && typeof val !== 'string' && typeof val !== 'number') continue;
      const next = asBool(val);
      if (Boolean(had === undefined ? getDotted(DEFAULTS, k.path) : had) === next) continue;
      mark(k.path, next);
      continue;
    }

    if (k.kind === 'list') {
      const next = parseList(val);
      const base = asList(had === undefined ? getDotted(DEFAULTS, k.path) : had, []);
      if (same(base, next)) continue;
      mark(k.path, next);
      continue;
    }

    if (k.kind === 'text') {
      const next = String(val ?? '').trim();
      if (k.key === 'chatTimezone' && !isTimezone(next)) {
        notes.push('时区不是合法的 IANA 名称（如 Asia/Shanghai）');
        continue;
      }
      const base = String(had ?? getDotted(DEFAULTS, k.path) ?? '');
      if (base === next) continue;
      mark(k.path, next);
      continue;
    }

    if (k.kind === 'enum') {
      const next = String(val ?? '');
      if (!k.options.some((o) => String(o.value) === next)) {
        notes.push(k.label + '：这个选项不认识');
        continue;
      }
      const base = String(had ?? getDotted(DEFAULTS, k.path) ?? '');
      if (base === next) continue;
      mark(k.path, next);
      continue;
    }

    if (k.kind === 'tri') {
      const next = String(val);
      const typed = next === 'on' ? true : next === 'off' ? false : next === 'auto' ? null : undefined;
      if (typed === undefined) {
        notes.push(k.label + '：这个选项不认识');
        continue;
      }
      const base = had === true ? true : had === false ? false : null;
      if (base === typed) continue;
      mark(k.path, typed);
      continue;
    }

    const n = Number(val);
    if (!Number.isFinite(n)) {
      notes.push(k.label + '不是数字');
      continue;
    }
    const clamped = Math.max(k.min, Math.min(k.max, n));
    const next = Math.round(clamped);
    const base = Number(had === undefined ? getDotted(DEFAULTS, k.path) : had);
    if (Number.isFinite(base) && Math.round(base) === next) continue;
    mark(k.path, next);
  }

  if (changed > 0) await updateConfig(patch);
  return { changed, notes };
}

/** 供旧调用/测试使用的同步入口（不再直接写盘；仅返回 patch）。 */
export function applyForm(value) {
  const v = unwrap(value);
  const patch = {};
  let changed = 0;
  const notes = [];
  for (const k of KNOBS) {
    if (!(k.key in v)) continue;
    const val = v[k.key];
    if (k.kind === 'num') {
      const n = Number(val);
      if (!Number.isFinite(n)) { notes.push(k.label + '不是数字'); continue; }
      setDotted(patch, k.path, Math.round(Math.max(k.min, Math.min(k.max, n))));
      changed += 1;
    }
  }
  return { changed, notes, patch };
}

// 读 dsh-fish 的内部模块与数据，供原生面板展示/改配置。
//
// 不复制 dsh-fish 的推导逻辑：直接按它的 store/settings/derive/status/health 等模块
// 读同一份数据、走同一个配置写入口（updateConfig 会处理锁、坏配置、阶段留痕和归一化）。
// 这些模块没有出现在 package.json exports 里，属于内部路径；找不到或版本不匹配时
// 整个适配层降级为只读文件、返回 available:false，不让面板崩。
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';

const FISH_PACKAGE = '@ssamurias/dsh-fish';
const MODULE_FILES = {
  store: 'store.js',
  settings: 'settings.js',
  derive: 'derive.js',
  status: 'status.js',
  health: 'health.js',
  report: 'report.js',
  decisions: 'decisions.js',
  works: 'works.js',
  history: 'history.js',
  ask: 'ask.js',
  dream: 'dream.js',
  inbox: 'inbox.js',
  outing: 'outing.js',
  home: 'home.js',
  selfdoc: 'selfdoc.js',
  meta: 'meta.js',
  unlock: 'unlock.js',
  stance: 'stance.js',
  rules: 'rules.js',
  shared: 'shared.js'
};

let fishPromise = null;

function dshHome() {
  return process.env.DSH_HOME || join(homedir(), '.dsh');
}

function packageRoot() {
  const candidates = [
    join(dshHome(), 'profiles', 'web', 'package.json'),
    join(process.cwd(), 'package.json')
  ];
  for (const candidate of candidates) {
    try {
      if (!existsSync(candidate)) continue;
      const req = createRequire(candidate);
      return dirname(req.resolve(`${FISH_PACKAGE}/package.json`));
    } catch { /* 换下一个 */ }
  }
  try {
    return dirname(createRequire(import.meta.url).resolve(`${FISH_PACKAGE}/package.json`));
  } catch {
    return null;
  }
}

export function fallbackRoot() {
  if (process.env.DSH_FISH_HOME) return process.env.DSH_FISH_HOME;
  try {
    const pointer = process.env.DSH_FISH_LOCATION || join(homedir(), '.dsh-fish-location.json');
    const obj = JSON.parse(readFileSync(pointer, 'utf8'));
    const v = String(obj?.root ?? '').trim();
    if (v && (/^[A-Za-z]:[\\/]/.test(v) || v.startsWith('/') || v.startsWith('\\\\'))) return v;
  } catch { /* 没迁移过 */ }
  return join(homedir(), '.dsh-fish');
}

export function fish() {
  if (!fishPromise) {
    fishPromise = (async () => {
      const dir = packageRoot();
      if (!dir) return null;
      const mods = {};
      await Promise.all(Object.entries(MODULE_FILES).map(async ([key, file]) => {
        try {
          mods[key] = await import(pathToFileURL(join(dir, 'lib', file)).href);
        } catch { /* 单个模块缺失时该功能降级 */ }
      }));
      if (!mods.store || !mods.settings || !mods.derive || !mods.status) return null;
      let version = '';
      try { version = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')).version || ''; } catch { /* 不显示版本 */ }
      return { dir, version, root: mods.store.rootDir(), mods };
    })().catch(() => null);
  }
  return fishPromise;
}

export async function fishInfo() {
  const f = await fish();
  return f
    ? { available: true, version: f.version, root: f.root }
    : { available: false, version: '', root: fallbackRoot() };
}

function readJsonFile(file, fallback = null) {
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    return fallback;
  }
}

function clipText(value, max = 80) {
  const s = String(value ?? '').replace(/\s+/g, ' ').trim();
  return s.length > max ? s.slice(0, max - 1) + '…' : s;
}

function fmtTime(value) {
  const t = typeof value === 'number' ? value : Date.parse(String(value ?? ''));
  if (!Number.isFinite(t) || t <= 0) return '—';
  const d = new Date(t);
  return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/** 读配置。坏配置由 dsh-fish 给出 broken:true，面板据此拒绝写入。 */
export async function readConfig() {
  const f = await fish();
  if (!f) return { config: {}, broken: false, fresh: true, root: fallbackRoot(), available: false };
  try {
    const res = await f.mods.settings.loadConfig(f.root);
    return { ...res, root: f.root, available: true };
  } catch {
    return { config: {}, broken: true, fresh: false, root: f.root, available: true };
  }
}

/** 原子更新配置：走 dsh-fish 的 updateConfig（锁、损坏保护、归一化、阶段留痕）。 */
export async function updateConfig(patch) {
  const f = await fish();
  if (!f) throw new Error('dsh-fish 不可用');
  return f.mods.settings.updateConfig(patch, f.root);
}

async function readEventsSafe(root) {
  const f = await fish();
  if (f?.mods.store) {
    try {
      const { events } = await f.mods.store.readEvents(root);
      return Array.isArray(events) ? events : [];
    } catch { /* 降级读文件 */ }
  }
  try {
    return readFileSync(join(root, 'events.jsonl'), 'utf8').split('\n').filter(Boolean).map((line) => {
      try { return JSON.parse(line); } catch { return null; }
    }).filter(Boolean);
  } catch {
    return [];
  }
}

/** 状态页需要的核心派生：状态条、成长状态、体检。 */
export async function readOverview() {
  const f = await fish();
  const root = f?.root ?? fallbackRoot();
  const cfgRes = await readConfig();
  const config = cfgRes.config || {};
  const events = await readEventsSafe(root);
  let status = null;
  let state = null;
  let health = null;
  if (f) {
    try {
      status = f.mods.status.deriveStatus({ events, config, now: new Date() });
    } catch { /* 状态条降级 */ }
    try {
      const shared = f.mods.shared?.isSharedSession ? f.mods.shared.isSharedSession(config, events) : false;
      state = f.mods.derive.deriveSelf(events, { growthDays: config.growthDays, owner: config.owner, sharedSession: shared });
    } catch { /* 状态降级 */ }
    try {
      health = f.mods.health?.examine ? f.mods.health.examine(events, { now: Date.now(), growthDays: config.growthDays }) : null;
    } catch { /* 体检降级 */ }
  }
  return { root, available: !!f, version: f?.version || '', config, broken: cfgRes.broken === true, events, status, state, health, info: f ? { root, version: f.version } : null };
}

export async function readDiary() {
  const f = await fish();
  const root = f?.root ?? fallbackRoot();
  const { config } = await readConfig();
  if (config.diary?.visible !== true) return { visible: false, dates: [], items: [] };
  const store = f?.mods.store;
  let dates = [];
  try {
    dates = store ? await store.listDiary(root) : readdirSync(join(root, 'diary')).filter((n) => /^\d{4}-\d{2}-\d{2}\.md$/.test(n)).map((n) => n.slice(0, 10)).sort().reverse();
  } catch { dates = []; }
  const items = [];
  for (const day of dates.slice(0, 3)) {
    let text = '';
    try {
      text = store ? (await store.readDaily('diary', day, root)) ?? '' : readFileSync(join(root, 'diary', `${day}.md`), 'utf8');
    } catch { /* 单篇读失败跳过 */ }
    if (text) items.push({ day, text: clipText(text, 700) });
  }
  return { visible: true, dates, items };
}

export async function readEventsPage(limit = 24) {
  const f = await fish();
  const root = f?.root ?? fallbackRoot();
  const events = await readEventsSafe(root);
  const rows = [];
  for (let i = events.length - 1; i >= 0 && rows.length < limit; i -= 1) {
    const e = events[i];
    if (!e || e.type === 'meta') continue;
    const text = e.text ?? e.content ?? e.reply ?? '';
    if (text === '') continue;
    rows.push({
      time: fmtTime(e.at ?? e.ts ?? e.time),
      type: String(e.type ?? ''),
      text: clipText(text, 100)
    });
  }
  return { total: events.length, rows };
}

export async function readDecisions() {
  const f = await fish();
  const root = f?.root ?? fallbackRoot();
  if (f?.mods.decisions?.readDecisions) {
    try {
      const res = await f.mods.decisions.readDecisions(root, { days: 14, limit: 80 });
      const summary = f.mods.decisions.summarizeDecisions ? f.mods.decisions.summarizeDecisions(res.decisions) : [];
      return { summary, recent: res.decisions.slice(0, 12), total: res.total };
    } catch { /* 降级 */ }
  }
  const rows = [];
  try {
    const lines = readFileSync(join(root, 'decisions.jsonl'), 'utf8').split('\n').filter(Boolean);
    for (const line of lines.slice(-80).reverse()) {
      try {
        const d = JSON.parse(line);
        rows.push(d);
      } catch { /* 跳过坏行 */ }
    }
  } catch { /* 文件不存在 */ }
  return { summary: [], recent: rows.slice(0, 12), total: rows.length };
}

export async function readInbox() {
  const f = await fish();
  const root = f?.root ?? fallbackRoot();
  try {
    if (f?.mods.inbox?.readInbox) {
      const box = await f.mods.inbox.readInbox(root);
      return {
        total: Number(box?.total ?? 0),
        unread: Number(box?.unread ?? 0),
        letters: Number(box?.letters ?? 0),
        rows: (box?.rows ?? []).slice(0, 8).map((r) => ({ time: fmtTime(r.ts), text: clipText(r.text, 110), unread: r.unread === true }))
      };
    }
  } catch { /* 降级 */ }
  return { total: 0, unread: 0, letters: 0, rows: [] };
}

export async function readAsks() {
  const f = await fish();
  const root = f?.root ?? fallbackRoot();
  const events = await readEventsSafe(root);
  try {
    if (f?.mods.ask?.askView) {
      const view = f.mods.ask.askView(events, Date.now());
      const rows = Array.isArray(view) ? view : [];
      const pending = rows.filter((r) => r.pending === true);
      const history = rows.filter((r) => r.pending !== true).slice().reverse().slice(0, 8);
      return {
        pending: pending.map((r) => ({ id: r.id, kind: r.kind ?? '', question: clipText(r.question, 100), time: fmtTime(r.ts) })),
        history: history.map((r) => ({ id: r.id, kind: r.kind ?? '', question: clipText(r.question, 100), time: fmtTime(r.ts), verdict: r.verdict ?? '', done: r.done === true }))
      };
    }
  } catch { /* 降级 */ }
  return { pending: [], history: [] };
}

export async function readWorks() {
  const f = await fish();
  const root = f?.root ?? fallbackRoot();
  try {
    if (f?.mods.works?.listWorks) {
      const list = await f.mods.works.listWorks(root, { limit: 10, readOnly: true });
      return { rows: (list ?? []).map((w) => ({
        title: clipText(w.title, 40),
        kind: w.kind ?? '',
        state: w.state ?? '',
        versions: Array.isArray(w.versions) ? w.versions.length : Number(w.version ?? 1)
      })), total: list?.length ?? 0 };
    }
  } catch { /* 降级 */ }
  return { rows: [], total: 0 };
}

export async function readDreams() {
  const f = await fish();
  const root = f?.root ?? fallbackRoot();
  const events = await readEventsSafe(root);
  try {
    if (f?.mods.dream?.dreamView) {
      const view = f.mods.dream.dreamView(events, { limit: 8, withRefs: false });
      return { rows: (view?.items ?? view ?? []).slice(0, 8).map((d) => ({ time: fmtTime(d.at ?? d.ts), text: clipText(d.text ?? d.dream ?? '', 110) })) };
    }
  } catch { /* 降级 */ }
  return { rows: [] };
}

export async function readHistory() {
  const f = await fish();
  const root = f?.root ?? fallbackRoot();
  const events = await readEventsSafe(root);
  try {
    if (f?.mods.history?.historyFromEvents) {
      const groups = f.mods.history.historyFromEvents(events, { days: 14, limit: 80 });
      const rows = [];
      for (const g of groups ?? []) {
        for (const item of g.items ?? []) {
          if (rows.length >= 12) break;
          rows.push({ date: g.date, title: clipText(item.title || item.bvid, 60), how: item.how ?? '', up: clipText(item.up ?? '', 24) });
        }
        if (rows.length >= 12) break;
      }
      return { rows, total: rows.length };
    }
  } catch { /* 降级 */ }
  return { rows: [], total: 0 };
}

export async function readOutings() {
  const f = await fish();
  const root = f?.root ?? fallbackRoot();
  const data = readJsonFile(join(root, 'outings.json'), null);
  const list = Array.isArray(data?.rows) ? data.rows : Array.isArray(data?.outings) ? data.outings : Array.isArray(data) ? data : [];
  const active = list.find((r) => r && (r.status === 'active' || (!r.endedAt && !r.endAt))) || null;
  return {
    active: active ? { place: clipText(active.place ?? active.name ?? active.workspaceName ?? active.workspace ?? '外面', 40), startedAt: fmtTime(active.startedAt), tripDays: Number(active.tripDays ?? 0) } : null,
    rows: list.slice(-6).reverse().map((r) => ({
      title: clipText(r.place ?? r.name ?? r.workspaceName ?? r.workspace ?? '出门', 40),
      time: fmtTime(r.startedAt),
      ended: Boolean(r.endedAt || r.endAt) || r.status === 'ended' || r.status === 'done'
    }))
  };
}

export async function readReports() {
  const f = await fish();
  const root = f?.root ?? fallbackRoot();
  let dates = [];
  try {
    dates = f?.mods.report?.listReports ? await f.mods.report.listReports(root) : readdirSync(join(root, 'out')).filter((n) => /^\d{4}-\d{2}-\d{2}\.md$/.test(n)).map((n) => n.slice(0, 10)).sort().reverse();
  } catch { dates = []; }
  const items = [];
  for (const day of dates.slice(0, 3)) {
    try {
      const text = readFileSync(join(root, 'out', `${day}.md`), 'utf8');
      items.push({ day, text: clipText(text, 600) });
    } catch { /* 跳过 */ }
  }
  return { dates, items };
}

export async function readLogs(lines = 22) {
  const root = (await fishInfo()).root;
  let text = '';
  for (const rel of ['logs/dsh-fish.log', 'dsh-fish.log']) {
    try { text = readFileSync(join(root, rel), 'utf8'); break; } catch { /* 换路径 */ }
  }
  if (!text) return { exists: false, lines: [] };
  const all = text.split('\n').filter(Boolean);
  return { exists: true, lines: all.slice(-lines).map((l) => clipText(l, 160)) };
}

/** B 站登录状态：只看有没有凭据、昵称/mid，绝不读 cookie 内容。 */
export async function readBiliLogin() {
  const f = await fish();
  const root = f?.root ?? fallbackRoot();
  let owner = null;
  try {
    if (f?.mods.store?.readOwner) owner = await f.mods.store.readOwner(root);
    else owner = readJsonFile(join(root, 'owner.json'), null);
  } catch { /* 没有登录态 */ }
  const acc = owner?.account && typeof owner.account === 'object' ? owner.account : {};
  return {
    loggedIn: Boolean(owner?.cookie),
    name: clipText(acc.name ?? '', 24),
    mid: acc.mid ? String(acc.mid) : '',
    savedAt: owner?.savedAt ? fmtTime(owner.savedAt) : ''
  };
}

/** 身份文档、立场与规则约束的摘要（只读）。 */
export async function readMeta(overview) {
  const f = await fish();
  const root = f?.root ?? fallbackRoot();
  const ov = overview || await readOverview();
  let docBytes = 0;
  try {
    if (f?.mods.selfdoc?.selfDocStatus) docBytes = Number((await f.mods.selfdoc.selfDocStatus(root))?.bytes ?? 0);
  } catch { /* 没有身份文档 */ }
  let stances = 0;
  try {
    if (f?.mods.stance?.buildStances && ov.state) stances = f.mods.stance.buildStances(ov.state).length;
    else if (Array.isArray(ov.state?.stances)) stances = ov.state.stances.length;
  } catch { /* 降级 */ }
  let rules = [];
  try {
    if (f?.mods.unlock?.ruleStatus && ov.state) {
      const limits = f.mods.unlock.offerLimits ? f.mods.unlock.offerLimits(ov.config) : undefined;
      rules = f.mods.unlock.ruleStatus(ov.events, ov.state, Date.now(), limits).map((r) => ({
        id: r.id, title: r.title ?? r.id, active: r.active === true, ready: r.ready === true, pending: r.pending ?? null
      }));
    }
  } catch { /* 降级 */ }
  const bili = await readBiliLogin();
  return { docBytes, stances, rules, bili };
}

export function readDataInfo(root) {
  const base = root || fallbackRoot();
  let eventsBytes = 0;
  let configMtime = null;
  try { eventsBytes = statSync(join(base, 'events.jsonl')).size; } catch { /* 无文件 */ }
  try { configMtime = statSync(join(base, 'config.json')).mtimeMs; } catch { /* 无文件 */ }
  return {
    root: base,
    eventsBytes,
    configMtime: configMtime ? fmtTime(configMtime) : '—',
    backupExists: existsSync(join(base, 'backups')),
    logExists: existsSync(join(base, 'logs', 'dsh-fish.log'))
  };
}

/** 给状态条用的轻量摘要（不读全量事件流；缓存由调用方定时刷新）。 */
export async function readStripSummary() {
  const f = await fish();
  if (!f) return { available: false, text: '鱼·观测台' };
  const { config } = await readConfig();
  const events = await readEventsSafe(f.root);
  let status = null;
  let state = null;
  try { status = f.mods.status.deriveStatus({ events, config, now: new Date() }); } catch { /* 忽略 */ }
  try { state = f.mods.derive.deriveSelf(events, { growthDays: config.growthDays, owner: config.owner }); } catch { /* 忽略 */ }
  const day = state?.day;
  const stage = state?.stageName;
  const label = status?.label;
  const text = stage && Number.isFinite(day) ? `鱼 第${day}天 · ${stage}` : label ? `鱼 · ${label}` : '鱼·观测台';
  return { available: true, text: clipText(text, 24), label, day, stage };
}

export { clipText, fmtTime };

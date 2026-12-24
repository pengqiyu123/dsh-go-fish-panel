// 鱼：把大肥鱼（dsh-fish）落在盘上的东西摆进 DSH Go 原生面板。
// 四个原生面板：观测台（状态/常用开关）、生活（只读记录）、设置（113 项对齐 dsh-fish 1.4.3）、
// 数据（日志/体检/关于）。读数据走 dsh-fish 自己的 store/derive/status/health 模块；
// 写设置走 dsh-fish 的 updateConfig（文件锁、坏配置保护、归一化都在那边）。
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

import { DEFAULTS, KNOBS, PAGES, currentFrom, applyFormAsync } from './config-form.js';
import {
  fallbackRoot, readConfig, readOverview, readDiary, readEventsPage, readDecisions,
  readInbox, readAsks, readWorks, readDreams, readHistory, readOutings, readReports,
  readLogs, readDataInfo, readStripSummary, readMeta, fishInfo, clipText, fmtTime
} from './fish-api.js';

export const name = 'local-fish-panel';

// ---- 侧边栏开关：只动 ui.json 里 plugins.seats 的 sidebar.panellist 座位。
const DSH_HOME = () => (process.env.DSH_HOME || join(homedir(), '.dsh'));
const UI_FILE = () => join(DSH_HOME(), 'dsh-go', 'ui.json');
const SEAT_SLOT = 'sidebar.panellist';

function readUI() {
  let raw;
  try {
    raw = readFileSync(UI_FILE(), 'utf8');
  } catch (e) {
    return e && e.code === 'ENOENT' ? {} : null;
  }
  if (!raw.trim()) return {};
  try {
    const ui = JSON.parse(raw);
    return ui && typeof ui === 'object' && !Array.isArray(ui) ? ui : null;
  } catch {
    return null;
  }
}

function sideHidden() {
  const ui = readUI() || {};
  const seats = (ui.plugins && ui.plugins.seats) || {};
  const slot = seats[SEAT_SLOT] || {};
  return slot[name] === 'hidden';
}

function setSideHidden(hidden) {
  const ui = readUI();
  if (!ui) throw new Error('ui.json 读不出来');
  ui.version = ui.version || 1;
  const plugins = ui.plugins && typeof ui.plugins === 'object' ? ui.plugins : {};
  const seats = plugins.seats && typeof plugins.seats === 'object' ? plugins.seats : {};
  const slot = seats[SEAT_SLOT] && typeof seats[SEAT_SLOT] === 'object' ? seats[SEAT_SLOT] : {};
  slot[name] = hidden ? 'hidden' : 'native';
  if (Object.keys(slot).length) seats[SEAT_SLOT] = slot;
  else delete seats[SEAT_SLOT];
  if (Object.keys(seats).length) plugins.seats = seats;
  else delete plugins.seats;
  if (Object.keys(plugins).length) ui.plugins = plugins;
  else delete ui.plugins;
  mkdirSync(join(DSH_HOME(), 'dsh-go'), { recursive: true });
  writeFileSync(UI_FILE(), JSON.stringify(ui, null, 2) + '\n');
}

const pad = (n) => String(n).padStart(2, '0');
function fmt(ts) {
  if (!ts) return '—';
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return '—';
  return `${d.getMonth() + 1}/${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function clip(text, max) {
  const s = String(text ?? '').replace(/\s+/g, ' ').trim();
  return s.length > max ? s.slice(0, max - 1) + '…' : s;
}

// App 表单回传是嵌套对象；side 用的是 data.side 这种完整绑定路径，裸键与结尾键都认。
export function pickField(value, key) {
  const seen = new Set();
  const walk = (v, depth) => {
    if (!v || typeof v !== 'object' || depth > 5 || seen.has(v)) return undefined;
    seen.add(v);
    if (Object.prototype.hasOwnProperty.call(v, key)) return v[key];
    for (const k of Object.keys(v)) {
      if (k.endsWith('.' + key)) return v[k];
    }
    for (const k of ['value', 'values', 'f', 'data', 'fields', 'form']) {
      const hit = walk(v[k], depth + 1);
      if (hit !== undefined) return hit;
    }
    return undefined;
  };
  return walk(value, 0);
}

// ---- 翻页状态按「面板 + 会话」记；view(scope) 每次 refresh 都重调。
const pageState = new Map();
const scopeKey = (scope) => (scope && (scope.sessionId || scope.session || scope.id)) || '*';
const stateKey = (panel, scope) => `${panel}:${scopeKey(scope)}`;
const pageOf = (panel, scope, fallback) => pageState.get(stateKey(panel, scope)) || fallback;
const setPage = (panel, scope, page) => pageState.set(stateKey(panel, scope), page);

// ---- 控件：一个 KNOB 画成一到三个控件。
function timeControls(k) {
  const out = [
    { type: 'time', label: k.label + '·开始', bind: 'data.f.' + k.key + 'Start' },
    { type: 'time', label: k.label + '·结束', bind: 'data.f.' + k.key + 'End' }
  ];
  if (k.follow) out.push({ type: 'toggle', label: '不单独设，跟着作息走', bind: 'data.f.' + k.key + 'Follow' });
  return out;
}

function controlOf(k) {
  if (k.kind === 'win') return timeControls(k);
  const base = { label: k.unit ? `${k.label}（${k.unit}）` : k.label, bind: 'data.f.' + k.key };
  if (k.kind === 'bool') return [{ type: 'toggle', ...base }];
  if (k.kind === 'list') return [{ type: 'textField', ...base, placeholder: '用逗号隔开，留空就是不限' }];
  if (k.kind === 'text') return [{ type: 'textField', ...base, placeholder: k.placeholder || '' }];
  if (k.kind === 'enum' || k.kind === 'tri') {
    return [{ type: 'select', ...base, options: k.options.map((o) => ({ label: o.label, value: String(o.value) })) }];
  }
  const span = Number(k.max) - Number(k.min);
  if (Number.isFinite(span) && span > 0 && span <= 10 && (k.step || 1) === 1) {
    return [{ type: 'slider', ...base, min: k.min, max: k.max, step: 1 }];
  }
  return [{ type: 'number', ...base, min: k.min, max: k.max, step: k.step }];
}

function sectionsOf(pageId) {
  const groups = [];
  for (const k of KNOBS) {
    if (k.panel !== pageId) continue;
    let g = groups.find((x) => x.label === k.group);
    if (!g) { g = { label: k.group, children: [] }; groups.push(g); }
    for (const c of controlOf(k)) g.children.push(c);
  }
  return groups;
}

const QUICK = [
  { key: 'biliEnabled', label: '允许她上 B 站' },
  { key: 'dreamEnabled', label: '会做梦' },
  { key: 'diaryEnabled', label: '每天写日记' },
  { key: 'proactiveEnabled', label: '可以主动找你' }
];

// ---- 观测台（主面板）
async function mainSnapshot() {
  const ov = await readOverview();
  const meta = await readMeta(ov);
  const cur = currentFrom(ov.config);
  const events = ov.events || [];
  const said = [];
  const grew = [];
  for (let i = events.length - 1; i >= 0 && said.length < 5; i -= 1) {
    const e = events[i];
    if (!e || (e.type !== 'utterance' && e.type !== 'voice')) continue;
    const text = clip(e.text, 100);
    if (text) said.push({ title: text, subtitle: fmt(e.ts ?? e.at) });
  }
  for (let i = events.length - 1; i >= 0 && grew.length < 8; i -= 1) {
    const e = events[i];
    if (!e || e.type === 'meta') continue;
    const text = clip(e.text, 80);
    if (!text) continue;
    grew.push({ title: text, subtitle: `${fmt(e.ts ?? e.at)} · ${e.type}`, tone: e.type === 'heard' ? 'muted' : undefined });
  }
  const state = ov.state;
  const health = ov.health;
  const stagePeak = state?.stagePeak != null ? `曾到第 ${state.stagePeak} 阶段` : '';
  const growthCaption = `${state?.stageName ?? '—'} · 第 ${state?.day ?? '—'} / ${state?.growthDays ?? ov.config?.growthDays ?? '—'} 天${stagePeak ? ' · ' + stagePeak : ''}`;
  const notice = ov.available
    ? (ov.broken ? 'config.json 读不出来：设置暂时只能看，先修复配置文件。' : '')
    : '找不到 dsh-fish：只显示降级的文件信息；请确认 dsh-fish 已安装。';
  return {
    side: !sideHidden(),
    fishVersion: ov.available ? `dsh-fish ${ov.version || '?'}` : 'dsh-fish 不可用',
    day: String(state?.day ?? '—'),
    dayNumber: Number(state?.day ?? 0),
    growthDaysNum: Math.max(1, Number(state?.growthDays ?? ov.config?.growthDays ?? 30)),
    growthText: `${state?.day ?? '—'} / ${state?.growthDays ?? ov.config?.growthDays ?? '—'} 天`,
    growthCaption,
    stage: state?.stageName ?? '—',
    stagePeak: state?.stagePeak != null ? `曾到第 ${state.stagePeak} 阶段` : '',
    label: ov.status?.label ?? '—',
    detail: ov.status?.detail ?? '',
    statusLine: `${ov.status?.label ?? '—'}${ov.status?.detail ? ' · ' + ov.status.detail : ''}`,
    statusTone: ov.status?.awake === true ? 'good' : 'info',
    beliefCount: String(state?.beliefCount ?? 0),
    solidCount: String(state?.solidTotal ?? state?.solid?.length ?? 0),
    tensionCount: String(Array.isArray(state?.tensions) ? state.tensions.length : state?.tensionsTotal ?? 0),
    scarCount: String(state?.scarCount ?? (Array.isArray(state?.scars) ? state.scars.length : 0)),
    absenceText: state ? `冷落 ${state.absenceDays ?? 0} 天` : '—',
    healthText: health ? (health.ok === false ? '体检有提示' : `体检正常 · ${health.events ?? 0} 条事件`) : '体检不可用',
    eventsTotal: String(events.length),
    stanceCount: String(meta.stances ?? 0),
    docText: `${meta.docBytes ?? 0} 字`,
    biliText: meta.bili?.loggedIn ? `已登录${meta.bili.name ? ' · ' + meta.bili.name : ''}` : '未登录',
    ruleText: (() => {
      const rules = meta.rules || [];
      if (!rules.length) return '—';
      const active = rules.filter((r) => r.active).length;
      const ready = rules.filter((r) => r.ready && !r.active).length;
      return `已授权 ${active} · 可申请 ${ready}`;
    })(),
    f: { biliEnabled: cur.biliEnabled, dreamEnabled: cur.dreamEnabled, diaryEnabled: cur.diaryEnabled, proactiveEnabled: cur.proactiveEnabled },
    said,
    grew,
    notice
  };
}

function mainView() {
  return {
    v: 2,
    type: 'stack',
    title: '鱼·观测台',
    accent: 'app',
    style: { gap: 'M' },
    children: [
      { type: 'text', text: { $: 'data.notice' }, tone: 'muted' },
      { type: 'callout', text: { $: 'data.statusLine' }, tone: { $: 'data.statusTone' } },
      {
        type: 'progress',
        value: { $: 'data.dayNumber' },
        max: { $: 'data.growthDaysNum' },
        label: '成长进度',
        caption: { $: 'data.growthCaption' },
        tone: 'good'
      },
      {
        type: 'row',
        style: { gap: 'S' },
        children: [
          { type: 'metric', label: '阶段', value: { $: 'data.stage' } },
          { type: 'metric', label: '判断', value: { $: 'data.beliefCount' } }
        ]
      },
      {
        type: 'row',
        style: { gap: 'S' },
        children: [
          { type: 'metric', label: '事件', value: { $: 'data.eventsTotal' } },
          { type: 'metric', label: '冷落', value: { $: 'data.absenceText' } }
        ]
      },
      {
        type: 'actions',
        items: [
          { label: '生活', action: 'openLife', icon: 'heart' },
          { label: '设置', action: 'openSettings', icon: 'settings' },
          { label: '数据', action: 'openData', icon: 'chart' },
          { label: '刷新', action: 'refresh', icon: 'refresh' }
        ]
      },
      { type: 'text', text: '常用开关', style: { size: 'title', weight: 'bold' } },
      {
        type: 'form',
        submit: 'saveQuick',
        submitLabel: '应用',
        children: [
          ...QUICK.map((q) => ({ type: 'toggle', label: q.label, bind: 'data.f.' + q.key })),
          { type: 'text', text: '全部 113 项设置在「设置」面板；凭据、云端目标、工具白名单等仍在网页版「设置 → 大肥鱼」。', tone: 'muted' }
        ]
      },
      {
        type: 'collapsible',
        label: '她的状态（判断、立场、身份、体检）',
        expanded: false,
        children: [
          {
            type: 'keyValue',
            items: [
              ['很牢', { $: 'data.solidCount' }],
              ['矛盾', { $: 'data.tensionCount' }],
              ['疤', { $: 'data.scarCount' }],
              ['立场', { $: 'data.stanceCount' }],
              ['身份文档', { $: 'data.docText' }],
              ['B 站登录', { $: 'data.biliText' }],
              ['规则', { $: 'data.ruleText' }],
              ['体检', { $: 'data.healthText' }],
              ['版本', { $: 'data.fishVersion' }],
              ['成长记录', { $: 'data.growthText' }]
            ]
          }
        ]
      },
      { type: 'text', text: '最近她说的', style: { size: 'title', weight: 'bold' } },
      { type: 'list', items: { $: 'data.said' } },
      {
        type: 'collapsible',
        label: '成长记录',
        expanded: false,
        children: [
          { type: 'list', items: { $: 'data.grew' } }
        ]
      },
      {
        type: 'collapsible',
        label: '面板设置',
        expanded: false,
        children: [
          {
            type: 'form',
            submit: 'saveSide',
            submitLabel: '应用',
            children: [
              { type: 'toggle', label: '放进侧边栏', bind: 'data.side' },
              { type: 'text', text: '关掉后鱼只留在插件详情与全部功能里，侧边栏那一格空出来。改完点「应用」。', tone: 'muted' }
            ]
          }
        ]
      }
    ]
  };
}

// ---- 设置面板：目录 + 六页设置
function settingsSnapshot(page) {
  return readConfig().then(({ config, broken }) => ({
    f: currentFrom(config),
    broken: broken === true,
    page
  }));
}

function settingsView(pageId) {
  const page = PAGES.find((p) => p.id === pageId);
  if (!page) return settingsMenuView();
  const groups = sectionsOf(page.id);
  return {
    v: 2,
    type: 'stack',
    title: page.title,
    children: [
      { type: 'text', text: page.note, tone: 'muted' },
      {
        type: 'form',
        submit: 'save',
        submitLabel: '保存这一页',
        children: [
          ...groups.map((g) => ({ type: 'collapsible', label: g.label, expanded: true, children: g.children })),
          { type: 'text', text: '保存走 dsh-fish 的配置锁；没改的键不会写入；起止相同、越界或非法时区会被拦下。', tone: 'muted' }
        ]
      },
      {
        type: 'actions',
        items: [
          { label: '回观测台', action: 'openMain', icon: 'heart' },
          { label: '设置目录', action: 'goSettingsMenu', icon: 'list' },
          { label: '上一页', action: 'goPrev', icon: 'expand' },
          { label: '下一页', action: 'goNext', icon: 'collapse' }
        ]
      }
    ]
  };
}

function settingsMenuView() {
  return {
    v: 2,
    type: 'stack',
    title: '鱼·设置',
    children: [
      { type: 'text', text: '共 113 项设置，按生活分页；每页保存时只写你改过的键。', tone: 'muted' },
      {
        type: 'list',
        items: PAGES.map((p) => ({
          title: p.title,
          subtitle: p.sub,
          trailing: '›',
          icon: p.icon,
          action: p.go
        }))
      },
      {
        type: 'actions',
        items: [
          { label: '回观测台', action: 'openMain', icon: 'heart' },
          { label: '刷新', action: 'refresh', icon: 'refresh' }
        ]
      }
    ]
  };
}

// ---- 生活面板（只读记录）
const LIFE_PAGES = [
  { id: 'menu', title: '鱼·生活', label: '目录', icon: 'heart', go: 'goLifeMenu', sub: '日记、事件、纸条、作品与出门' },
  { id: 'diary', title: '鱼·日记', label: '日记', icon: 'book', go: 'goLifeDiary', sub: '她每天写下的东西' },
  { id: 'events', title: '鱼·事件', label: '事件', icon: 'list', go: 'goLifeEvents', sub: '最近发生的事' },
  { id: 'decisions', title: '鱼·判决账', label: '判决', icon: 'table', go: 'goLifeDecisions', sub: '她为什么醒、为什么没开口' },
  { id: 'inbox', title: '鱼·小纸条', label: '纸条', icon: 'mail', go: 'goLifeInbox', sub: '她特意留给你的话' },
  { id: 'asks', title: '鱼·请求', label: '请求', icon: 'question', go: 'goLifeAsks', sub: '她提出的请求与裁决' },
  { id: 'works', title: '鱼·作品', label: '作品', icon: 'gallery', go: 'goLifeWorks', sub: '她留下的东西' },
  { id: 'dreams', title: '鱼·梦', label: '梦', icon: 'star', go: 'goLifeDreams', sub: '她做过的梦' },
  { id: 'history', title: '鱼·看过的', label: '看过的', icon: 'video', go: 'goLifeHistory', sub: '最近看过的视频' },
  { id: 'outing', title: '鱼·出门', label: '出门', icon: 'travel', go: 'goLifeOuting', sub: '出门与请神状态' },
  { id: 'reports', title: '鱼·日报', label: '日报', icon: 'article', go: 'goLifeReports', sub: '每日报告' }
];
const lifeMeta = (id) => LIFE_PAGES.find((p) => p.id === id) || LIFE_PAGES[0];

async function lifeSnapshot(page) {
  if (page === 'menu') {
    const [ov, diary, inbox, asks, works, dreams, history, outing, reports, decisions] = await Promise.all([
      readOverview(), readDiary(), readInbox(), readAsks(), readWorks(), readDreams(),
      readHistory(), readOutings(), readReports(), readDecisions()
    ]);
    return {
      label: ov.status?.label ?? '—',
      detail: ov.status?.detail ?? '',
      day: String(ov.state?.day ?? '—'),
      stage: ov.state?.stageName ?? '—',
      diary: String(diary.dates?.length ?? 0),
      inboxUnread: String(inbox.unread ?? 0),
      askPending: String(asks.pending?.length ?? 0),
      works: String(works.rows?.length ?? 0),
      dreams: String(dreams.rows?.length ?? 0),
      history: String(history.rows?.length ?? 0),
      outing: outing.active ? (outing.active.place || '在外面') : '在家',
      reports: String(reports.dates?.length ?? 0),
      decisions: String(decisions.total ?? 0)
    };
  }
  if (page === 'diary') {
    const d = await readDiary();
    return {
      title: '鱼·日记',
      note: d.visible ? '她默认写日记，但只有开启「日记给你看」才会在这里显示正文。' : '日记默认不给你看；在「设置 → 作息」打开「日记给你看」后可读。',
      rows: (d.items || []).map((x) => ({ title: x.day, subtitle: x.text }))
    };
  }
  if (page === 'events') {
    const e = await readEventsPage(30);
    return {
      title: '鱼·事件',
      note: `事件流共 ${e.total} 条；这里显示最近 30 条非 meta 记录。`,
      rows: (e.rows || []).map((x) => ({ title: `${x.time} · ${x.type}`, subtitle: x.text }))
    };
  }
  if (page === 'decisions') {
    const d = await readDecisions();
    return {
      title: '鱼·判决账',
      note: `近 14 天共 ${d.total ?? 0} 条判决；只记为什么醒/没醒/回没回，不算分数。`,
      summary: (d.summary || []).slice(0, 8).map((x) => ({ title: `${x.label} × ${x.count}`, subtitle: `醒 ${x.woke} · 回 ${x.replied}` })),
      rows: (d.recent || []).map((x) => ({ title: `${fmt(x.at)} · ${x.label || x.code || ''}`, subtitle: `${x.woke === true ? '醒了' : '没醒'}${x.replied === true ? ' · 回了' : ''}` }))
    };
  }
  if (page === 'inbox') {
    const i = await readInbox();
    return {
      title: '鱼·小纸条',
      note: `共 ${i.total ?? 0} 条，未读 ${i.unread ?? 0} 条；只列她特意留下的“信”。`,
      rows: (i.rows || []).map((x) => ({ title: `${x.time}${x.unread ? ' · 未读' : ''}`, subtitle: x.text }))
    };
  }
  if (page === 'asks') {
    const a = await readAsks();
    return {
      title: '鱼·请求',
      note: `待答 ${a.pending.length} 条；已答/已过期 ${a.history.length} 条。原生只读，裁决请回网页版或对话处理。`,
      pending: a.pending.map((x) => ({ title: x.question, subtitle: `${x.time} · ${x.kind}` })),
      rows: a.history.map((x) => ({ title: x.question, subtitle: `${x.time} · ${x.done ? '已结束' : (x.verdict || '已答')}` }))
    };
  }
  if (page === 'works') {
    const w = await readWorks();
    return {
      title: '鱼·作品',
      note: `共 ${w.total ?? 0} 件；这里只列标题，查看文件/版本请回网页版。`,
      rows: (w.rows || []).map((x) => ({ title: x.title || '未命名作品', subtitle: `${x.kind || '作品'}${x.state ? ' · ' + x.state : ''} · 版本 ${x.versions}` }))
    };
  }
  if (page === 'dreams') {
    const d = await readDreams();
    return { title: '鱼·梦', note: `最近 ${d.rows.length} 条梦。`, rows: d.rows.map((x) => ({ title: x.time, subtitle: x.text })) };
  }
  if (page === 'history') {
    const h = await readHistory();
    return {
      title: '鱼·看过的',
      note: `最近 ${h.rows.length} 条视频记录（自动逛/点开/看画面）。`,
      rows: h.rows.map((x) => ({ title: x.title, subtitle: `${x.date}${x.up ? ' · ' + x.up : ''}${x.how ? ' · ' + x.how : ''}` }))
    };
  }
  if (page === 'outing') {
    const o = await readOutings();
    return {
      title: '鱼·出门',
      note: o.active ? `她现在在外面：${o.active.place}（${o.active.startedAt} 起）。` : '她现在在家。出门/请神的开始、结束与核对在网页版。',
      rows: (o.rows || []).map((x) => ({ title: x.title, subtitle: `${x.time}${x.ended ? ' · 已结束' : ' · 还在外面'}` }))
    };
  }
  if (page === 'reports') {
    const r = await readReports();
    return {
      title: '鱼·日报',
      note: `最近 ${r.dates.length} 篇日报；完整报告与导出在网页版。`,
      rows: (r.items || []).map((x) => ({ title: x.day, subtitle: x.text }))
    };
  }
  return { title: '鱼·生活', note: '', rows: [] };
}

function lifeMenuView() {
  return {
    v: 2,
    type: 'stack',
    title: '鱼·生活',
    children: [
      { type: 'text', text: '这些是她的生活记录，只读；写操作与恢复类操作在网页版「设置 → 大肥鱼」。', tone: 'muted' },
      {
        type: 'keyValue',
        items: [
          ['现在', { $: 'data.label' }],
          ['成长', { $: 'data.day' }],
          ['阶段', { $: 'data.stage' }],
          ['日记', { $: 'data.diary' }],
          ['纸条未读', { $: 'data.inboxUnread' }],
          ['待答请求', { $: 'data.askPending' }],
          ['作品', { $: 'data.works' }],
          ['看过的', { $: 'data.history' }],
          ['出门', { $: 'data.outing' }],
          ['日报', { $: 'data.reports' }]
        ]
      },
      {
        type: 'list',
        items: LIFE_PAGES.filter((p) => p.id !== 'menu').map((p) => ({
          title: p.title,
          subtitle: p.sub,
          trailing: '›',
          icon: p.icon,
          action: p.go
        }))
      },
      {
        type: 'actions',
        items: [
          { label: '回观测台', action: 'openMain', icon: 'heart' },
          { label: '设置', action: 'openSettings', icon: 'settings' },
          { label: '数据', action: 'openData', icon: 'chart' },
          { label: '刷新', action: 'lifeRefresh', icon: 'refresh' }
        ]
      }
    ]
  };
}

function lifePageView(page) {
  const meta = lifeMeta(page);
  const children = [
    { type: 'text', text: { $: 'data.note' }, tone: 'muted' }
  ];
  if (page === 'decisions') {
    children.push({ type: 'text', text: '按原因聚合', style: { size: 'title' } });
    children.push({ type: 'list', items: { $: 'data.summary' } });
    children.push({ type: 'text', text: '最近记录', style: { size: 'title' } });
  } else if (page === 'asks') {
    children.push({ type: 'text', text: '待答', style: { size: 'title' } });
    children.push({ type: 'list', items: { $: 'data.pending' } });
    children.push({ type: 'text', text: '历史', style: { size: 'title' } });
  } else {
    children.push({ type: 'text', text: meta.title, style: { size: 'title' } });
  }
  children.push({ type: 'list', items: { $: 'data.rows' } });
  children.push({
    type: 'actions',
    items: [
      { label: '回观测台', action: 'openMain', icon: 'heart' },
      { label: '回生活', action: 'goLifeMenu', icon: 'list' },
      { label: '上一页', action: 'lifePrev', icon: 'expand' },
      { label: '下一页', action: 'lifeNext', icon: 'collapse' }
    ]
  });
  return { v: 2, type: 'stack', title: meta.title, children };
}

// ---- 数据面板：日志/体检/关于
const DATA_PAGES = [
  { id: 'menu', title: '鱼·数据', label: '目录', icon: 'chart', go: 'goDataMenu', sub: '版本、位置、日志、体检与网页版入口' },
  { id: 'logs', title: '鱼·运行日志', label: '日志', icon: 'terminal', go: 'goDataLogs', sub: '最近 30 行' },
  { id: 'health', title: '鱼·体检', label: '体检', icon: 'check', go: 'goDataHealth', sub: '事件类型、矛盾与旧判断' },
  { id: 'about', title: '鱼·关于', label: '关于', icon: 'info', go: 'goDataAbout', sub: '版本、位置与网页版专属操作' }
];
const dataMeta = (id) => DATA_PAGES.find((p) => p.id === id) || DATA_PAGES[0];

async function dataSnapshot(page) {
  if (page === 'menu') {
    const ov = await readOverview();
    const [info, rootInfo, meta] = await Promise.all([fishInfo(), fishInfo(), readMeta(ov)]);
    const dir = readDataInfo(rootInfo.root);
    return {
      version: info.available ? `dsh-fish ${info.version}` : 'dsh-fish 不可用',
      root: dir.root,
      events: String(ov.events.length),
      config: ov.broken ? 'config.json 读不出来' : '正常',
      backup: dir.backupExists ? '有 backups/' : '没有 backups/',
      log: dir.logExists ? '有日志' : '没有日志',
      health: ov.health ? (ov.health.ok === false ? '有提示' : '正常') : '不可用',
      bili: meta.bili?.loggedIn ? `已登录${meta.bili.name ? ' · ' + meta.bili.name : ''}` : '未登录',
      identity: `${meta.docBytes ?? 0} 字 · 立场 ${meta.stances ?? 0}`
    };
  }
  if (page === 'logs') {
    const l = await readLogs(30);
    return { title: '鱼·运行日志', note: l.exists ? '最近 30 行；完整日志、导出与清空在网页版。' : '还没找到日志文件。', rows: l.lines.map((x) => ({ title: x })) };
  }
  if (page === 'health') {
    const ov = await readOverview();
    const h = ov.health;
    if (!h) return { title: '鱼·体检', note: '体检数据不可用。', rows: [] };
    return {
      title: '鱼·体检',
      note: `事件 ${h.events ?? 0} 条 · ${h.days ?? 0} 天 · 判断 ${h.beliefs ?? 0} · 很牢 ${h.solid ?? 0} · 矛盾 ${h.tensionsTotal ?? 0}`,
      rows: (h.byType || []).map((x) => ({ title: x.type, subtitle: `${x.count} 条` })),
      extra: [
        { title: '会改写/隐瞒', subtitle: `${h.guards?.rewrite ?? 0} / ${h.guards?.secret ?? 0}` },
        { title: '重审', subtitle: `本周 ${h.revises?.week ?? 0} · 更准 ${h.revises?.refined ?? 0} · 推翻 ${h.revises?.refuted ?? 0}` },
        { title: '翻案', subtitle: `${h.flips ?? 0}` },
        { title: '快忘了', subtitle: `${h.stale?.length ?? 0}` }
      ]
    };
  }
  if (page === 'about') {
    const info = await fishInfo();
    const dir = readDataInfo(info.root);
    return {
      title: '鱼·关于',
      note: '原生面板做只读观测、设置与安全的状态查看；需要浏览器/桌面/宿主服务的操作回网页版。',
      version: info.available ? `dsh-fish ${info.version}` : 'dsh-fish 不可用',
      root: dir.root,
      webOnly: [
        { title: 'B 站扫码登录 / 粘贴 cookie', subtitle: '设置 → 大肥鱼 → 上网' },
        { title: '手动备份 / 恢复 / 云端目标', subtitle: '设置 → 大肥鱼 → 数据' },
        { title: '工具白名单、记忆后端、桥接', subtitle: '设置 → 大肥鱼 → 插件' },
        { title: '出门/请神、重置与导入', subtitle: '设置 → 大肥鱼 → 出门/数据' }
      ]
    };
  }
  return { title: '鱼·数据', note: '', rows: [] };
}

function dataMenuView() {
  return {
    v: 2,
    type: 'stack',
    title: '鱼·数据',
    children: [
      { type: 'text', text: '这里只读；需要会改动宿主/会话的操作请回网页版。', tone: 'muted' },
      {
        type: 'keyValue',
        items: [
          ['版本', { $: 'data.version' }],
          ['数据目录', { $: 'data.root' }],
          ['事件', { $: 'data.events' }],
          ['配置', { $: 'data.config' }],
          ['备份', { $: 'data.backup' }],
          ['日志', { $: 'data.log' }],
          ['体检', { $: 'data.health' }],
          ['B 站登录', { $: 'data.bili' }],
          ['身份', { $: 'data.identity' }]
        ]
      },
      {
        type: 'list',
        items: DATA_PAGES.filter((p) => p.id !== 'menu').map((p) => ({
          title: p.title,
          subtitle: p.sub,
          trailing: '›',
          icon: p.icon,
          action: p.go
        }))
      },
      {
        type: 'actions',
        items: [
          { label: '回观测台', action: 'openMain', icon: 'heart' },
          { label: '生活', action: 'openLife', icon: 'heart' },
          { label: '设置', action: 'openSettings', icon: 'settings' },
          { label: '刷新', action: 'dataRefresh', icon: 'refresh' }
        ]
      }
    ]
  };
}

function dataPageView(page) {
  const meta = dataMeta(page);
  if (page === 'about') {
    return {
      v: 2,
      type: 'stack',
      title: meta.title,
      children: [
        { type: 'text', text: { $: 'data.note' }, tone: 'muted' },
        {
          type: 'keyValue',
          items: [
            ['版本', { $: 'data.version' }],
            ['数据目录', { $: 'data.root' }]
          ]
        },
        { type: 'text', text: '网页版专属操作', style: { size: 'title' } },
        { type: 'list', items: { $: 'data.webOnly' } },
        {
          type: 'actions',
          items: [
            { label: '回观测台', action: 'openMain', icon: 'heart' },
            { label: '回数据', action: 'goDataMenu', icon: 'list' },
            { label: '刷新', action: 'dataRefresh', icon: 'refresh' }
          ]
        }
      ]
    };
  }
  if (page === 'health') {
    return {
      v: 2,
      type: 'stack',
      title: meta.title,
      children: [
        { type: 'text', text: { $: 'data.note' }, tone: 'muted' },
        { type: 'text', text: '事件类型', style: { size: 'title' } },
        { type: 'list', items: { $: 'data.rows' } },
        { type: 'list', items: { $: 'data.extra' } },
        {
          type: 'actions',
          items: [
            { label: '回观测台', action: 'openMain', icon: 'heart' },
            { label: '回数据', action: 'goDataMenu', icon: 'list' },
            { label: '刷新', action: 'dataRefresh', icon: 'refresh' }
          ]
        }
      ]
    };
  }
  return {
    v: 2,
    type: 'stack',
    title: meta.title,
    children: [
      { type: 'text', text: { $: 'data.note' }, tone: 'muted' },
      { type: 'list', items: { $: 'data.rows' } },
      {
        type: 'actions',
        items: [
          { label: '回观测台', action: 'openMain', icon: 'heart' },
          { label: '回数据', action: 'goDataMenu', icon: 'list' },
          { label: '上一页', action: 'dataPrev', icon: 'expand' },
          { label: '下一页', action: 'dataNext', icon: 'collapse' }
        ]
      }
    ]
  };
}

// ---- 面板视图入口：按模块里的当前页决定画哪一页。
function viewLife(scope) {
  const page = pageOf('fish-life', scope, 'menu');
  return page === 'menu' ? lifeMenuView() : lifePageView(page);
}
function viewSettings(scope) {
  const page = pageOf('fish-settings', scope, 'menu');
  return page === 'menu' ? settingsMenuView() : settingsView(page);
}
function viewData(scope) {
  const page = pageOf('fish-data', scope, 'menu');
  return page === 'menu' ? dataMenuView() : dataPageView(page);
}

// ---- 通用的翻页/刷新动作。
function makeGo(panel, pages, scope, page, patchFn) {
  setPage(panel, scope, page);
  return patchFn(page).then((patch) => ({ patch, refresh: true }));
}
const pageIndex = (pages, id) => Math.max(0, pages.findIndex((p) => p.id === id));
const neighbor = (pages, id, delta) => {
  const i = pageIndex(pages, id);
  if (i < 0) return pages[0].id;
  return pages[(i + delta + pages.length) % pages.length].id;
};

export function apply(ctx) {
  ctx.inject(['dshGo'], (ctx) => {
    // 主面板
    ctx.dshGo.panel('fish', {
      view: () => mainView(),
      data: (scope, emit) => {
        let stopped = false;
        void (async () => {
          try {
            const data = await mainSnapshot();
            if (!stopped) emit(data);
          } catch {
            if (!stopped) emit({ notice: '读取失败，请刷新重试。' });
          }
        })();
        return () => { stopped = true; };
      },
      actions: {
        refresh: async () => ({ patch: await mainSnapshot(), refresh: true }),
        openLife: () => ({ open: 'panel:fish-life' }),
        openSettings: () => ({ open: 'panel:fish-settings' }),
        openData: () => ({ open: 'panel:fish-data' }),
        saveQuick: async (scope, event) => {
          try {
            const { changed, notes } = await applyFormAsync(event);
            const patch = await mainSnapshot();
            return { toast: clip(changed > 0 ? `已保存 ${changed} 项` : (notes[0] || '没有改动'), 40), patch, refresh: true };
          } catch (e) {
            return { toast: clip(e?.message || '保存失败', 40) };
          }
        },
        saveSide: (scope, event) => {
          const v = pickField(event, 'side');
          if (v === undefined) return { toast: '没改动' };
          if (readUI() === null) return { toast: '改不了 ui.json：读不出来' };
          const on = v === true || v === 'true' || v === 1 || v === '1';
          if (on === !sideHidden()) return { toast: '没改动' };
          try {
            setSideHidden(!on);
            return { toast: on ? '已放回侧边栏' : '已从侧边栏收起', patch: { side: on }, refresh: true };
          } catch (e) {
            return { toast: '改不了 ui.json：' + clip(e && e.message, 40) };
          }
        }
      }
    });

    // 生活
    const lifeActions = {
      openMain: () => ({ open: 'panel:fish' }),
      openSettings: () => ({ open: 'panel:fish-settings' }),
      openData: () => ({ open: 'panel:fish-data' }),
      lifeRefresh: async (scope) => {
        const page = pageOf('fish-life', scope, 'menu');
        return { patch: await lifeSnapshot(page), refresh: true };
      },
      lifePrev: (scope) => {
        const page = neighbor(LIFE_PAGES, pageOf('fish-life', scope, 'menu'), -1);
        return makeGo('fish-life', LIFE_PAGES, scope, page, lifeSnapshot);
      },
      lifeNext: (scope) => {
        const page = neighbor(LIFE_PAGES, pageOf('fish-life', scope, 'menu'), 1);
        return makeGo('fish-life', LIFE_PAGES, scope, page, lifeSnapshot);
      }
    };
    for (const p of LIFE_PAGES) lifeActions[p.go] = (scope) => makeGo('fish-life', LIFE_PAGES, scope, p.id, lifeSnapshot);
    ctx.dshGo.panel('fish-life', {
      view: (scope) => viewLife(scope),
      data: (scope, emit) => {
        let stopped = false;
        const page = pageOf('fish-life', scope, 'menu');
        void (async () => {
          try {
            const data = await lifeSnapshot(page);
            if (!stopped) emit(data);
          } catch {
            if (!stopped) emit({ note: '读取失败，请刷新重试。', rows: [] });
          }
        })();
        return () => { stopped = true; };
      },
      actions: lifeActions
    });

    // 设置：目录 + 六页
    const settingsActions = {
      openMain: () => ({ open: 'panel:fish' }),
      openLife: () => ({ open: 'panel:fish-life' }),
      openData: () => ({ open: 'panel:fish-data' }),
      goSettingsMenu: (scope) => makeGo('fish-settings', PAGES, scope, 'menu', settingsSnapshot),
      goPrev: (scope) => {
        const cur = pageOf('fish-settings', scope, 'menu');
        const page = cur === 'menu' ? PAGES[PAGES.length - 1].id : neighbor(PAGES, cur, -1);
        return makeGo('fish-settings', PAGES, scope, page, settingsSnapshot);
      },
      goNext: (scope) => {
        const cur = pageOf('fish-settings', scope, 'menu');
        const page = cur === 'menu' ? PAGES[0].id : neighbor(PAGES, cur, 1);
        return makeGo('fish-settings', PAGES, scope, page, settingsSnapshot);
      },
      refresh: async (scope) => {
        const page = pageOf('fish-settings', scope, 'menu');
        return { patch: await settingsSnapshot(page), refresh: true };
      },
      save: async (scope, event) => {
        try {
          const { changed, notes } = await applyFormAsync(event);
          const patch = await settingsSnapshot(pageOf('fish-settings', scope, 'menu'));
          return { toast: clip(changed > 0 ? `已保存 ${changed} 项` : (notes[0] || '没有改动'), 40), patch, refresh: true };
        } catch (e) {
          return { toast: clip(e?.message || '保存失败', 40) };
        }
      }
    };
    for (const p of PAGES) settingsActions[p.go] = (scope) => makeGo('fish-settings', PAGES, scope, p.id, settingsSnapshot);
    ctx.dshGo.panel('fish-settings', {
      view: (scope) => viewSettings(scope),
      data: (scope, emit) => {
        let stopped = false;
        const page = pageOf('fish-settings', scope, 'menu');
        void (async () => {
          try {
            const data = await settingsSnapshot(page);
            if (!stopped) emit(data);
          } catch {
            if (!stopped) emit({ f: {}, broken: true, page });
          }
        })();
        return () => { stopped = true; };
      },
      actions: settingsActions
    });

    // 数据
    const dataActions = {
      openMain: () => ({ open: 'panel:fish' }),
      openLife: () => ({ open: 'panel:fish-life' }),
      openSettings: () => ({ open: 'panel:fish-settings' }),
      dataRefresh: async (scope) => {
        const page = pageOf('fish-data', scope, 'menu');
        return { patch: await dataSnapshot(page), refresh: true };
      },
      dataPrev: (scope) => {
        const page = neighbor(DATA_PAGES, pageOf('fish-data', scope, 'menu'), -1);
        return makeGo('fish-data', DATA_PAGES, scope, page, dataSnapshot);
      },
      dataNext: (scope) => {
        const page = neighbor(DATA_PAGES, pageOf('fish-data', scope, 'menu'), 1);
        return makeGo('fish-data', DATA_PAGES, scope, page, dataSnapshot);
      }
    };
    for (const p of DATA_PAGES) dataActions[p.go] = (scope) => makeGo('fish-data', DATA_PAGES, scope, p.id, dataSnapshot);
    ctx.dshGo.panel('fish-data', {
      view: (scope) => viewData(scope),
      data: (scope, emit) => {
        let stopped = false;
        const page = pageOf('fish-data', scope, 'menu');
        void (async () => {
          try {
            const data = await dataSnapshot(page);
            if (!stopped) emit(data);
          } catch {
            if (!stopped) emit({ note: '读取失败，请刷新重试。', rows: [] });
          }
        })();
        return () => { stopped = true; };
      },
      actions: dataActions
    });

    // 状态条：动态显示成长第几天/阶段；失败退回静态文字。
    ctx.dshGo.strip('fishstrip', (scope, emit) => {
      let stopped = false;
      const tick = async () => {
        try {
          const s = await readStripSummary();
          if (!stopped) emit({ text: s.text || '鱼·观测台', icon: 'heart' });
        } catch {
          if (!stopped) emit({ text: '鱼·观测台', icon: 'heart' });
        }
      };
      void tick();
      const timer = setInterval(() => void tick(), 5 * 60 * 1000);
      return () => { stopped = true; clearInterval(timer); };
    });
  });
}

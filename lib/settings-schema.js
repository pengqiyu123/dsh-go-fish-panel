// 面板设置项定义（对齐 dsh-fish 1.4.3 的 DEFAULTS / LIMITS）。
// 这里只负责「显示什么、能改什么」；真正的归一化与写盘由 dsh-fish 的 updateConfig 完成。

export const DEFAULTS = {
  growthDays: 30,
  wakesPerDay: 1,
  window: ['20:00', '23:00'],
  absenceAfterDays: 2,
  daily: { events: 2, questions: 1, quietMin: 10 },
  diary: { enabled: true, visible: false, keepDays: 0 },
  works: { versionsPerDay: 2, keepVersions: true },
  browse: {
    enabled: true, perDay: 1, topN: 4, pendingDays: 7, rankingTids: 2,
    deepRead: 6, danmaku: 6, keywords: [], voices: true, window: null,
  },
  bili: { enabled: true, minIntervalMs: 800, jitterMs: 500, sub: true, read: 'page' },
  video: { enabled: true, perDay: 2, frames: 9 },
  avoid: { keywords: ['恐怖', '血腥', '鬼畜', '政治'], upMids: [], minDuration: 60 },
  comment: {
    enabled: false, perDay: 1, replyPerDay: 2, replyToReplies: true,
    scanEveryMin: 30, window: ['20:00', '23:00'], atOwner: true,
  },
  at: { enabled: false, scanEveryMin: 5, perDayMax: 20, others: true, ownerWake: true },
  people: { others: { enabled: false, perDayMax: 8, charMax: 300, perPersonPerDay: 1, rememberOthers: false } },
  proactive: {
    enabled: false, maxPerDay: 2, quietMinutes: 360,
    sendTools: [], foldSilent: true, idleCountsSeen: true,
    allowDoing: false, interestGate: false, consumePerDay: 1, consumePerWeek: 3, itemCooldownDays: 3,
  },
  notify: { enabled: false },
  chat: { rotateAfter: 120, carry: 3, replyChars: 0, anchor: false, timezone: '', clock: 'auto', replyWaitMs: 75000 },
  rooms: { groupRotateDays: 7 },
  memory: {
    docBudget: 3800, sleepEveryDays: 7, sleepKeep: 12, selfWake: true, echo: true,
    beliefsShown: 3, hearEvery: 3, prefetch: true, paused: false,
  },
  drive: { enabled: true },
  interest: { enabled: true },
  dream: { enabled: true },
  rules: { offers: true, holdDays: 3, cooldownDays: 3 },
  match: { cooldownDays: 3, dayMax: 2 },
  prompt: { quietForeignMemory: false, orderVolatileSections: true },
  owner: { pronoun: '他' },
  soul: { enabled: false },
  mood: { enabled: false },
  scene: { enabled: false },
  archive: { enabled: false },
  observe: { enabled: true, port: 0 },
  webui: { enabled: false },
  backup: { enabled: true, everyDays: 1, keep: 2, coreOnly: false, skipAttachments: true, withSecrets: false },
  cloud: { enabled: false, everyDays: 1, keep: 3, encrypt: true, latestUp: false },
  updates: { channel: 'release' },
  privacy: { sharedSession: null, hideOnlyInGroup: false },
  bridge: { port: 0, claim: false },
  tools: { restrict: true, showForeign: false },
};

export const KNOBS = [
  // ---------------- 鱼·作息 ----------------
  { panel: 'rhythm', group: '成长', key: 'growthDays', path: 'growthDays', kind: 'num', label: '成长周期', unit: '天', min: 7, max: 180, step: 1 },
  { panel: 'rhythm', group: '成长', key: 'absenceAfterDays', path: 'absenceAfterDays', kind: 'num', label: '冷落多少天才算疏远', unit: '天', min: 1, max: 30, step: 1 },
  { panel: 'rhythm', group: '成长', key: 'wakesPerDay', path: 'wakesPerDay', kind: 'num', label: '每天醒几次（0 = 只在你找她时在）', unit: '次', min: 0, max: 12, step: 1 },
  { panel: 'rhythm', group: '成长', key: 'window', path: 'window', kind: 'win', label: '每天几点醒' },
  { panel: 'rhythm', group: '成长', key: 'dailyEvents', path: 'daily.events', kind: 'num', label: '每天最多推几条成长事件', unit: '条', min: 0, max: 12, step: 1 },
  { panel: 'rhythm', group: '成长', key: 'dailyQuestions', path: 'daily.questions', kind: 'num', label: '其中「她问你」最多几条', unit: '条', min: 0, max: 6, step: 1 },
  { panel: 'rhythm', group: '成长', key: 'dailyQuietMin', path: 'daily.quietMin', kind: 'num', label: '你刚说完话的几分钟内不叫醒（0 = 不拦）', unit: '分钟', min: 0, max: 60, step: 1 },
  { panel: 'rhythm', group: '成长', key: 'chatReplyChars', path: 'chat.replyChars', kind: 'num', label: '她一轮最多写多少字（0 = 不限）', unit: '字', min: 0, max: 2000, step: 50 },

  { panel: 'rhythm', group: '作品', key: 'worksVersionsPerDay', path: 'works.versionsPerDay', kind: 'num', label: '每天最多留几版作品', unit: '版', min: 1, max: 20, step: 1 },
  { panel: 'rhythm', group: '作品', key: 'worksKeepVersions', path: 'works.keepVersions', kind: 'bool', label: '保留每一版作品' },

  { panel: 'rhythm', group: '日记', key: 'diaryEnabled', path: 'diary.enabled', kind: 'bool', label: '她每天写日记' },
  { panel: 'rhythm', group: '日记', key: 'diaryVisible', path: 'diary.visible', kind: 'bool', label: '日记给你看' },
  { panel: 'rhythm', group: '日记', key: 'diaryKeepDays', path: 'diary.keepDays', kind: 'num', label: '日记留多久（0 = 永久）', unit: '天', min: 0, max: 3650, step: 30 },

  { panel: 'rhythm', group: '她自己的事', key: 'sleepEveryDays', path: 'memory.sleepEveryDays', kind: 'num', label: '多久让她回头想一次（0 = 不主动想）', unit: '天', min: 0, max: 60, step: 1 },
  { panel: 'rhythm', group: '她自己的事', key: 'sleepKeep', path: 'memory.sleepKeep', kind: 'num', label: '总共留几条自述', unit: '条', min: 0, max: 100, step: 1 },
  { panel: 'rhythm', group: '她自己的事', key: 'selfWake', path: 'memory.selfWake', kind: 'bool', label: '空醒时自己找点事做' },
  { panel: 'rhythm', group: '她自己的事', key: 'echo', path: 'memory.echo', kind: 'bool', label: '身份段末尾摆一句她最近说的' },
  { panel: 'rhythm', group: '她自己的事', key: 'driveEnabled', path: 'drive.enabled', kind: 'bool', label: '主动性（攒够了会自己醒）' },
  { panel: 'rhythm', group: '她自己的事', key: 'interestEnabled', path: 'interest.enabled', kind: 'bool', label: '兴趣（摆到桌上的那几行）' },
  { panel: 'rhythm', group: '她自己的事', key: 'dreamEnabled', path: 'dream.enabled', kind: 'bool', label: '会做梦' },
  { panel: 'rhythm', group: '称呼', key: 'ownerPronoun', path: 'owner.pronoun', kind: 'enum', label: '她怎么称呼你', options: [
    { label: '他', value: '他' }, { label: '她', value: '她' }, { label: 'TA', value: 'TA' },
  ] },

  // ---------------- 鱼·上网 ----------------
  { panel: 'net', group: '能不能上网', key: 'biliEnabled', path: 'bili.enabled', kind: 'bool', label: '允许她上网（B 站）' },
  { panel: 'net', group: '能不能上网', key: 'browseEnabled', path: 'browse.enabled', kind: 'bool', label: '按时间自动替她逛一圈' },
  { panel: 'net', group: '能不能上网', key: 'browseWindow', path: 'browse.window', kind: 'win', follow: true, label: '上网时间段' },

  { panel: 'net', group: '逛多少', key: 'browsePerDay', path: 'browse.perDay', kind: 'num', label: '每天最多刷几次（0 = 不刷）', unit: '次', min: 0, max: 10, step: 1 },
  { panel: 'net', group: '逛多少', key: 'browseTopN', path: 'browse.topN', kind: 'num', label: '每次翻几条', unit: '条', min: 1, max: 20, step: 1 },
  { panel: 'net', group: '逛多少', key: 'browsePendingDays', path: 'browse.pendingDays', kind: 'num', label: '自动整理往回看几天', unit: '天', min: 1, max: 60, step: 1 },
  { panel: 'net', group: '逛多少', key: 'browseRankingTids', path: 'browse.rankingTids', kind: 'num', label: '每次轮换几个分区排行', unit: '个', min: 0, max: 20, step: 1 },
  { panel: 'net', group: '逛多少', key: 'browseDeepRead', path: 'browse.deepRead', kind: 'num', label: '每条读几条热评', unit: '条', min: 0, max: 20, step: 1 },
  { panel: 'net', group: '逛多少', key: 'browseDanmaku', path: 'browse.danmaku', kind: 'num', label: '每条抽几条弹幕（0 = 不抽）', unit: '条', min: 0, max: 30, step: 1 },
  { panel: 'net', group: '逛多少', key: 'browseKeywords', path: 'browse.keywords', kind: 'list', label: '额外搜索词（逗号隔开，空 = 只看首页/排行）' },
  { panel: 'net', group: '逛多少', key: 'browseVoices', path: 'browse.voices', kind: 'bool', label: '记下评论区的一句话' },

  { panel: 'net', group: '看画面', key: 'videoEnabled', path: 'video.enabled', kind: 'bool', label: '允许看视频画面' },
  { panel: 'net', group: '看画面', key: 'videoPerDay', path: 'video.perDay', kind: 'num', label: '每天看几条画面（0 = 不看）', unit: '条', min: 0, max: 6, step: 1 },
  { panel: 'net', group: '看画面', key: 'videoFrames', path: 'video.frames', kind: 'num', label: '每条取几帧', unit: '帧', min: 4, max: 30, step: 1 },

  { panel: 'net', group: '不想看的', key: 'avoidKeywords', path: 'avoid.keywords', kind: 'list', label: '屏蔽关键词（逗号隔开）' },
  { panel: 'net', group: '不想看的', key: 'avoidUpMids', path: 'avoid.upMids', kind: 'list', label: 'up 主黑名单（mid，逗号隔开）' },
  { panel: 'net', group: '不想看的', key: 'avoidMinDuration', path: 'avoid.minDuration', kind: 'num', label: '太短的不看', unit: '秒', min: 0, max: 3600, step: 10 },

  { panel: 'net', group: '字幕', key: 'biliSub', path: 'bili.sub', kind: 'bool', label: '读字幕' },
  { panel: 'net', group: '字幕', key: 'biliRead', path: 'bili.read', kind: 'enum', label: '一次读多少', options: [
    { label: '只读当前页', value: 'page' }, { label: '读整段', value: 'whole' },
  ] },

  { panel: 'net', group: '请求节奏', key: 'biliMinIntervalMs', path: 'bili.minIntervalMs', kind: 'num', label: '两次请求最少隔多久', unit: '毫秒', min: 200, max: 120000, step: 100 },
  { panel: 'net', group: '请求节奏', key: 'biliJitterMs', path: 'bili.jitterMs', kind: 'num', label: '在此基础上再随机多等', unit: '毫秒', min: 0, max: 60000, step: 100 },

  // ---------------- 鱼·评论区 ----------------
  { panel: 'comment', group: '在 B 站说话', key: 'commentEnabled', path: 'comment.enabled', kind: 'bool', label: '允许在评论区说话' },
  { panel: 'comment', group: '在 B 站说话', key: 'commentPerDay', path: 'comment.perDay', kind: 'num', label: '每天评论几条（0 = 不发）', unit: '条', min: 0, max: 10, step: 1 },
  { panel: 'comment', group: '在 B 站说话', key: 'commentReplyPerDay', path: 'comment.replyPerDay', kind: 'num', label: '每天回复几条楼中楼', unit: '条', min: 0, max: 10, step: 1 },
  { panel: 'comment', group: '在 B 站说话', key: 'commentReplyToReplies', path: 'comment.replyToReplies', kind: 'bool', label: '有人回她就回一句' },
  { panel: 'comment', group: '在 B 站说话', key: 'commentScanEveryMin', path: 'comment.scanEveryMin', kind: 'num', label: '多久看一次有没有人回她', unit: '分钟', min: 5, max: 720, step: 5 },
  { panel: 'comment', group: '在 B 站说话', key: 'commentWindow', path: 'comment.window', kind: 'win', label: '只在哪个时段说话' },
  { panel: 'comment', group: '在 B 站说话', key: 'commentAtOwner', path: 'comment.atOwner', kind: 'bool', label: '评论开头 @ 你' },

  { panel: 'comment', group: '别人 @ 她', key: 'atEnabled', path: 'at.enabled', kind: 'bool', label: '允许她看别人 @ 她' },
  { panel: 'comment', group: '别人 @ 她', key: 'atScanEveryMin', path: 'at.scanEveryMin', kind: 'num', label: '多久看一次 @', unit: '分钟', min: 1, max: 60, step: 1 },
  { panel: 'comment', group: '别人 @ 她', key: 'atPerDayMax', path: 'at.perDayMax', kind: 'num', label: '每天最多递几条 @', unit: '条', min: 0, max: 100, step: 1 },
  { panel: 'comment', group: '别人 @ 她', key: 'atOthers', path: 'at.others', kind: 'bool', label: '非主人的 @ 也递给她（只递不替她回）' },
  { panel: 'comment', group: '别人 @ 她', key: 'atOwnerWake', path: 'at.ownerWake', kind: 'bool', label: '主人 @ 时当场叫醒一次' },

  { panel: 'comment', group: '认识其他人', key: 'peopleOthersEnabled', path: 'people.others.enabled', kind: 'bool', label: '认识群里其他人' },
  { panel: 'comment', group: '认识其他人', key: 'peopleOthersPerDayMax', path: 'people.others.perDayMax', kind: 'num', label: '每天最多记几条别人的印象', unit: '条', min: 1, max: 50, step: 1 },
  { panel: 'comment', group: '认识其他人', key: 'peopleOthersCharMax', path: 'people.others.charMax', kind: 'num', label: '每条印象最多多少字', unit: '字', min: 50, max: 2000, step: 10 },
  { panel: 'comment', group: '认识其他人', key: 'peopleOthersPerPersonPerDay', path: 'people.others.perPersonPerDay', kind: 'num', label: '同一个人当天最多几条', unit: '条', min: 1, max: 10, step: 1 },
  { panel: 'comment', group: '认识其他人', key: 'peopleOthersRemember', path: 'people.others.rememberOthers', kind: 'bool', label: '记住别人说过的话' },

  // ---------------- 鱼·主动 ----------------
  { panel: 'talk', group: '主动开口', key: 'proactiveEnabled', path: 'proactive.enabled', kind: 'bool', label: '允许她主动找你说话' },
  { panel: 'talk', group: '主动开口', key: 'proactiveMaxPerDay', path: 'proactive.maxPerDay', kind: 'num', label: '一天最多搭话几次', unit: '次', min: 0, max: 12, step: 1 },
  { panel: 'talk', group: '主动开口', key: 'proactiveQuietMinutes', path: 'proactive.quietMinutes', kind: 'num', label: '安静多久才搭话（分钟）', unit: '分钟', min: 10, max: 1440, step: 10 },
  { panel: 'talk', group: '主动开口', key: 'proactiveFoldSilent', path: 'proactive.foldSilent', kind: 'bool', label: '没开口的那轮折成一行' },
  { panel: 'talk', group: '主动开口', key: 'proactiveIdleCountsSeen', path: 'proactive.idleCountsSeen', kind: 'bool', label: '「你来了」也算打断安静' },
  { panel: 'talk', group: '主动开口', key: 'proactiveSendTools', path: 'proactive.sendTools', kind: 'list', label: '发话工具（没有就留空）' },
  { panel: 'talk', group: '主动做事', key: 'proactiveAllowDoing', path: 'proactive.allowDoing', kind: 'bool', label: '主动回合里允许她做一件手边的事' },
  { panel: 'talk', group: '主动做事', key: 'proactiveInterestGate', path: 'proactive.interestGate', kind: 'bool', label: '兴趣门（同一件事反复出现才为它起一轮）' },
  { panel: 'talk', group: '主动做事', key: 'proactiveConsumePerDay', path: 'proactive.consumePerDay', kind: 'num', label: '消耗类每天最多几次', unit: '次', min: 0, max: 20, step: 1 },
  { panel: 'talk', group: '主动做事', key: 'proactiveConsumePerWeek', path: 'proactive.consumePerWeek', kind: 'num', label: '消耗类每周最多几次（0 = 不限）', unit: '次', min: 0, max: 100, step: 1 },
  { panel: 'talk', group: '主动做事', key: 'proactiveItemCooldownDays', path: 'proactive.itemCooldownDays', kind: 'num', label: '同一件事多久内不重复', unit: '天', min: 0, max: 30, step: 1 },

  { panel: 'talk', group: '提醒', key: 'notifyEnabled', path: 'notify.enabled', kind: 'bool', label: '她说话时在系统里提醒我' },

  { panel: 'talk', group: '匹配与提示', key: 'matchCooldownDays', path: 'match.cooldownDays', kind: 'num', label: '旧话匹配冷却', unit: '天', min: 0, max: 14, step: 1 },
  { panel: 'talk', group: '匹配与提示', key: 'matchDayMax', path: 'match.dayMax', kind: 'num', label: '旧话匹配每天最多几次', unit: '次', min: 1, max: 5, step: 1 },
  { panel: 'talk', group: '匹配与提示', key: 'promptQuietForeignMemory', path: 'prompt.quietForeignMemory', kind: 'bool', label: '读外来的字时少提旧记忆' },
  { panel: 'talk', group: '匹配与提示', key: 'promptOrderVolatileSections', path: 'prompt.orderVolatileSections', kind: 'bool', label: '提示词按新鲜度排序' },

  // ---------------- 鱼·记忆 ----------------
  { panel: 'memory', group: '会话', key: 'chatRotateAfter', path: 'chat.rotateAfter', kind: 'num', label: '聊满几轮换新会话（0 = 不换）', unit: '轮', min: 0, max: 500, step: 1 },
  { panel: 'memory', group: '会话', key: 'chatCarry', path: 'chat.carry', kind: 'num', label: '换会话时带几轮原话', unit: '轮', min: 0, max: 20, step: 1 },
  { panel: 'memory', group: '会话', key: 'chatAnchor', path: 'chat.anchor', kind: 'bool', label: '对话里带锚点' },
  { panel: 'memory', group: '会话', key: 'chatTimezone', path: 'chat.timezone', kind: 'text', label: '时区（IANA，如 Asia/Shanghai；留空用本机）', placeholder: 'Asia/Shanghai' },
  { panel: 'memory', group: '会话', key: 'chatClock', path: 'chat.clock', kind: 'enum', label: '时间显示', options: [
    { label: '自动', value: 'auto' }, { label: '开', value: 'on' }, { label: '关', value: 'off' },
  ] },
  { panel: 'memory', group: '会话', key: 'chatReplyWaitMs', path: 'chat.replyWaitMs', kind: 'num', label: '等回复多久', unit: '毫秒', min: 1000, max: 180000, step: 1000 },
  { panel: 'memory', group: '群房', key: 'roomsGroupRotateDays', path: 'rooms.groupRotateDays', kind: 'num', label: '群房用几天换新（0 = 不换）', unit: '天', min: 0, max: 365, step: 1 },

  { panel: 'memory', group: '记忆', key: 'memoryDocBudget', path: 'memory.docBudget', kind: 'num', label: '身份文档字数预算', unit: '字', min: 1800, max: 8000, step: 100 },
  { panel: 'memory', group: '记忆', key: 'memoryBeliefsShown', path: 'memory.beliefsShown', kind: 'num', label: '一轮里逐条摆几条判断', unit: '条', min: 1, max: 8, step: 1 },
  { panel: 'memory', group: '记忆', key: 'memoryHearEvery', path: 'memory.hearEvery', kind: 'num', label: '每几轮记一句你的原话（0 = 不记）', unit: '轮', min: 0, max: 50, step: 1 },
  { panel: 'memory', group: '记忆', key: 'memoryPrefetch', path: 'memory.prefetch', kind: 'bool', label: '允许提前取记忆' },
  { panel: 'memory', group: '记忆', key: 'memoryPaused', path: 'memory.paused', kind: 'bool', label: '暂停日常记忆（不删除）' },

  { panel: 'memory', group: '规矩', key: 'rulesOffers', path: 'rules.offers', kind: 'bool', label: '允许她申请改一条规矩' },
  { panel: 'memory', group: '规矩', key: 'rulesHoldDays', path: 'rules.holdDays', kind: 'num', label: '一张申请几天不处理算搁置', unit: '天', min: 1, max: 30, step: 1 },
  { panel: 'memory', group: '规矩', key: 'rulesCooldownDays', path: 'rules.cooldownDays', kind: 'num', label: '被驳回后隔几天才能再提', unit: '天', min: 1, max: 30, step: 1 },

  // ---------------- 鱼·更多 ----------------
  { panel: 'advanced', group: '自动备份', key: 'backupEnabled', path: 'backup.enabled', kind: 'bool', label: '定时备份' },
  { panel: 'advanced', group: '自动备份', key: 'backupEveryDays', path: 'backup.everyDays', kind: 'num', label: '每几天备份一次', unit: '天', min: 1, max: 30, step: 1 },
  { panel: 'advanced', group: '自动备份', key: 'backupKeep', path: 'backup.keep', kind: 'num', label: '本地留几份', unit: '份', min: 1, max: 60, step: 1 },
  { panel: 'advanced', group: '自动备份', key: 'backupCoreOnly', path: 'backup.coreOnly', kind: 'bool', label: '只存核心数据' },
  { panel: 'advanced', group: '自动备份', key: 'backupSkipAttachments', path: 'backup.skipAttachments', kind: 'bool', label: '自动备份不带附件和媒体' },

  { panel: 'advanced', group: '云端备份', key: 'cloudEnabled', path: 'cloud.enabled', kind: 'bool', label: '云端备份' },
  { panel: 'advanced', group: '云端备份', key: 'cloudEveryDays', path: 'cloud.everyDays', kind: 'num', label: '每几天推一次云端', unit: '天', min: 1, max: 30, step: 1 },
  { panel: 'advanced', group: '云端备份', key: 'cloudKeep', path: 'cloud.keep', kind: 'num', label: '云端留几份', unit: '份', min: 1, max: 60, step: 1 },
  { panel: 'advanced', group: '云端备份', key: 'cloudEncrypt', path: 'cloud.encrypt', kind: 'bool', label: '云端包加密' },
  { panel: 'advanced', group: '云端备份', key: 'cloudLatestUp', path: 'cloud.latestUp', kind: 'bool', label: '把最新一份也推上云' },

  { panel: 'advanced', group: '可选能力', key: 'soulEnabled', path: 'soul.enabled', kind: 'bool', label: '灵魂入口（her_soul）' },
  { panel: 'advanced', group: '可选能力', key: 'moodEnabled', path: 'mood.enabled', kind: 'bool', label: '心情入口（her_mood）' },
  { panel: 'advanced', group: '可选能力', key: 'sceneEnabled', path: 'scene.enabled', kind: 'bool', label: '画面入口（her_scene）' },
  { panel: 'advanced', group: '可选能力', key: 'archiveEnabled', path: 'archive.enabled', kind: 'bool', label: '原文档案（旧房全文只读旁路）' },

  { panel: 'advanced', group: '更新与观测', key: 'updatesChannel', path: 'updates.channel', kind: 'enum', label: '更新通道', options: [
    { label: '正式版', value: 'release' }, { label: '测试版', value: 'beta' },
  ] },
  { panel: 'advanced', group: '更新与观测', key: 'observeEnabled', path: 'observe.enabled', kind: 'bool', label: '观测路由' },
  { panel: 'advanced', group: '更新与观测', key: 'webuiEnabled', path: 'webui.enabled', kind: 'bool', label: '网页版观测站（实验，需重启）' },

  { panel: 'advanced', group: '隐私', key: 'privacySharedSession', path: 'privacy.sharedSession', kind: 'tri', label: '共用会话的隐私保护', options: [
    { label: '自动', value: 'auto' }, { label: '开', value: 'on' }, { label: '关', value: 'off' },
  ] },
  { panel: 'advanced', group: '隐私', key: 'privacyHideOnlyInGroup', path: 'privacy.hideOnlyInGroup', kind: 'bool', label: '只在群聊里隐藏' },

  { panel: 'advanced', group: '桥接与工具', key: 'bridgePort', path: 'bridge.port', kind: 'num', label: '本机桥投递口端口（0 = 关）', unit: '端口', min: 0, max: 65535, step: 1 },
  { panel: 'advanced', group: '桥接与工具', key: 'bridgeClaim', path: 'bridge.claim', kind: 'bool', label: '允许桥认领会话' },
  { panel: 'advanced', group: '桥接与工具', key: 'toolsRestrict', path: 'tools.restrict', kind: 'bool', label: '收窄工具面（只放允许的工具）' },
  { panel: 'advanced', group: '桥接与工具', key: 'toolsShowForeign', path: 'tools.showForeign', kind: 'bool', label: '在其他会话里也显示她的工具' },
];

export const PAGES = [
  {
    id: 'rhythm', title: '鱼·作息', label: '作息', icon: 'clock', go: 'goRhythm',
    note: '她什么时候醒、一天经历几件事、写不写日记、做梦与称呼。',
    sub: '几点醒、写不写日记、做梦',
  },
  {
    id: 'net', title: '鱼·上网', label: '上网', icon: 'globe', go: 'goNet',
    note: '上不上 B 站、翻几条、看不看画面、什么不想看、字幕与请求节奏。',
    sub: 'B 站、看画面、屏蔽',
  },
  {
    id: 'comment', title: '鱼·评论区', label: '评论', icon: 'chat', go: 'goComment',
    note: '在 B 站说话、别人 @ 她、认识群里其他人。',
    sub: '评论、@、其他人',
  },
  {
    id: 'talk', title: '鱼·主动', label: '主动', icon: 'sparkle', go: 'goTalk',
    note: '主动开口、主动做事、提醒、旧话匹配与提示词。',
    sub: '主动开口、做事、提醒',
  },
  {
    id: 'memory', title: '鱼·记忆', label: '记忆', icon: 'book', go: 'goMemory',
    note: '会话、群房、记忆、规矩与时间显示。',
    sub: '会话、记忆、规矩',
  },
  {
    id: 'advanced', title: '鱼·更多', label: '更多', icon: 'settings', go: 'goAdvanced',
    note: '自动备份、云端、可选能力、观测、隐私、桥接与工具面。凭据和云端目标仍在网页版配置。',
    sub: '备份、云端、隐私、桥接',
  },
];

export function getDotted(obj, path) {
  return path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);
}

export function setDotted(obj, path, val) {
  const parts = path.split('.');
  const last = parts.pop();
  let cur = obj;
  for (const p of parts) {
    if (typeof cur[p] !== 'object' || cur[p] === null || Array.isArray(cur[p])) cur[p] = {};
    cur = cur[p];
  }
  cur[last] = val;
}

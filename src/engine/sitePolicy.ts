import rawCatalog from './AppCatalog.tsv?raw';

export type AppPolicy = 'work' | 'browser' | 'chat' | 'game' | 'leisure' | 'media' | 'neutral' | 'system';

export interface AppRule {
  aliases: string[];
  name: string;
  purpose: string;
  policy: AppPolicy;
  reason: string;
  custom?: boolean;
}

export const DEFAULT_BLOCKED_SITES =
  'bilibili.com, b23.tv, bilibili.tv, douyin.com, kuaishou.com, tiktok.com, xiaohongshu.com, ixigua.com, ' +
  'douyu.com, huya.com, twitch.tv, v.qq.com, iqiyi.com, youku.com, mgtv.com, netflix.com, disneyplus.com, ' +
  '4399.com, 7k7k.com, poki.com, crazygames.com, weibo.com';

export const DEFAULT_ALLOWED_SITES =
  'www.baidu.com, baike.baidu.com, www.google.com, www.bing.com, cn.bing.com, scholar.google.com, ' +
  'wikipedia.org, cnki.net, arxiv.org, icourse163.org, xuetangx.com, chaoxing.com, coursera.org, edx.org, khanacademy.org, ' +
  'unity.com, unity.cn, unity3d.com, learn.microsoft.com, code.visualstudio.com, marketplace.visualstudio.com, ' +
  'dotnet.microsoft.com, nuget.org, github.com, gitlab.com, gitee.com, stackoverflow.com, stackexchange.com, ' +
  'developer.mozilla.org, w3.org, docs.python.org, pypi.org, npmjs.com, docs.docker.com, developer.android.com, ' +
  'developer.apple.com, docs.nvidia.com, leetcode.cn, leetcode.com, blog.csdn.net, runoob.com, ' +
  'developers.openai.com, platform.openai.com, chatgpt.com, chat.deepseek.com, ' +
  'kdocs.cn, docs.qq.com, docs.google.com, drive.google.com, figma.com, notion.so, localhost, 127.0.0.1';

export const MAC_NATIVE_APPS: AppRule[] = [
  { aliases: ['xcode', 'com.apple.dt.xcode'], name: 'Xcode', purpose: 'macOS / iOS 开发与编译', policy: 'work', reason: 'Apple 原生集成开发环境' },
  { aliases: ['visual studio code', 'code', 'electron', 'com.microsoft.vscode'], name: 'Visual Studio Code', purpose: '编写代码、调试与文档', policy: 'work', reason: '代码编辑器' },
  { aliases: ['cursor', 'com.todesktop.230313mzl4w4u92'], name: 'Cursor', purpose: 'AI 辅助代码开发', policy: 'work', reason: '代码编辑器' },
  { aliases: ['terminal', 'iterm2', 'warp', 'alacritty', 'kitty', 'ghostty', 'com.apple.terminal'], name: 'macOS 终端', purpose: '命令行与开发环境', policy: 'work', reason: '开发命令行宿主' },
  { aliases: ['pages', 'keynote', 'numbers', 'com.apple.iwork.pages', 'com.apple.iwork.keynote', 'com.apple.iwork.numbers'], name: 'Apple iWork 套件', purpose: '文稿、演示与表格', policy: 'work', reason: 'macOS 办公文档套件' },
  { aliases: ['preview', '预览', 'com.apple.preview'], name: '预览 (Preview)', purpose: 'PDF 文献阅读与批注', policy: 'work', reason: '阅读文档与论文' },
  { aliases: ['notes', '备忘录', 'obsidian', 'notion', 'typora', 'logseq', 'goodnotes', 'marginnote 3', 'marginnote 4', 'zotero'], name: '笔记与文献工具', purpose: '笔记整理与学术阅读', policy: 'work', reason: '学习与知识管理工具' },
  { aliases: ['figma', 'sketch', 'blender', 'unity', 'pycharm', 'intellij idea', 'webstorm', 'goland', 'clion', 'android studio', 'datagrip'], name: '设计与专业开发工具', purpose: '建模、设计与软件开发', policy: 'work', reason: '创作与工程工具' },
  { aliases: ['microsoft word', 'microsoft excel', 'microsoft powerpoint', 'wpsoffice', 'wps office'], name: 'Office / WPS 办公', purpose: '文档、表格与演示', policy: 'work', reason: '办公文档处理' },
  { aliases: ['safari', 'safari technology preview', 'com.apple.safari'], name: 'Safari 浏览器', purpose: 'macOS 原生浏览器', policy: 'browser', reason: '按网站域名与页面规则判断' },
  { aliases: ['google chrome', 'chrome', 'com.google.chrome'], name: 'Google Chrome', purpose: '浏览器', policy: 'browser', reason: '按网站域名与页面规则判断' },
  { aliases: ['arc', 'company.thebrowser.browser'], name: 'Arc 浏览器', purpose: '浏览器', policy: 'browser', reason: '按网站域名与页面规则判断' },
  { aliases: ['microsoft edge', 'brave browser', 'firefox', 'vivaldi', 'opera'], name: '浏览器', purpose: '网页浏览', policy: 'browser', reason: '按网站域名与页面规则判断' },
  { aliases: ['wechat', '微信', 'com.tencent.xinwechat'], name: '微信 (macOS)', purpose: '即时聊天与文件传输', policy: 'chat', reason: '聊天存在分心风险，工作沟通可临时放行' },
  { aliases: ['feishu', 'lark', '飞书', 'com.electron.lark'], name: '飞书 / Lark', purpose: '消息、文档与会议', policy: 'chat', reason: '文档与会议不计入聊天，消息窗口按规则确认' },
  { aliases: ['qq', 'com.tencent.qq'], name: 'QQ (macOS)', purpose: '消息与社群', policy: 'chat', reason: '按停留时长提醒' },
  { aliases: ['dingtalk', '钉钉', 'slack', 'discord', 'telegram'], name: '即时通讯客户端', purpose: '团队沟通或社群聊天', policy: 'chat', reason: '按聊天规则确认' },
  { aliases: ['finder', '访达', 'system settings', '系统设置', 'activity monitor', '活动监视器', 'spotlight'], name: 'macOS 系统工具', purpose: '文件与系统管理', policy: 'system', reason: '系统工具，不判为分心' },
  { aliases: ['sandronefocus', '桑多涅工坊自习室', 'com.sandrone.focus.mac'], name: '桑多涅 · 工坊自习室', purpose: '专注计时与机械城', policy: 'system', reason: '自习室本体窗口' },
  { aliases: ['genshin impact', 'yuanshen', 'starrail', 'zenlesszonezero', 'playcover', 'league of legends', 'dota 2', 'minecraft'], name: '游戏客户端', purpose: '游戏娱乐', policy: 'game', reason: '独立游戏客户端' },
  { aliases: ['steam', 'hyp', '米哈游启动器', 'bilibili', '哔哩哔哩', 'douyin', '抖音', 'xiaohongshu', '小红书'], name: '娱乐与视频客户端', purpose: '游戏平台或视频推荐', policy: 'leisure', reason: '默认娱乐；查课程可报备' },
  { aliases: ['iina', 'vlc', 'quicktime player', 'music', '音乐', 'neteasemusic', 'qqmusic'], name: '媒体播放器', purpose: '本地视频或音频播放', policy: 'media', reason: '可能是课程录像或放松影音' },
];

const BRAND_MAP: Record<string, string> = {
  '哔哩哔哩': 'bilibili.com',
  'bilibili': 'bilibili.com',
  'b站': 'bilibili.com',
  'b 站': 'bilibili.com',
  '哔哩哔哩直播': 'live.bilibili.com',
  '抖音': 'douyin.com',
  '快手': 'kuaishou.com',
  'tiktok': 'tiktok.com',
  '小红书': 'xiaohongshu.com',
  '西瓜视频': 'ixigua.com',
  '斗鱼': 'douyu.com',
  '虎牙直播': 'huya.com',
  'twitch': 'twitch.tv',
  '腾讯视频': 'v.qq.com',
  '爱奇艺': 'iqiyi.com',
  '优酷': 'youku.com',
  '芒果tv': 'mgtv.com',
  'netflix': 'netflix.com',
  'youtube': 'youtube.com',
  '知乎': 'zhihu.com',
  '微博': 'weibo.com',
  'github': 'github.com',
  'gitlab': 'gitlab.com',
  'gitee': 'gitee.com',
  'stack overflow': 'stackoverflow.com',
  'mdn': 'developer.mozilla.org',
  'leetcode': 'leetcode.com',
  '力扣': 'leetcode.cn',
  'chatgpt': 'chatgpt.com',
  'deepseek': 'chat.deepseek.com',
  'figma': 'figma.com',
  'notion': 'notion.so',
  'wikipedia': 'wikipedia.org',
  'google scholar': 'scholar.google.com',
  '中国知网': 'cnki.net',
  '中国大学mooc': 'icourse163.org',
};

let cachedCatalog: AppRule[] | null = null;

export function getAppCatalog(): AppRule[] {
  if (cachedCatalog) return cachedCatalog;
  const rows: AppRule[] = [...MAC_NATIVE_APPS];
  const seen = new Set(rows.flatMap((r) => r.aliases.map((a) => a.toLowerCase())));
  const lines = rawCatalog.split(/\r?\n/).slice(1);
  for (const line of lines) {
    if (!line.trim()) continue;
    const cols = line.split('\t');
    if (cols.length < 5) continue;
    const aliases = cols[0]
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    if (aliases.length === 0 || aliases.every((a) => seen.has(a))) continue;
    aliases.forEach((a) => seen.add(a));
    const policy = (cols[3].trim() as AppPolicy) || 'neutral';
    rows.push({
      aliases,
      name: cols[1].trim(),
      purpose: cols[2].trim(),
      policy,
      reason: cols[4].trim(),
    });
  }
  cachedCatalog = rows;
  return rows;
}

export function parsePersonalOverrides(raw: string): Map<string, AppRule> {
  const map = new Map<string, AppRule>();
  const policyLabelMap: Record<string, AppPolicy> = {
    '工作': 'work',
    'work': 'work',
    '分心': 'leisure',
    '娱乐': 'leisure',
    'leisure': 'leisure',
    '游戏': 'game',
    'game': 'game',
    '中性': 'neutral',
    'neutral': 'neutral',
    '视频': 'media',
    'media': 'media',
    '聊天': 'chat',
    'chat': 'chat',
  };
  for (const line of raw.split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith('#')) continue;
    const parts = t.split('|').map((p) => p.trim());
    if (parts.length < 3) continue;
    const key = normalizeProcess(parts[0]);
    const policy = policyLabelMap[parts[2].toLowerCase()];
    if (!key || !policy) continue;
    map.set(key, {
      aliases: [key],
      name: parts[1] || parts[0],
      purpose: '个人修正规则',
      policy,
      reason: `个人修正为「${parts[2]}」`,
      custom: true,
    });
  }
  return map;
}

export function normalizeProcess(raw: string): string {
  const v = (raw || '').trim().toLowerCase();
  if (v.endsWith('.exe')) return v.slice(0, -4);
  if (v.endsWith('.app')) return v.slice(0, -4);
  return v;
}

export function normalizeHost(raw: string): string {
  if (!raw) return '';
  let text = raw.trim().toLowerCase();
  if (!text || /[\s\\]/.test(text)) return '';
  if (!text.startsWith('http://') && !text.startsWith('https://')) {
    text = 'https://' + text;
  }
  try {
    const u = new URL(text);
    const host = u.hostname.replace(/\.$/, '').toLowerCase();
    return host;
  } catch {
    return '';
  }
}

export function parseDomainList(raw: string): Set<string> {
  const set = new Set<string>();
  for (const item of (raw || '').split(/[,，、;；\r\n]+/)) {
    const h = normalizeHost(item);
    if (h) set.add(h);
  }
  return set;
}

export function isDomainMatch(host: string, ruleDomain: string): boolean {
  const h = normalizeHost(host);
  const r = normalizeHost(ruleDomain);
  if (!h || !r) return false;
  return h === r || h.endsWith('.' + r);
}

export function matchSitePolicy(host: string, allowedRaw: string, blockedRaw: string): 'allow' | 'block' | 'unknown' {
  let name = normalizeHost(host);
  if (!name) return 'unknown';
  const deny = parseDomainList(blockedRaw);
  const permit = parseDomainList(allowedRaw);
  while (true) {
    if (deny.has(name)) return 'block';
    if (permit.has(name)) return 'allow';
    const dot = name.indexOf('.');
    if (dot < 0) return 'unknown';
    name = name.slice(dot + 1);
  }
}

export function inferHostFromTitle(title: string): string {
  if (!title) return '';
  let page = title
    .replace(/\u200b/g, '')
    .trim()
    .replace(/\s+[-–—|]\s+(?:Google Chrome|Microsoft Edge|Safari|Mozilla Firefox|Arc|Brave|Vivaldi|Opera).*$/i, '')
    .trim();
  const lower = page.toLowerCase();
  if (BRAND_MAP[lower]) return BRAND_MAP[lower];
  const sepIdx = Math.max(
    page.lastIndexOf('-'),
    page.lastIndexOf('–'),
    page.lastIndexOf('—'),
    page.lastIndexOf('|'),
    page.lastIndexOf('｜'),
    page.lastIndexOf('_'),
    page.lastIndexOf('·')
  );
  if (sepIdx >= 0) {
    const tail = page.slice(sepIdx + 1).trim().toLowerCase();
    if (BRAND_MAP[tail]) return BRAND_MAP[tail];
  }
  if (/哔哩哔哩|bilibili/i.test(page) && !/搜索|search/i.test(page)) return 'bilibili.com';
  if (page.includes('抖音')) return 'douyin.com';
  if (page.includes('小红书')) return 'xiaohongshu.com';
  if (page.startsWith('GitHub - ') && page.includes('/')) return 'github.com';
  return '';
}

export function resolveAppRule(processName: string, bundleId: string, personal: Map<string, AppRule>): AppRule {
  const proc = normalizeProcess(processName);
  const bid = (bundleId || '').trim().toLowerCase();
  if (personal.has(proc)) return personal.get(proc)!;
  if (bid && personal.has(bid)) return personal.get(bid)!;
  const catalog = getAppCatalog();
  for (const rule of catalog) {
    if (rule.aliases.includes(proc) || (bid && rule.aliases.includes(bid))) {
      return rule;
    }
  }
  return {
    aliases: [proc],
    name: processName || '未知应用',
    purpose: '未收录的桌面应用',
    policy: 'neutral',
    reason: '默认按中性处理，可在「应用与网站」中个人修正',
  };
}

export function isWorkChatWindow(title: string): boolean {
  return /文档|日历|会议|云文档|多维表格|妙记|飞书文档|腾讯会议|工作台/i.test(title);
}

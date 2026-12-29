import {
  inferHostFromTitle,
  isDomainMatch,
  isWorkChatWindow,
  matchSitePolicy,
  normalizeHost,
  normalizeProcess,
  parsePersonalOverrides,
  resolveAppRule,
  type AppRule,
} from './sitePolicy';

export interface FocusRulesConfig {
  readBrowserDomain: boolean;
  allowedSites: string;
  blockedSites: string;
  personalApps: string;
  watchChats: boolean;
  chatSeconds: number;
  gameSeconds: number;
  feedSeconds: number;
  videoSeconds: number;
  idleSeconds: number;
  repeatSeconds: number;
  cooldownSeconds: number;
}

export interface StudyPass {
  id: string;
  domain: string;
  purpose: string;
  expiresAtElapsed: number; // Infinity for whole round
  durationLabel: string;
}

export interface SampleInput {
  process: string;
  bundleId: string;
  title: string;
  domain: string;
  idleSeconds: number;
}

export type ActivityKind = 'study' | 'game' | 'feed' | 'chat' | 'chatcheck' | 'video' | 'idle' | 'other' | 'unknown';

export interface FocusDecision {
  kind: ActivityKind;
  reason: string;
  site: string;
  siteSource: string;
  app: AppRule;
  dwell: number;
  threshold: number;
  trigger: boolean;
  audible: boolean;
  strike: number;
  episodeCount: number;
  nextSeconds: number;
  encouragement: boolean;
  followThrough: boolean;
}

export interface GearReport {
  base: number;
  qualityBonus: number;
  difficultyBonus: number;
  cargo: number;
  completionBonus: number;
  total: number;
  score: number;
  coverage: number;
  seconds: number;
  studySeconds: number;
  offSeconds: number;
  idleSeconds: number;
  streak: number;
  alerts: number;
  away: number;
  tip: string;
}

const DEFAULT_FEED_KEYWORDS = [
  '抖音推荐', '推荐 - 抖音', '抖音 - 记录美好生活', '快手推荐', '小红书 - 你的生活兴趣社区',
  'youtube shorts', 'shorts - youtube', 'tiktok', '朋友圈', '视频号', '看一看',
];

const DEFAULT_STUDY_KEYWORDS = [
  '网课', '课程', '公开课', '课件', '慕课', 'mooc', '教程', '习题', '讲义', '题解',
  '学习通', '中国大学mooc', '.pdf', '.docx', '.pptx', '论文', '实验', 'documentation', 'docs',
];

const DEFAULT_VIDEO_KEYWORDS = [
  '哔哩哔哩', 'bilibili', 'b站', 'youtube', '直播', '抖音', '快手', '小红书',
  'tiktok', '腾讯视频', '爱奇艺', '优酷', '芒果tv', 'netflix', '虎牙', '斗鱼',
];

function extractGoalTerms(goal: string): string[] {
  const out = new Set<string>();
  const matches = goal.match(/[\u3400-\u9fff]{3,}|[a-zA-Z][a-zA-Z0-9+#]{2,}/g) || [];
  for (const m of matches) {
    if (m.charCodeAt(0) < 128) {
      out.add(m.toLowerCase());
    } else {
      for (let i = 0; i + 3 <= m.length; i++) {
        out.add(m.slice(i, i + 3));
      }
    }
  }
  return Array.from(out);
}

function containsAny(text: string, terms: string[]): boolean {
  const lower = text.toLowerCase();
  return terms.some((t) => lower.includes(t.toLowerCase()));
}

export function pursuitInterval(baseRepeat: number, count: number): number {
  if (count <= 1) return baseRepeat;
  if (count === 2) return Math.max(8, Math.floor((baseRepeat * 3) / 4));
  return Math.max(8, Math.floor(baseRepeat / 2));
}

export class FocusEngine {
  private rules: FocusRulesConfig;
  private personal: Map<string, AppRule>;
  private goalTerms: string[];
  public passes: StudyPass[] = [];
  private marks = new Map<string, { mark: 'allow' | 'flag'; until: number }>();

  private segmentKey = '';
  private enteredAt = 0;
  private strikes = 0;
  private nextQuiet = 0;
  private pursuitCount = 0;
  private pursuitDue = 0;
  private workingSince: number | null = null;

  constructor(rules: FocusRulesConfig, goal: string) {
    this.rules = rules;
    this.personal = parsePersonalOverrides(rules.personalApps);
    this.goalTerms = extractGoalTerms(goal);
  }

  public addPass(domain: string, durationMinutes: number | null, purpose: string, elapsed: number): StudyPass | null {
    const normalized = normalizeHost(domain);
    if (!normalized) return null;
    const pass: StudyPass = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      domain: normalized,
      purpose: purpose.trim(),
      expiresAtElapsed: durationMinutes === null ? Number.POSITIVE_INFINITY : elapsed + durationMinutes * 60,
      durationLabel: durationMinutes === null ? '到本轮结束' : `${durationMinutes} 分钟`,
    };
    this.passes = [pass, ...this.passes.filter((p) => p.domain !== normalized)];
    this.resetFeedback();
    return pass;
  }

  public removePass(id: string): void {
    this.passes = this.passes.filter((p) => p.id !== id);
  }

  private hasActivePass(host: string, elapsed: number): boolean {
    if (!host) return false;
    return this.passes.some((p) => elapsed < p.expiresAtElapsed && isDomainMatch(host, p.domain));
  }

  private pageKey(sample: SampleInput, site: string): string {
    const proc = normalizeProcess(sample.process);
    const cleanHost = site.startsWith('www.') ? site.slice(4) : site;
    return `${proc}||${(sample.title || '').trim()}||${cleanHost}`;
  }

  public allowSample(sample: SampleInput, elapsed: number): void {
    const { site } = this.extractSite(sample);
    const key = this.pageKey(sample, site);
    const app = resolveAppRule(sample.process, sample.bundleId, this.personal);
    const until = app.policy === 'chat' ? elapsed + 300 : Number.POSITIVE_INFINITY;
    this.marks.set(key, { mark: 'allow', until });
    this.resetFeedback();
    this.interrupt();
  }

  public flagSample(sample: SampleInput, elapsed: number): void {
    const { site } = this.extractSite(sample);
    const key = this.pageKey(sample, site);
    this.marks.set(key, { mark: 'flag', until: Number.POSITIVE_INFINITY });
    this.interrupt();
  }

  public clearMarks(): void {
    this.marks.clear();
    this.interrupt();
  }

  public resetFeedback(): void {
    this.pursuitCount = 0;
    this.pursuitDue = 0;
    this.workingSince = null;
  }

  public interrupt(): void {
    this.segmentKey = '';
    this.strikes = 0;
    this.workingSince = null;
  }

  private extractSite(sample: SampleInput): { site: string; siteSource: string; app: AppRule } {
    const app = resolveAppRule(sample.process, sample.bundleId, this.personal);
    const proc = normalizeProcess(sample.process);
    if (app.policy === 'browser') {
      if (sample.domain) {
        return { site: normalizeHost(sample.domain), siteSource: '地址栏', app };
      }
      const inferred = inferHostFromTitle(sample.title);
      return { site: inferred, siteSource: inferred ? '标题推断' : '无域名', app };
    }
    if (proc === 'bilibili' || proc === '哔哩哔哩' || proc === 'bilibili-desktop') {
      return { site: 'bilibili.com', siteSource: '客户端', app };
    }
    return { site: '', siteSource: '桌面应用', app };
  }

  public observe(sample: SampleInput, elapsed: number): FocusDecision {
    const { site, siteSource, app } = this.extractSite(sample);
    const proc = normalizeProcess(sample.process);
    if (!proc) {
      this.interrupt();
      return {
        kind: 'unknown',
        reason: '暂未识别到前台应用',
        site: '',
        siteSource: '',
        app,
        dwell: 0,
        threshold: 0,
        trigger: false,
        audible: false,
        strike: 0,
        episodeCount: 0,
        nextSeconds: 0,
        encouragement: false,
        followThrough: false,
      };
    }

    const pKey = this.pageKey(sample, site);
    const markEntry = this.marks.get(pKey);
    const mark = markEntry && elapsed < markEntry.until ? markEntry.mark : null;
    if (markEntry && elapsed >= markEntry.until) this.marks.delete(pKey);

    const title = sample.title || '';
    const isChatApp = app.policy === 'chat';
    const isConversation = isChatApp && !isWorkChatWindow(title);
    const idleLimit = Math.max(60, this.rules.idleSeconds);

    let kind: ActivityKind = 'other';
    let reason = app.reason;
    let threshold = 0;

    if (isConversation && this.rules.watchChats) {
      if (mark === 'allow') {
        kind = 'study';
        reason = '本轮已暂时放行这次工作沟通（5 分钟）';
      } else if (mark === 'flag') {
        kind = 'chat';
        reason = '本轮已标为闲聊';
        threshold = Math.max(2, this.rules.chatSeconds);
      } else if (sample.idleSeconds >= idleLimit) {
        kind = 'idle';
        reason = '键鼠暂时没有输入，学习状态待确认';
        threshold = idleLimit;
      } else {
        kind = 'chatcheck';
        reason = '聊天用途待确认，工作沟通可点击放行';
        threshold = Math.max(2, this.rules.chatSeconds);
      }
    } else if (mark === 'allow') {
      kind = 'study';
      reason = '本轮已报备为学习资料';
    } else if (mark === 'flag') {
      kind = 'feed';
      reason = '本轮已标为分心内容';
      threshold = Math.max(1, this.rules.feedSeconds);
    } else if (isChatApp && !isConversation) {
      if (/朋友圈|视频号|看一看/.test(title)) {
        kind = 'feed';
        reason = '社交娱乐推荐内容';
        threshold = Math.max(1, this.rules.feedSeconds);
      } else {
        kind = 'study';
        reason = '办公工具 · 不计聊天时间';
      }
    } else {
      const siteMatch = site ? matchSitePolicy(site, this.rules.allowedSites, this.rules.blockedSites) : 'unknown';
      const isFeedTitle = containsAny(title, DEFAULT_FEED_KEYWORDS);

      if (this.hasActivePass(site, elapsed)) {
        kind = 'study';
        reason = `已报备网站 (${site}) · 本轮学习资料`;
      } else if (siteMatch === 'allow') {
        kind = 'study';
        reason = `网站白名单 (${site}) · 查阅资料`;
      } else if (siteMatch === 'block') {
        kind = 'feed';
        reason = `网站黑名单 (${site}) · ${siteSource}`;
        threshold = Math.max(1, this.rules.feedSeconds);
      } else if (app.policy === 'game') {
        kind = 'game';
        reason = `娱乐清单中的游戏在前台 (${app.name})`;
        threshold = Math.max(1, this.rules.gameSeconds);
      } else if (app.policy === 'leisure') {
        kind = 'feed';
        reason = `娱乐应用 · ${app.reason}`;
        threshold = Math.max(1, this.rules.feedSeconds);
      } else if (isFeedTitle) {
        kind = 'feed';
        reason = '标题匹配娱乐推荐流';
        threshold = Math.max(1, this.rules.feedSeconds);
      } else if (app.policy === 'work') {
        kind = 'study';
        reason = `工作 · ${app.purpose}`;
      } else if (app.policy === 'system') {
        kind = 'other';
        reason = '系统工具 · 不判为分心';
      } else if (containsAny(title, DEFAULT_STUDY_KEYWORDS)) {
        kind = 'study';
        reason = '标题匹配学习关键词';
      } else if (this.goalTerms.length > 0 && containsAny(title, this.goalTerms)) {
        kind = 'study';
        reason = '标题与本轮目标相关';
      } else if (sample.idleSeconds >= idleLimit) {
        kind = 'idle';
        reason = '键鼠暂时没有输入，学习状态待确认';
        threshold = idleLimit;
      } else if (app.policy === 'media' || containsAny(title, DEFAULT_VIDEO_KEYWORDS)) {
        kind = 'video';
        reason = '视频/媒体用途待确认';
        threshold = Math.max(1, this.rules.videoSeconds);
      } else {
        kind = 'other';
        reason = app.policy === 'browser' ? '普通网页 · 未命中分心规则' : app.reason;
      }
    }

    const scopeKey =
      kind === 'game' || kind === 'chat' || kind === 'chatcheck' || (kind === 'feed' && mark !== 'flag')
        ? `${kind}::${proc}::${site}`
        : `${kind}::${pKey}`;

    if (this.segmentKey !== scopeKey) {
      this.segmentKey = scopeKey;
      this.enteredAt = elapsed;
      this.strikes = 0;
    }

    const dwell = kind === 'idle' ? sample.idleSeconds : Math.max(0, Math.floor(elapsed - this.enteredAt));
    const strong = kind === 'game' || kind === 'feed' || kind === 'chat';

    let trigger = false;
    let praise = false;
    let follow = false;
    let nextSeconds = 0;

    if (kind === 'study' && this.pursuitCount > 0) {
      if (this.workingSince === null) this.workingSince = elapsed;
      nextSeconds = Math.ceil(Math.max(0, 3 - (elapsed - this.workingSince)));
      if (nextSeconds === 0) {
        praise = true;
        trigger = true;
        this.resetFeedback();
      }
    } else {
      this.workingSince = null;
      const due = this.pursuitCount > 0 && elapsed >= this.pursuitDue;
      const direct = strong && dwell >= threshold && (this.strikes === 0 || due);
      follow = due && !direct && kind !== 'study' && ((!strong && dwell >= 2) || elapsed - this.pursuitDue >= 2);
      if (direct || follow) {
        if (direct) this.strikes++;
        this.pursuitCount++;
        const interval = pursuitInterval(Math.max(10, this.rules.repeatSeconds), this.pursuitCount);
        this.pursuitDue = elapsed + interval;
        trigger = true;
      } else if (!strong && this.strikes === 0 && threshold > 0 && dwell >= threshold && elapsed >= this.nextQuiet) {
        trigger = true;
        this.strikes++;
        this.nextQuiet = elapsed + Math.max(15, this.rules.cooldownSeconds);
      }
      if (this.pursuitCount > 0) {
        nextSeconds = Math.ceil(Math.max(0, this.pursuitDue - elapsed));
      }
    }

    return {
      kind,
      reason,
      site,
      siteSource,
      app,
      dwell,
      threshold,
      trigger,
      audible: trigger && (strong || follow || praise),
      strike: this.strikes,
      episodeCount: this.pursuitCount,
      nextSeconds,
      encouragement: praise,
      followThrough: follow,
    };
  }
}

export function forecastGears(minutes: number, difficulty: number, subtaskCount: number): {
  total: number;
  base: number;
  quality: number;
  difficultyBonus: number;
} {
  const m = Math.max(1, Math.min(240, minutes));
  const steps = Math.min(4, Math.max(0, subtaskCount));
  const base = m;
  if (m < 5) {
    return { total: base, base, quality: 0, difficultyBonus: 0 };
  }
  // Exact formula from GearRules.cs: score=100 => gain=40 => quality = m * 30% ; diff = m * (difficulty*6 + steps)%
  const quality = Math.floor((m * 30 * 40) / 4000);
  const difficultyBonus = Math.floor((m * (difficulty * 6 + steps) * 40) / 4000);
  return {
    total: base + quality + difficultyBonus,
    base,
    quality,
    difficultyBonus,
  };
}

export class GearMeter {
  private mode: number; // 0综合 1编写 2设计 3阅读 4听课
  private difficulty: number; // 0常规 1进阶 2攻坚
  private steps: number;
  private totalSec = 0;
  private studySec = 0;
  private offSec = 0;
  private idleSec = 0;
  private knownSec = 0;
  private currentStreak = 0;
  private maxStreak = 0;
  private alerts = 0;
  private awayEvents = 0;
  private wasIdle = false;
  public missed = 0;

  constructor(mode: number, difficulty: number, steps: number) {
    this.mode = Math.max(0, Math.min(4, mode));
    this.difficulty = Math.max(0, Math.min(2, difficulty));
    this.steps = Math.max(0, Math.min(4, steps));
  }

  public recordTick(dtSec: number, kind: ActivityKind, triggeredAlert: boolean): void {
    if (dtSec <= 0) return;
    this.totalSec += dtSec;
    if (triggeredAlert && (kind === 'feed' || kind === 'game' || kind === 'chat')) {
      this.alerts++;
    }
    const passive = this.mode >= 3;
    const isOff = kind === 'feed' || kind === 'game' || kind === 'chat';
    const isIdle = !passive && kind === 'idle';
    const isWork = kind === 'study';

    if (kind !== 'unknown') this.knownSec += dtSec;
    if (isOff) {
      this.offSec += dtSec;
      this.currentStreak = 0;
      this.wasIdle = false;
    } else if (isIdle) {
      this.idleSec += dtSec;
      if (!this.wasIdle) this.awayEvents++;
      this.wasIdle = true;
      this.currentStreak = 0;
    } else if (isWork) {
      this.studySec += dtSec;
      this.currentStreak += dtSec;
      if (this.currentStreak > this.maxStreak) this.maxStreak = this.currentStreak;
      this.wasIdle = false;
    } else {
      // Neutral / other counts toward base credit without breaking or boosting work ratio
      this.currentStreak = 0;
      this.wasIdle = false;
    }
  }

  public computeReport(completedTask: boolean): GearReport {
    const total = Math.max(1, this.totalSec);
    const coverage = Math.round((this.knownSec / total) * 100);
    const workRatio = Math.min(1, this.studySec / total);
    const continuous = Math.min(1, this.maxStreak / Math.min(total, 900));
    const clean = 1 / (1 + Math.min(6, this.alerts + this.missed) * 0.65);
    const presence = 1 / (1 + this.awayEvents * 0.35);
    const rhythm = workRatio;
    const score = Math.max(
      0,
      Math.min(100, Math.round(40 * workRatio + 20 * continuous + 15 * workRatio * clean + 15 * workRatio * presence + 10 * rhythm))
    );

    const creditSec = Math.max(0, this.totalSec - this.offSec - Math.floor(this.idleSec / 2));
    const base = Math.floor(creditSec / 60);
    const gain = this.totalSec >= 300 ? Math.max(0, score - 60) : 0;
    const workMin = this.studySec / 60;
    const qualityBonus = Math.floor((workMin * 30 * gain) / 4000);
    const difficultyBonus = Math.floor((workMin * (this.difficulty * 6 + this.steps) * gain) / 4000);
    const completionBonus = completedTask ? 5 : 0;

    let tip = '「回到工位就好，继续保持。」';
    if (this.totalSec < 60) tip = '本轮不足 1 分钟，满 1 分钟即可积攒基础齿轮。';
    else if (this.offSec > 0) tip = '确认分心的时段不计收益，误判可在下方纠正。';
    else if (this.idleSec > 0) tip = '长时间无操作按半速计时；阅读或听课可选对应类型。';
    else if (this.totalSec < 300) tip = '有效计时满 5 分钟后，品质超过 60 分可获额外加成。';
    else if (score <= 60) tip = '更多时间留在工作窗口，品质分超过 60 后可获加成。';
    else if (this.alerts + this.missed === 0) tip = '「工序很稳。这批齿轮，值得刻上你的名字。」';

    return {
      base,
      qualityBonus,
      difficultyBonus,
      cargo: 0,
      completionBonus,
      total: base + qualityBonus + difficultyBonus + completionBonus,
      score,
      coverage,
      seconds: Math.round(this.totalSec),
      studySeconds: Math.round(this.studySec),
      offSeconds: Math.round(this.offSec),
      idleSeconds: Math.round(this.idleSec),
      streak: Math.round(this.maxStreak),
      alerts: this.alerts,
      away: this.awayEvents,
      tip,
    };
  }
}

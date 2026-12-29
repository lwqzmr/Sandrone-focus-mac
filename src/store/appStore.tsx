import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  FocusEngine,
  GearMeter,
  type ActivityKind,
  type FocusDecision,
  type FocusRulesConfig,
  type GearReport,
  type SampleInput,
  type StudyPass,
} from '../engine/focusEngine';
import { DEFAULT_ALLOWED_SITES, DEFAULT_BLOCKED_SITES } from '../engine/sitePolicy';
import {
  hideToTray,
  isTauriRuntime,
  listenTrayActions,
  loadPersistedJson,
  notifyDesktop,
  sampleNativeActivity,
  savePersistedJson,
  setCloseToTray,
  updateTrayTitle,
} from '../engine/tauriBridge';
import { voicePlayer, type VoiceLine } from '../engine/voicePlayer';

export type NavTab = 'home' | 'board' | 'schedule' | 'analysis' | 'city' | 'review' | 'reports' | 'settings';
export type AlertMode = 'voice' | 'text' | 'silent';
export type ClosePolicy = 'tray' | 'quit';
export type Priority = 'normal' | 'important' | 'urgent';

export interface SubtaskItem {
  id: string;
  title: string;
  done: boolean;
}

export interface TaskItem {
  id: string;
  groupId: string;
  title: string;
  note: string;
  priority: Priority;
  date: string; // YYYY-MM-DD
  estimateMinutes: number;
  actualSeconds: number;
  done: boolean;
  subtasks: SubtaskItem[];
}

export interface TaskGroup {
  id: string;
  name: string;
  color: string;
}

export interface ScheduleBlock {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  startMinute: number; // 0..1440
  endMinute: number; // 0..1440
  kind: 'plan' | 'focus';
  taskId?: string;
  groupId?: string;
  color: string;
  seconds?: number;
}

export interface SessionRecord {
  id: string;
  goal: string;
  taskId?: string;
  date: string;
  startTime: string;
  endTime: string;
  durationSeconds: number;
  report: GearReport;
  note: string;
  completedTask: boolean;
}

export interface CityNode {
  id: string;
  code: string;
  name: string;
  kind: 'island' | 'tower' | 'workshop' | 'viaduct';
  cost: number;
  built: boolean;
  x: number;
  z: number;
  elevation: number;
  residents: number;
  jobs: number;
}

export interface ManorRoomDef {
  id: number;
  name: string;
  cost: number;
  items: string[];
}

export const MANOR_ROOMS: ManorRoomDef[] = [
  { id: 0, name: '卧室', cost: 180, items: ['云缎四柱床', '胡桃木衣橱', '月镜妆台', '礼服人台', '贵妃榻', '夜读床柜'] },
  { id: 1, name: '制图工坊', cost: 120, items: ['倾斜绘图桌', '量具挂架', '卷轴柜', '关节装配臂', '铜版印机', '工坊沙盘'] },
  { id: 2, name: '实验室', cost: 150, items: ['感应环炉', '蒸馏台', '精密显微台', '蓄能塔', '蒸汽仪表箱', '晶簇样品台'] },
  { id: 3, name: '音乐休息室', cost: 200, items: ['三角钢琴', '管风琴', '窗边琴谱柜', '金弦竖琴', '丝绒沙发', '黄铜留声机'] },
  { id: 4, name: '茶会厅', cost: 240, items: ['瓷花茶席', '骨瓷餐柜', '银壶茶炉', '山茶盆景', '会客软榻', '点心推车'] },
  { id: 5, name: '藏书室', cost: 220, items: ['行星仪', '馆藏书墙', '手稿展柜', '观星望远镜', '扶手读椅', '抄书台'] },
];

export interface CityState {
  gears: number;
  totalEarnedGears: number;
  nodes: CityNode[];
  // 6 slots (0..5: 1F-W, 1F-E, 2F-W, 2F-E, 3F-W, 3F-E), -1 means empty
  manorSlots: number[];
  furnitureOwned: Record<number, number[]>; // roomId -> owned item indices
}

export interface AppSettings {
  alertMode: AlertMode;
  volume: number;
  hideOnStart: boolean;
  closePolicy: ClosePolicy;
  rememberSummary: boolean;
  hasSeenManual: boolean;
  keyMouseCounting: boolean;
  rules: FocusRulesConfig;
}

export interface PersistedData {
  groups: TaskGroup[];
  tasks: TaskItem[];
  schedule: ScheduleBlock[];
  sessions: SessionRecord[];
  city: CityState;
  settings: AppSettings;
}

export interface AlertEventItem {
  id: string;
  time: string;
  appName: string;
  detail: string;
  kind: ActivityKind;
  line: string;
  sample: SampleInput;
  resolved?: 'allowed' | 'flagged';
}

export function todayStr(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function formatHMS(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const hh = Math.floor(s / 3600);
  const mm = Math.floor((s % 3600) / 60);
  const ss = s % 60;
  if (hh > 0) return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
  return `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

export function formatHM(minuteOfDay: number): string {
  const clamped = Math.max(0, Math.min(1439, Math.round(minuteOfDay)));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function createInitialData(): PersistedData {
  const today = todayStr();
  const dMinus = (days: number) => {
    const dt = new Date();
    dt.setDate(dt.getDate() - days);
    return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
  };

  return {
    groups: [
      { id: 'g-study', name: '课业研习', color: '#3b6ea5' },
      { id: 'g-dev', name: '工程开发', color: '#2b8a78' },
      { id: 'g-daily', name: '日常事务', color: '#b97b32' },
    ],
    tasks: [
      {
        id: 't-1',
        groupId: 'g-study',
        title: '梳理综述中的实验设计',
        note: '对比三个研究的采样和实验条件，整理关键表格。',
        priority: 'important',
        date: today,
        estimateMinutes: 45,
        actualSeconds: 1260,
        done: false,
        subtasks: [
          { id: 's-1', title: '整理数据集划分方式', done: true },
          { id: 's-2', title: '核对基线指标与误差项', done: false },
          { id: 's-3', title: '输出结论对比表', done: false },
        ],
      },
      {
        id: 't-2',
        groupId: 'g-study',
        title: '读完眼动追踪论文',
        note: '重点记录注视时长与分心指标定义。',
        priority: 'normal',
        date: today,
        estimateMinutes: 40,
        actualSeconds: 2520,
        done: true,
        subtasks: [],
      },
      {
        id: 't-3',
        groupId: 'g-dev',
        title: '调试 macOS 菜单栏与前台检测',
        note: '确认 Safari、Chrome 和 Arc 域名识别正常。',
        priority: 'urgent',
        date: today,
        estimateMinutes: 60,
        actualSeconds: 2120,
        done: false,
        subtasks: [
          { id: 's-4', title: '验证辅助功能权限检测', done: true },
          { id: 's-5', title: '测试 B 站学习报备放行', done: false },
        ],
      },
      {
        id: 't-4',
        groupId: 'g-dev',
        title: '精修机械城材质与云轨灯光',
        note: '调整黄铜金属度与夜景色温。',
        priority: 'normal',
        date: today,
        estimateMinutes: 25,
        actualSeconds: 0,
        done: false,
        subtasks: [],
      },
      {
        id: 't-5',
        groupId: 'g-daily',
        title: '整理本周组会纪要',
        note: '汇总本周进度与下周排期。',
        priority: 'normal',
        date: today,
        estimateMinutes: 20,
        actualSeconds: 1020,
        done: true,
        subtasks: [],
      },
      {
        id: 't-6',
        groupId: 'g-daily',
        title: '备份素材和工程图纸',
        note: '归档 Blender 源文件与语音包。',
        priority: 'normal',
        date: today,
        estimateMinutes: 15,
        actualSeconds: 0,
        done: false,
        subtasks: [],
      },
    ],
    schedule: [
      {
        id: 'sb-1',
        title: '读完眼动追踪论文',
        date: today,
        startMinute: 810,
        endMinute: 852,
        kind: 'focus',
        taskId: 't-2',
        groupId: 'g-study',
        color: '#3b6ea5',
        seconds: 2520,
      },
      {
        id: 'sb-2',
        title: '梳理综述中的实验设计',
        date: today,
        startMinute: 960,
        endMinute: 981,
        kind: 'focus',
        taskId: 't-1',
        groupId: 'g-study',
        color: '#3b6ea5',
        seconds: 1260,
      },
      {
        id: 'sb-3',
        title: '整理本周组会纪要',
        date: today,
        startMinute: 1080,
        endMinute: 1097,
        kind: 'focus',
        taskId: 't-5',
        groupId: 'g-daily',
        color: '#b97b32',
        seconds: 1020,
      },
      {
        id: 'sb-4',
        title: '调试 macOS 菜单栏与前台检测',
        date: today,
        startMinute: 1140,
        endMinute: 1200,
        kind: 'plan',
        taskId: 't-3',
        groupId: 'g-dev',
        color: '#2b8a78',
      },
      // Past days for 7-day trend chart
      { id: 'sb-p1', title: '文献精读与笔记', date: dMinus(1), startMinute: 600, endMinute: 665, kind: 'focus', color: '#2b8a78', seconds: 3900 },
      { id: 'sb-p2', title: '算法题与代码复现', date: dMinus(2), startMinute: 900, endMinute: 954, kind: 'focus', color: '#3b6ea5', seconds: 3240 },
      { id: 'sb-p3', title: 'Blender 机械建模', date: dMinus(3), startMinute: 840, endMinute: 912, kind: 'focus', color: '#2b8a78', seconds: 4320 },
      { id: 'sb-p4', title: '撰写课程报告', date: dMinus(4), startMinute: 960, endMinute: 1020, kind: 'focus', color: '#b97b32', seconds: 3600 },
      { id: 'sb-p5', title: '梳理综述框架', date: dMinus(5), startMinute: 600, endMinute: 680, kind: 'focus', color: '#3b6ea5', seconds: 4800 },
    ],
    sessions: [
      {
        id: 'ses-1',
        goal: '读完眼动追踪论文',
        taskId: 't-2',
        date: today,
        startTime: '13:30:00',
        endTime: '14:12:00',
        durationSeconds: 2520,
        note: '下次把附录里的统计检验公式整理进文档。',
        completedTask: true,
        report: {
          base: 42,
          qualityBonus: 12,
          difficultyBonus: 3,
          cargo: 0,
          completionBonus: 5,
          total: 62,
          score: 96,
          coverage: 100,
          seconds: 2520,
          studySeconds: 2490,
          offSeconds: 0,
          idleSeconds: 0,
          streak: 2490,
          alerts: 0,
          away: 0,
          tip: '「工序很稳。这批齿轮，值得刻上你的名字。」',
        },
      },
    ],
    city: {
      gears: 158,
      totalEarnedGears: 268,
      nodes: [
        { id: 'n-h2', code: 'H2', name: '河心岛首座工坊', kind: 'island', cost: 0, built: true, x: 0, z: 0, elevation: 0, residents: 420, jobs: 560 },
        { id: 'n-i1', code: 'I1', name: '蒸汽动力炉工坊', kind: 'workshop', cost: 30, built: true, x: -7.5, z: 3.5, elevation: 0, residents: 510, jobs: 680 },
        { id: 'n-g4', code: 'G4', name: '东岸钟楼承重塔', kind: 'tower', cost: 45, built: true, x: 8.5, z: -2.0, elevation: 1, residents: 640, jobs: 820 },
        { id: 'n-f3', code: 'F3', name: '云轨北枢承重塔', kind: 'tower', cost: 60, built: false, x: 5.5, z: -9.5, elevation: 2, residents: 780, jobs: 960 },
        { id: 'n-j3', code: 'J3', name: '西岸精密装配塔', kind: 'tower', cost: 75, built: false, x: -9.5, z: -7.5, elevation: 2, residents: 720, jobs: 910 },
        { id: 'n-l3', code: 'L3', name: '高位天文观测塔', kind: 'tower', cost: 95, built: false, x: -2.0, z: -12.5, elevation: 3, residents: 890, jobs: 1120 },
        { id: 'n-k2', code: 'K2', name: '南湾发条铸造厂', kind: 'workshop', cost: 55, built: false, x: 7.0, z: 8.5, elevation: 0, residents: 560, jobs: 740 },
        { id: 'n-m1', code: 'M1', name: '云轨主环线轨桥', kind: 'viaduct', cost: 85, built: false, x: 0, z: -5.0, elevation: 2, residents: 660, jobs: 794 },
      ],
      // 1F-W 制图工坊(1), 1F-E 实验室(2), 2F-W 音乐休息室(3), 2F-E 茶会厅(4), 3F-W -1, 3F-E -1
      manorSlots: [1, 2, -1, 4, -1, -1],
      furnitureOwned: {
        1: [0, 1, 2],
        2: [0, 1],
        4: [0, 1, 2, 5],
      },
    },
    settings: {
      alertMode: 'voice',
      volume: 85,
      hideOnStart: false,
      closePolicy: 'tray',
      rememberSummary: true,
      hasSeenManual: false,
      keyMouseCounting: true,
      rules: {
        readBrowserDomain: true,
        allowedSites: DEFAULT_ALLOWED_SITES,
        blockedSites: DEFAULT_BLOCKED_SITES,
        personalApps: '',
        watchChats: true,
        chatSeconds: 6,
        gameSeconds: 2,
        feedSeconds: 2,
        videoSeconds: 4,
        idleSeconds: 180,
        repeatSeconds: 20,
        cooldownSeconds: 180,
      },
    },
  };
}

export interface SimulatorPreset {
  id: string;
  label: string;
  sample: SampleInput;
}

export const SIMULATOR_PRESETS: SimulatorPreset[] = [
  { id: 'vscode', label: 'VS Code 写代码', sample: { process: 'Visual Studio Code', bundleId: 'com.microsoft.VSCode', title: 'App.tsx — Sandrone-focus-mac', domain: '', idleSeconds: 0 } },
  { id: 'safari-docs', label: 'Safari 查文档 (MDN)', sample: { process: 'Safari', bundleId: 'com.apple.Safari', title: 'WebGL — MDN', domain: 'developer.mozilla.org', idleSeconds: 0 } },
  { id: 'bilibili', label: 'Chrome 刷 B 站', sample: { process: 'Google Chrome', bundleId: 'com.google.Chrome', title: '【鬼畜】全明星 - 哔哩哔哩', domain: 'www.bilibili.com', idleSeconds: 0 } },
  { id: 'genshin', label: '打开原神', sample: { process: 'Genshin Impact', bundleId: 'com.miHoYo.GenshinImpact', title: '原神', domain: '', idleSeconds: 0 } },
  { id: 'wechat', label: '微信聊天', sample: { process: 'WeChat', bundleId: 'com.tencent.xinWeChat', title: '微信', domain: '', idleSeconds: 0 } },
  { id: 'idle', label: '离开工位 (190秒空闲)', sample: { process: 'Finder', bundleId: 'com.apple.finder', title: '访达', domain: '', idleSeconds: 190 } },
];

interface AppContextValue {
  data: PersistedData;
  nav: NavTab;
  setNav: (tab: NavTab) => void;
  showManual: boolean;
  setShowManual: (v: boolean) => void;
  dismissManual: (dontShowAgain: boolean) => void;
  currentQuote: VoiceLine;

  // Focus Session State
  phase: 'idle' | 'focus' | 'paused' | 'break' | 'review';
  goal: string;
  setGoal: (g: string) => void;
  selectedTaskId: string;
  setSelectedTaskId: (id: string) => void;
  taskMode: number;
  setTaskMode: (m: number) => void;
  difficulty: number;
  setDifficulty: (d: number) => void;
  targetMinutes: number;
  setTargetMinutes: (m: number) => void;
  countUp: boolean;
  setCountUp: (v: boolean) => void;
  elapsedSeconds: number;
  breakRemaining: number;
  liveDecision: FocusDecision | null;
  liveSample: SampleInput | null;
  liveReport: GearReport | null;
  roundEvents: AlertEventItem[];
  activeNudge: AlertEventItem | null;
  dismissNudge: () => void;
  activePasses: StudyPass[];
  recentSite: string;
  recentApp: string;
  simulatorPresetId: string;
  setSimulatorPresetId: (id: string) => void;
  permissionNotice: string;

  // Actions
  startFocus: (overrideTaskId?: string, overrideGoal?: string) => void;
  togglePause: () => void;
  startBreak: () => void;
  endFocusToReview: () => void;
  saveReviewedRound: (opts: { note: string; completeTask: boolean; addQuickGoal: boolean; saveSummary: boolean; missed: number }) => void;
  helpStuck: () => void;
  allowCurrentPage: (sample?: SampleInput) => void;
  flagCurrentPage: (sample?: SampleInput) => void;
  clearPageMarks: () => void;
  addStudyPass: (domain: string, minutes: number | null, purpose: string) => boolean;
  removeStudyPass: (id: string) => void;

  // Board / Schedule / City / Settings Mutations
  addTask: (task: Omit<TaskItem, 'id' | 'actualSeconds'>) => void;
  updateTask: (id: string, patch: Partial<TaskItem>) => void;
  deleteTask: (id: string) => void;
  toggleTaskDone: (id: string) => void;
  addGroup: (name: string, color: string) => void;
  addScheduleBlock: (block: Omit<ScheduleBlock, 'id'>) => void;
  updateScheduleBlock: (id: string, patch: Partial<ScheduleBlock>) => void;
  deleteScheduleBlock: (id: string) => void;
  buildCityNode: (nodeId: string) => boolean;
  buildManorRoom: (slotIndex: number, roomId: number) => boolean;
  swapManorSlots: (fromSlot: number, toSlot: number) => void;
  buyRoomFurniture: (roomId: number, itemIndex: number) => boolean;
  updateSettings: (patch: Partial<AppSettings>) => void;
  updateRules: (patch: Partial<FocusRulesConfig>) => void;
  eraseHistory: () => void;
  triggerHideToTray: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [data, setData] = useState<PersistedData>(createInitialData);
  const [loaded, setLoaded] = useState(false);
  const [nav, setNav] = useState<NavTab>('home');
  const [showManual, setShowManual] = useState(false);
  const [currentQuote, setCurrentQuote] = useState<VoiceLine>(() => voicePlayer.getLastLine());

  // Focus Session
  const [phase, setPhase] = useState<'idle' | 'focus' | 'paused' | 'break' | 'review'>('idle');
  const [goal, setGoal] = useState('');
  const [selectedTaskId, setSelectedTaskId] = useState('');
  const [taskMode, setTaskMode] = useState(0);
  const [difficulty, setDifficulty] = useState(0);
  const [targetMinutes, setTargetMinutes] = useState(25);
  const [countUp, setCountUp] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [breakRemaining, setBreakRemaining] = useState(0);
  const [liveDecision, setLiveDecision] = useState<FocusDecision | null>(null);
  const [liveSample, setLiveSample] = useState<SampleInput | null>(null);
  const [liveReport, setLiveReport] = useState<GearReport | null>(null);
  const [roundEvents, setRoundEvents] = useState<AlertEventItem[]>([]);
  const [activeNudge, setActiveNudge] = useState<AlertEventItem | null>(null);
  const [activePasses, setActivePasses] = useState<StudyPass[]>([]);
  const [recentSite, setRecentSite] = useState('');
  const [recentApp, setRecentApp] = useState('');
  const [simulatorPresetId, setSimulatorPresetId] = useState('vscode');
  const [permissionNotice, setPermissionNotice] = useState('');

  const engineRef = useRef<FocusEngine | null>(null);
  const meterRef = useRef<GearMeter | null>(null);
  const roundStartRef = useRef<Date | null>(null);
  const elapsedRef = useRef(0);
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const settingsRef = useRef(data.settings);
  settingsRef.current = data.settings;
  const simPresetRef = useRef(simulatorPresetId);
  simPresetRef.current = simulatorPresetId;

  // Load persisted data once
  useEffect(() => {
    let mounted = true;
    loadPersistedJson().then((raw) => {
      if (!mounted) return;
      if (raw) {
        try {
          const parsed = JSON.parse(raw) as Partial<PersistedData>;
          const fallback = createInitialData();
          const merged: PersistedData = {
            groups: parsed.groups?.length ? parsed.groups : fallback.groups,
            tasks: parsed.tasks ?? fallback.tasks,
            schedule: parsed.schedule ?? fallback.schedule,
            sessions: parsed.sessions ?? fallback.sessions,
            city: parsed.city ? { ...fallback.city, ...parsed.city } : fallback.city,
            settings: {
              ...fallback.settings,
              ...(parsed.settings || {}),
              rules: { ...fallback.settings.rules, ...(parsed.settings?.rules || {}) },
            },
          };
          setData(merged);
          voicePlayer.setVolume(merged.settings.volume);
          void setCloseToTray(merged.settings.closePolicy === 'tray');
          if (!merged.settings.hasSeenManual) {
            setShowManual(true);
          }
        } catch {
          setShowManual(true);
        }
      } else {
        setShowManual(true);
      }
      setLoaded(true);
    });
    const unsub = voicePlayer.subscribe((line) => setCurrentQuote(line));
    return () => {
      mounted = false;
      unsub();
    };
  }, []);

  // Persist on changes
  useEffect(() => {
    if (!loaded) return;
    const timer = setTimeout(() => {
      void savePersistedJson(JSON.stringify(data, null, 2));
    }, 350);
    return () => clearTimeout(timer);
  }, [data, loaded]);

  const dismissManual = useCallback((dontShowAgain: boolean) => {
    setShowManual(false);
    if (dontShowAgain) {
      setData((prev) => ({
        ...prev,
        settings: { ...prev.settings, hasSeenManual: true },
      }));
    }
    voicePlayer.speakScene('opening', settingsRef.current.alertMode === 'voice');
  }, []);

  const endFocusToReview = useCallback(() => {
    if (phaseRef.current !== 'focus' && phaseRef.current !== 'paused' && phaseRef.current !== 'break') return;
    const meter = meterRef.current;
    const rep = meter ? meter.computeReport(false) : null;
    setLiveReport(rep);
    setPhase('review');
    setActiveNudge(null);
    setNav('review');
    void updateTrayTitle('');
    const audible = settingsRef.current.alertMode === 'voice';
    voicePlayer.speakScene('finish', audible);
  }, []);

  const startFocus = useCallback(
    (overrideTaskId?: string, overrideGoal?: string) => {
      const tid = overrideTaskId !== undefined ? overrideTaskId : selectedTaskId;
      let g = (overrideGoal !== undefined ? overrideGoal : goal).trim();
      const matchedTask = data.tasks.find((t) => t.id === tid);
      if (!g && matchedTask) g = matchedTask.title;
      if (!g) g = '专注自习一轮';

      if (overrideTaskId !== undefined) setSelectedTaskId(overrideTaskId);
      setGoal(g);
      setElapsedSeconds(0);
      elapsedRef.current = 0;
      setRoundEvents([]);
      setActiveNudge(null);
      setLiveDecision(null);

      const pendingSubtasks = matchedTask ? matchedTask.subtasks.filter((s) => !s.done).length : 0;
      const eng = new FocusEngine(settingsRef.current.rules, g);
      const mtr = new GearMeter(taskMode, difficulty, pendingSubtasks);
      engineRef.current = eng;
      meterRef.current = mtr;
      setActivePasses([]);
      roundStartRef.current = new Date();
      setPhase('focus');
      setNav('home');

      const audible = settingsRef.current.alertMode === 'voice';
      voicePlayer.speakScene('start', audible);

      if (settingsRef.current.hideOnStart) {
        void hideToTray();
      }
    },
    [data.tasks, difficulty, goal, selectedTaskId, taskMode]
  );

  const togglePause = useCallback(() => {
    const audible = settingsRef.current.alertMode === 'voice';
    if (phaseRef.current === 'focus') {
      setPhase('paused');
      engineRef.current?.interrupt();
      voicePlayer.speakScene('pause', audible);
      void updateTrayTitle('已暂停');
    } else if (phaseRef.current === 'paused' || phaseRef.current === 'break') {
      setPhase('focus');
      setBreakRemaining(0);
      voicePlayer.speakScene('resume', audible);
    }
  }, []);

  const startBreak = useCallback(() => {
    if (phaseRef.current !== 'focus' && phaseRef.current !== 'paused') return;
    setPhase('break');
    setBreakRemaining(300);
    engineRef.current?.interrupt();
    voicePlayer.speakScene('restStart', settingsRef.current.alertMode === 'voice');
  }, []);

  // Listen to macOS tray menu actions
  useEffect(() => {
    let unlisten: (() => void) | null = null;
    void listenTrayActions((action) => {
      if (action === 'toggle-pause') togglePause();
      else if (action === 'open-reports') setNav('reports');
      else if (action === 'end-round') endFocusToReview();
    }).then((fn) => {
      unlisten = fn;
    });
    return () => {
      if (unlisten) unlisten();
    };
  }, [togglePause, endFocusToReview]);

  // Main 1-second timer + activity polling loop
  useEffect(() => {
    if (phase !== 'focus' && phase !== 'break') return;

    const timer = window.setInterval(async () => {
      if (phaseRef.current === 'break') {
        setBreakRemaining((prev) => {
          if (prev <= 1) {
            setPhase('focus');
            voicePlayer.speakScene('restEnd', settingsRef.current.alertMode === 'voice');
            return 0;
          }
          void updateTrayTitle(`茶歇 ${formatHMS(prev - 1)}`);
          return prev - 1;
        });
        return;
      }

      if (phaseRef.current !== 'focus') return;
      const nextElapsed = elapsedRef.current + 1;
      elapsedRef.current = nextElapsed;
      setElapsedSeconds(nextElapsed);

      const remaining = countUp ? nextElapsed : Math.max(0, targetMinutes * 60 - nextElapsed);
      void updateTrayTitle(countUp ? `+${formatHMS(nextElapsed)}` : formatHMS(remaining));

      // Check countdown completion
      if (!countUp && nextElapsed >= targetMinutes * 60) {
        endFocusToReview();
        return;
      }

      // Sample foreground activity
      let sample: SampleInput;
      if (isTauriRuntime()) {
        const native = await sampleNativeActivity(settingsRef.current.rules.readBrowserDomain);
        if (native.permissionHint) setPermissionNotice(native.permissionHint);
        else setPermissionNotice('');
        // In non-macOS Tauri dev, allow simulator override
        if (native.platform !== 'macos') {
          const preset = SIMULATOR_PRESETS.find((p) => p.id === simPresetRef.current) || SIMULATOR_PRESETS[0];
          sample = preset.sample;
        } else {
          sample = {
            process: native.process,
            bundleId: native.bundleId,
            title: native.title,
            domain: native.domain,
            idleSeconds: native.idleSeconds,
          };
        }
      } else {
        const preset = SIMULATOR_PRESETS.find((p) => p.id === simPresetRef.current) || SIMULATOR_PRESETS[0];
        sample = preset.sample;
      }

      setLiveSample(sample);
      if (sample.process) setRecentApp(sample.process);

      const eng = engineRef.current;
      const mtr = meterRef.current;
      if (!eng || !mtr) return;

      const dec = eng.observe(sample, nextElapsed);
      setLiveDecision(dec);
      if (dec.site) setRecentSite(dec.site);

      mtr.recordTick(1, dec.kind, dec.trigger);
      setLiveReport(mtr.computeReport(false));

      if (dec.trigger) {
        const mode = settingsRef.current.alertMode;
        const audible = mode === 'voice' && dec.audible;
        const procLower = sample.process.toLowerCase();
        let scene: Parameters<typeof voicePlayer.speakScene>[0] = 'feed';
        if (dec.encouragement) scene = 'praise';
        else if (dec.followThrough || dec.episodeCount > 1) scene = 'repeat';
        else if (procLower.includes('hyp') || procLower.includes('米哈游')) scene = 'mihoyo';
        else if (procLower.includes('genshin') || procLower.includes('yuanshen') || procLower.includes('原神')) scene = 'genshin';
        else if (dec.site.includes('bilibili')) scene = 'bilibili';
        else if (dec.kind === 'game') scene = 'game';
        else if (dec.kind === 'chat') scene = 'chat';
        else if (dec.kind === 'chatcheck') scene = 'chatcheck';
        else if (dec.kind === 'video') scene = 'video';
        else if (dec.kind === 'idle') scene = 'idle';
        else scene = 'feed';

        const spoken = voicePlayer.speakScene(scene, audible);
        const nowTime = new Date().toTimeString().slice(0, 8);
        const ev: AlertEventItem = {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          time: nowTime,
          appName: dec.app.name,
          detail: dec.site ? `${dec.site} · ${dec.reason}` : dec.reason,
          kind: dec.kind,
          line: spoken.text,
          sample,
        };
        setRoundEvents((prev) => [ev, ...prev]);

        if (mode !== 'silent') {
          setActiveNudge(ev);
          void notifyDesktop(dec.encouragement ? '桑多涅 · 回到工位' : '桑多涅 · 分心提醒', spoken.text);
        }
      }
    }, 1000);

    return () => window.clearInterval(timer);
  }, [phase, countUp, targetMinutes, endFocusToReview]);

  const helpStuck = useCallback(() => {
    voicePlayer.speakScene('stuck', settingsRef.current.alertMode === 'voice');
  }, []);

  const allowCurrentPage = useCallback((sample?: SampleInput) => {
    const target = sample || liveSample;
    if (!target || !engineRef.current) return;
    engineRef.current.allowSample(target, elapsedRef.current);
    setActiveNudge(null);
    voicePlayer.speakScene('correct', settingsRef.current.alertMode === 'voice');
  }, [liveSample]);

  const flagCurrentPage = useCallback((sample?: SampleInput) => {
    const target = sample || liveSample;
    if (!target || !engineRef.current) return;
    engineRef.current.flagSample(target, elapsedRef.current);
    setActiveNudge(null);
  }, [liveSample]);

  const clearPageMarks = useCallback(() => {
    engineRef.current?.clearMarks();
  }, []);

  const addStudyPass = useCallback((domain: string, minutes: number | null, purpose: string): boolean => {
    if (!engineRef.current) {
      // Allow adding even before starting by initializing a temporary list
      engineRef.current = new FocusEngine(settingsRef.current.rules, goal);
    }
    const created = engineRef.current.addPass(domain, minutes, purpose, elapsedRef.current);
    if (!created) return false;
    setActivePasses([...engineRef.current.passes]);
    return true;
  }, [goal]);

  const removeStudyPass = useCallback((id: string) => {
    if (!engineRef.current) return;
    engineRef.current.removePass(id);
    setActivePasses([...engineRef.current.passes]);
  }, []);

  const saveReviewedRound = useCallback(
    (opts: { note: string; completeTask: boolean; addQuickGoal: boolean; saveSummary: boolean; missed: number }) => {
      const mtr = meterRef.current;
      if (mtr) mtr.missed = opts.missed;
      const report = mtr ? mtr.computeReport(opts.completeTask) : liveReport;
      if (!report) {
        setPhase('idle');
        setNav('home');
        return;
      }

      const now = new Date();
      const start = roundStartRef.current || new Date(now.getTime() - report.seconds * 1000);
      const startMin = start.getHours() * 60 + start.getMinutes();
      const endMin = Math.max(startMin + 1, now.getHours() * 60 + now.getMinutes());
      const today = todayStr();

      setData((prev) => {
        let tasks = [...prev.tasks];
        let taskId = selectedTaskId;
        const matched = tasks.find((t) => t.id === taskId);

        if (matched) {
          tasks = tasks.map((t) =>
            t.id === taskId
              ? {
                  ...t,
                  actualSeconds: t.actualSeconds + report.seconds,
                  done: opts.completeTask ? true : t.done,
                }
              : t
          );
        } else if (opts.addQuickGoal && goal.trim()) {
          const newId = `t-${Date.now()}`;
          taskId = newId;
          tasks = [
            {
              id: newId,
              groupId: prev.groups[0]?.id || 'g-study',
              title: goal.trim(),
              note: opts.note.trim(),
              priority: 'normal',
              date: today,
              estimateMinutes: Math.max(5, Math.round(report.seconds / 60)),
              actualSeconds: report.seconds,
              done: opts.completeTask,
              subtasks: [],
            },
            ...tasks,
          ];
        }

        const grpColor =
          prev.groups.find((g) => g.id === (matched?.groupId || prev.groups[0]?.id))?.color || '#2b8a78';

        const newBlock: ScheduleBlock = {
          id: `sb-${Date.now()}`,
          title: goal.trim() || '专注自习',
          date: today,
          startMinute: startMin,
          endMinute: Math.min(1439, endMin),
          kind: 'focus',
          taskId: taskId || undefined,
          groupId: matched?.groupId || prev.groups[0]?.id,
          color: grpColor,
          seconds: report.seconds,
        };

        const newSession: SessionRecord = {
          id: `ses-${Date.now()}`,
          goal: goal.trim() || '专注自习',
          taskId: taskId || undefined,
          date: today,
          startTime: start.toTimeString().slice(0, 8),
          endTime: now.toTimeString().slice(0, 8),
          durationSeconds: report.seconds,
          report,
          note: opts.note.trim(),
          completedTask: opts.completeTask,
        };

        return {
          ...prev,
          tasks,
          schedule: [newBlock, ...prev.schedule],
          sessions: opts.saveSummary ? [newSession, ...prev.sessions].slice(0, 30) : prev.sessions,
          city: {
            ...prev.city,
            gears: prev.city.gears + report.total,
            totalEarnedGears: prev.city.totalEarnedGears + report.total,
          },
        };
      });

      setPhase('idle');
      setElapsedSeconds(0);
      elapsedRef.current = 0;
      setLiveDecision(null);
      setLiveReport(null);
      engineRef.current = null;
      meterRef.current = null;
      setNav('home');
    },
    [goal, liveReport, selectedTaskId]
  );

  // CRUD Mutations
  const addTask = useCallback((task: Omit<TaskItem, 'id' | 'actualSeconds'>) => {
    setData((prev) => ({
      ...prev,
      tasks: [{ ...task, id: `t-${Date.now()}`, actualSeconds: 0 }, ...prev.tasks],
    }));
  }, []);

  const updateTask = useCallback((id: string, patch: Partial<TaskItem>) => {
    setData((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)),
    }));
  }, []);

  const deleteTask = useCallback((id: string) => {
    setData((prev) => ({
      ...prev,
      tasks: prev.tasks.filter((t) => t.id !== id),
    }));
  }, []);

  const toggleTaskDone = useCallback((id: string) => {
    setData((prev) => {
      const target = prev.tasks.find((t) => t.id === id);
      if (!target) return prev;
      const nowDone = !target.done;
      const bonus = nowDone ? 5 : 0;
      return {
        ...prev,
        tasks: prev.tasks.map((t) => (t.id === id ? { ...t, done: nowDone } : t)),
        city: bonus
          ? { ...prev.city, gears: prev.city.gears + bonus, totalEarnedGears: prev.city.totalEarnedGears + bonus }
          : prev.city,
      };
    });
  }, []);

  const addGroup = useCallback((name: string, color: string) => {
    if (!name.trim()) return;
    setData((prev) => ({
      ...prev,
      groups: [...prev.groups, { id: `g-${Date.now()}`, name: name.trim(), color }],
    }));
  }, []);

  const addScheduleBlock = useCallback((block: Omit<ScheduleBlock, 'id'>) => {
    setData((prev) => ({
      ...prev,
      schedule: [{ ...block, id: `sb-${Date.now()}` }, ...prev.schedule],
    }));
  }, []);

  const updateScheduleBlock = useCallback((id: string, patch: Partial<ScheduleBlock>) => {
    setData((prev) => ({
      ...prev,
      schedule: prev.schedule.map((b) => (b.id === id ? { ...b, ...patch } : b)),
    }));
  }, []);

  const deleteScheduleBlock = useCallback((id: string) => {
    setData((prev) => ({
      ...prev,
      schedule: prev.schedule.filter((b) => b.id !== id),
    }));
  }, []);

  const buildCityNode = useCallback((nodeId: string): boolean => {
    let built = false;
    setData((prev) => {
      const target = prev.city.nodes.find((n) => n.id === nodeId);
      if (!target || target.built || prev.city.gears < target.cost) return prev;
      built = true;
      return {
        ...prev,
        city: {
          ...prev.city,
          gears: prev.city.gears - target.cost,
          nodes: prev.city.nodes.map((n) => (n.id === nodeId ? { ...n, built: true } : n)),
        },
      };
    });
    if (built) {
      voicePlayer.speakScene('build', settingsRef.current.alertMode === 'voice');
    }
    return built;
  }, []);

  const buildManorRoom = useCallback((slotIndex: number, roomId: number): boolean => {
    const def = MANOR_ROOMS.find((r) => r.id === roomId);
    if (!def) return false;
    let built = false;
    setData((prev) => {
      if (prev.city.manorSlots[slotIndex] !== -1) return prev;
      if (prev.city.manorSlots.includes(roomId)) return prev;
      if (prev.city.gears < def.cost) return prev;
      built = true;
      const nextSlots = [...prev.city.manorSlots];
      nextSlots[slotIndex] = roomId;
      return {
        ...prev,
        city: {
          ...prev.city,
          gears: prev.city.gears - def.cost,
          manorSlots: nextSlots,
          furnitureOwned: { ...prev.city.furnitureOwned, [roomId]: [0] },
        },
      };
    });
    if (built) voicePlayer.speakScene('build', settingsRef.current.alertMode === 'voice');
    return built;
  }, []);

  const swapManorSlots = useCallback((fromSlot: number, toSlot: number) => {
    if (fromSlot === toSlot) return;
    setData((prev) => {
      const next = [...prev.city.manorSlots];
      const tmp = next[fromSlot];
      next[fromSlot] = next[toSlot];
      next[toSlot] = tmp;
      return { ...prev, city: { ...prev.city, manorSlots: next } };
    });
  }, []);

  const buyRoomFurniture = useCallback((roomId: number, itemIndex: number): boolean => {
    const cost = 20;
    let bought = false;
    setData((prev) => {
      const owned = prev.city.furnitureOwned[roomId] || [];
      if (owned.includes(itemIndex) || prev.city.gears < cost) return prev;
      bought = true;
      return {
        ...prev,
        city: {
          ...prev.city,
          gears: prev.city.gears - cost,
          furnitureOwned: { ...prev.city.furnitureOwned, [roomId]: [...owned, itemIndex] },
        },
      };
    });
    return bought;
  }, []);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setData((prev) => {
      const next = { ...prev.settings, ...patch };
      if (patch.volume !== undefined) voicePlayer.setVolume(patch.volume);
      if (patch.closePolicy !== undefined) void setCloseToTray(patch.closePolicy === 'tray');
      return { ...prev, settings: next };
    });
  }, []);

  const updateRules = useCallback((patch: Partial<FocusRulesConfig>) => {
    setData((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        rules: { ...prev.settings.rules, ...patch },
      },
    }));
  }, []);

  const eraseHistory = useCallback(() => {
    setData((prev) => ({ ...prev, sessions: [] }));
  }, []);

  const triggerHideToTray = useCallback(() => {
    void hideToTray();
  }, []);

  const value = useMemo<AppContextValue>(
    () => ({
      data,
      nav,
      setNav,
      showManual,
      setShowManual,
      dismissManual,
      currentQuote,
      phase,
      goal,
      setGoal,
      selectedTaskId,
      setSelectedTaskId,
      taskMode,
      setTaskMode,
      difficulty,
      setDifficulty,
      targetMinutes,
      setTargetMinutes,
      countUp,
      setCountUp,
      elapsedSeconds,
      breakRemaining,
      liveDecision,
      liveSample,
      liveReport,
      roundEvents,
      activeNudge,
      dismissNudge: () => setActiveNudge(null),
      activePasses,
      recentSite,
      recentApp,
      simulatorPresetId,
      setSimulatorPresetId,
      permissionNotice,
      startFocus,
      togglePause,
      startBreak,
      endFocusToReview,
      saveReviewedRound,
      helpStuck,
      allowCurrentPage,
      flagCurrentPage,
      clearPageMarks,
      addStudyPass,
      removeStudyPass,
      addTask,
      updateTask,
      deleteTask,
      toggleTaskDone,
      addGroup,
      addScheduleBlock,
      updateScheduleBlock,
      deleteScheduleBlock,
      buildCityNode,
      buildManorRoom,
      swapManorSlots,
      buyRoomFurniture,
      updateSettings,
      updateRules,
      eraseHistory,
      triggerHideToTray,
    }),
    [
      data,
      nav,
      showManual,
      dismissManual,
      currentQuote,
      phase,
      goal,
      selectedTaskId,
      taskMode,
      difficulty,
      targetMinutes,
      countUp,
      elapsedSeconds,
      breakRemaining,
      liveDecision,
      liveSample,
      liveReport,
      roundEvents,
      activeNudge,
      activePasses,
      recentSite,
      recentApp,
      simulatorPresetId,
      permissionNotice,
      startFocus,
      togglePause,
      startBreak,
      endFocusToReview,
      saveReviewedRound,
      helpStuck,
      allowCurrentPage,
      flagCurrentPage,
      clearPageMarks,
      addStudyPass,
      removeStudyPass,
      addTask,
      updateTask,
      deleteTask,
      toggleTaskDone,
      addGroup,
      addScheduleBlock,
      updateScheduleBlock,
      deleteScheduleBlock,
      buildCityNode,
      buildManorRoom,
      swapManorSlots,
      buyRoomFurniture,
      updateSettings,
      updateRules,
      eraseHistory,
      triggerHideToTray,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}

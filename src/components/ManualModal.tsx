import React, { useState } from 'react';
import { BookOpen, Building2, CheckCircle2, ChevronLeft, ChevronRight, ShieldCheck, Sparkles, Volume2, X } from 'lucide-react';
import manualCover from '../assets/manual-cover.png';
import { openMacPrivacyPane } from '../engine/tauriBridge';
import { voicePlayer } from '../engine/voicePlayer';
import { useApp } from '../store/appStore';

interface StepSpec {
  badge: string;
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  bullets: { heading: string; desc: string }[];
  tip: string;
  macAction?: boolean;
}

const STEPS: StepSpec[] = [
  {
    badge: '第 1 / 4 页 · 欢迎来到工坊',
    title: '桑多涅 · 工坊自习室 macOS 说明书',
    subtitle: '离线语音监督 · 任务与日程联动 · Blender 精修 3D 机械城',
    icon: <Sparkles size={18} />,
    bullets: [
      {
        heading: '完全离线，自带 46 条中文合成语音',
        desc: '无需填写 API 密钥，也无需安装 Python 或额外语音模型。切去刷视频、打游戏时桑多涅会出声提醒，回到工作 3 秒后会送上一句鼓励。',
      },
      {
        heading: '严守隐私，不截图不上传',
        desc: '仅在专注计时期间于本机识别前台应用名与浏览器域名。不录屏、不启用摄像头、不保存网页路径或键盘输入内容，所有存档留在本机。',
      },
      {
        heading: '专注攒齿轮，建设河心岛机械城',
        desc: '每专注满 1 分钟获得 1 枚基础齿轮，高品质专注与攻坚任务享有额外加成。用齿轮修建承重塔、蒸汽工坊、云轨列车与三层私邸。',
      },
    ],
    tip: '你可以随时在左侧栏底部或「设置」页面重新打开这份使用说明书。',
  },
  {
    badge: '第 2 / 4 页 · macOS 专属权限与菜单栏',
    title: '两步开启 macOS 前台识别与菜单栏常驻',
    subtitle: '适配 Apple Silicon 与 Intel Mac，原生状态栏实时显示倒计时',
    icon: <ShieldCheck size={18} />,
    bullets: [
      {
        heading: '① 辅助功能权限（识别前台窗口与标题）',
        desc: '打开「系统设置 → 隐私与安全性 → 辅助功能」，勾选「桑多涅工坊自习室」，即可准确判断当前是否处于工作窗口或娱乐窗口。',
      },
      {
        heading: '② 自动化权限（识别 Safari / Chrome / Arc 域名）',
        desc: '首次在自习期间切换到浏览器时，macOS 会弹出权限询问框，点击「好」即可按域名区分 B 站、抖音或 GitHub / 知网 / MDN 等学习网站。',
      },
      {
        heading: '③ 顶部菜单栏实时倒计时',
        desc: '点击左侧栏「收起」或关闭主窗口时，程序会自动隐藏到 Mac 顶部菜单栏并实时显示剩余时间，左键即可唤回窗口，右键支持暂停、报备与复盘。',
      },
    ],
    tip: '如果在未授权状态下直接开始自习，程序会自动回退到基础进程识别，不会闪退；你随时可以补开权限。',
    macAction: true,
  },
  {
    badge: '第 3 / 4 页 · 自习流程与防误判',
    title: '任务清单 → 专注报备 → 复盘结算',
    subtitle: '把计划、实际用时与专注复盘串成一条顺手的闭环',
    icon: <BookOpen size={18} />,
    bullets: [
      {
        heading: '从任务看板一键开工，多轮累计用时',
        desc: '在「任务」页按分组管理待办与子任务，点卡片上的「专注」即可直接带入目标。一项任务可以分多轮完成，最终完成整项任务再领 +5 枚验收齿轮。',
      },
      {
        heading: '去 B 站查网课？一键「报备此页」或「学习报备」',
        desc: '提醒不会强制关闭软件。遇到查资料误判，可直接在弹窗点「报备此页」放行当前页面，或在「学习报备」放行整个域名 10 分钟、25 分钟或至本轮结束。',
      },
      {
        heading: '日历时间轴与七日趋势',
        desc: '每轮保存后会自动把实际用时写入「日程」时间轴，同时在「分析」页呈现各任务占比与近七日专注曲线。',
      },
    ],
    tip: '阅读与听课模式不会因为长时间未敲键盘鼠标而扣分，放心选对应任务类型即可。',
  },
  {
    badge: '第 4 / 4 页 · 1:1 原版 3D 机械城与三层私邸',
    title: '河心岛、云轨列车与三层私邸',
    subtitle: '1:1 原版机械城与三层私邸模型完整移植，Three.js 离线实时渲染',
    icon: <Building2 size={18} />,
    bullets: [
      {
        heading: '全城沙盘 + 竣工预览',
        desc: '点击「机械城」即可自由旋转缩放原版河谷夜景与群山地形。还没攒够齿轮时，点右上角「竣工预览」就能直接欣赏完整的 12 座承重塔、6 层高架与 46 间工坊！',
      },
      {
        heading: '三层私邸整栋剖面与单间精装室内',
        desc: '切换到「私邸」视图，可自由查看河畔外观、整栋 6 房 36 家具剖面与空位蓝图，还能直接点击「茶会厅 / 制图工坊 / 实验室 / 藏书室 / 音乐休息室 / 卧室」进入单间近看！',
      },
      {
        heading: '离线运行，随时跨层搬家',
        desc: '全部 3D 模型和 Draco 解码器均内置在 macOS 安装包内，无网络也能丝滑漫游。支持免费跨层调换房间与添置家具。',
      },
    ],
    tip: '点击下方按钮收起说明书，聆听桑多涅的开工问候，开启你的第一轮自习吧！',
  },
];

export const ManualModal: React.FC = () => {
  const { showManual, dismissManual, data } = useApp();
  const [step, setStep] = useState(0);
  const [dontShowAgain, setDontShowAgain] = useState(true);

  if (!showManual) return null;

  const current = STEPS[step];
  const isFirst = step === 0;
  const isLast = step === STEPS.length - 1;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="首次使用说明书">
      <div className="modal-card">
        {/* Top illustrated cover header */}
        <div style={{ position: 'relative', height: 174, overflow: 'hidden', flexShrink: 0, background: '#18334c' }}>
          <img
            src={manualCover}
            alt="发条机械城插画封面"
            style={{ width: '100%', height: '100%', objectFit: 'cover', opacity: 0.78 }}
          />
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background: 'linear-gradient(180deg, rgba(16,35,54,0.22) 0%, rgba(16,35,54,0.88) 100%)',
              padding: '16px 22px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '4px 11px',
                  borderRadius: 20,
                  background: 'rgba(244, 200, 131, 0.22)',
                  border: '1px solid rgba(244, 200, 131, 0.55)',
                  color: '#ffe4b0',
                  fontSize: 12,
                  fontWeight: 600,
                }}
              >
                {current.icon}
                {current.badge}
              </span>
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  className="city-hud-pill"
                  onClick={() => voicePlayer.playByName('01-开工', true)}
                  title="试听桑多涅开工语音"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}
                >
                  <Volume2 size={14} /> 试听开场语音
                </button>
                <button
                  className="city-hud-pill"
                  onClick={() => dismissManual(dontShowAgain)}
                  aria-label="关闭说明书"
                  style={{ padding: '5px 8px' }}
                >
                  <X size={15} />
                </button>
              </div>
            </div>
            <div>
              <h2 style={{ margin: 0, color: '#fff8ea', fontSize: 21, fontWeight: 700, letterSpacing: 0.3 }}>
                {current.title}
              </h2>
              <p style={{ margin: '4px 0 0', color: '#cfe0ee', fontSize: 13 }}>{current.subtitle}</p>
            </div>
          </div>
        </div>

        {/* Step dots navigation */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            padding: '12px 24px 0',
          }}
        >
          {STEPS.map((s, idx) => (
            <button
              key={s.badge}
              onClick={() => setStep(idx)}
              style={{
                flex: 1,
                height: 5,
                borderRadius: 4,
                border: 'none',
                cursor: 'pointer',
                background: idx <= step ? '#245370' : '#dfe6ed',
                transition: 'background 0.2s',
              }}
              aria-label={`跳转到第 ${idx + 1} 页`}
            />
          ))}
        </div>

        {/* Body */}
        <div style={{ padding: '18px 24px 16px', overflowY: 'auto', flex: 1 }}>
          <div style={{ display: 'grid', gap: 12 }}>
            {current.bullets.map((b) => (
              <div
                key={b.heading}
                style={{
                  background: '#f7f9fb',
                  border: '1px solid #e3eaf1',
                  borderRadius: 12,
                  padding: '12px 15px',
                  display: 'flex',
                  gap: 11,
                  alignItems: 'flex-start',
                }}
              >
                <CheckCircle2 size={18} color="#2b7a6b" style={{ flexShrink: 0, marginTop: 2 }} />
                <div>
                  <div style={{ fontWeight: 600, color: '#1a3044', fontSize: 14 }}>{b.heading}</div>
                  <div style={{ color: '#5b6d80', fontSize: 13, lineHeight: 1.55, marginTop: 3 }}>{b.desc}</div>
                </div>
              </div>
            ))}
          </div>

          {current.macAction && (
            <div
              style={{
                marginTop: 12,
                padding: '10px 14px',
                borderRadius: 10,
                background: '#eef5f9',
                border: '1px solid #cfe0ec',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: 8,
              }}
            >
              <span style={{ fontSize: 12.5, color: '#245370', fontWeight: 500 }}>
                在 Mac 上运行时，可一键直达系统隐私面板：
              </span>
              <div style={{ display: 'flex', gap: 8 }}>
                <button className="btn" style={{ minHeight: 30, fontSize: 12.5 }} onClick={() => void openMacPrivacyPane('accessibility')}>
                  打开辅助功能设置
                </button>
                <button className="btn" style={{ minHeight: 30, fontSize: 12.5 }} onClick={() => void openMacPrivacyPane('automation')}>
                  打开自动化设置
                </button>
              </div>
            </div>
          )}

          <div
            style={{
              marginTop: 14,
              padding: '10px 14px',
              borderRadius: 10,
              background: '#fbf5e8',
              border: '1px solid #ebd9b7',
              color: '#7a5220',
              fontSize: 12.5,
              lineHeight: 1.5,
            }}
          >
            <strong>工坊提示：</strong>
            {current.tip}
          </div>
        </div>

        {/* Footer Controls */}
        <div
          style={{
            padding: '12px 24px',
            borderTop: '1px solid #e4ebf2',
            background: '#fafbfc',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
          }}
        >
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: 13, color: '#647589', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={dontShowAgain}
              onChange={(e) => setDontShowAgain(e.target.checked)}
            />
            {data.settings.hasSeenManual ? '保持已读状态' : '下次启动不再自动弹出（随时可在侧栏或设置中重看）'}
          </label>
          <div style={{ display: 'flex', gap: 8 }}>
            {!isFirst && (
              <button className="btn" onClick={() => setStep((s) => Math.max(0, s - 1))}>
                <ChevronLeft size={15} /> 上一页
              </button>
            )}
            {!isLast ? (
              <button className="btn btn-primary" style={{ minHeight: 36, padding: '6px 18px' }} onClick={() => setStep((s) => s + 1)}>
                下一页 <ChevronRight size={15} />
              </button>
            ) : (
              <button className="btn btn-primary" style={{ minHeight: 36, padding: '6px 20px' }} onClick={() => dismissManual(dontShowAgain)}>
                开始第一轮自习
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

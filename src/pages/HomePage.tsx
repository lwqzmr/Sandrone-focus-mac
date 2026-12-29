import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Cog,
  Play,
  Pause,
  Coffee,
  StopCircle,
  Volume2,
  ShieldAlert,
  Sparkles,
  BookOpen,
} from 'lucide-react';
import heroPortrait from '../assets/hero-portrait.png';
import manualCover from '../assets/manual-cover.png';
import { ClockworkEtching } from '../components/ClockworkEtching';
import { forecastGears } from '../engine/focusEngine';
import { isTauriRuntime } from '../engine/tauriBridge';
import { voicePlayer } from '../engine/voicePlayer';
import { formatHMS, SIMULATOR_PRESETS, todayStr, useApp, type AlertMode } from '../store/appStore';

const TASK_MODES = ['综合', '编写', '设计', '阅读', '听课'];
const DIFFICULTIES = ['常规', '进阶', '攻坚'];
const PRESET_MINS = [15, 25, 45, 60];

export const HomePage: React.FC = () => {
  const {
    data,
    setNav,
    setShowManual,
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
    simulatorPresetId,
    setSimulatorPresetId,
    permissionNotice,
    startFocus,
    togglePause,
    startBreak,
    endFocusToReview,
    helpStuck,
    allowCurrentPage,
    flagCurrentPage,
    clearPageMarks,
    updateSettings,
  } = useApp();

  const [showRules, setShowRules] = useState(false);

  const selectedTask = useMemo(
    () => data.tasks.find((t) => t.id === selectedTaskId),
    [data.tasks, selectedTaskId]
  );

  const pendingSubtasks = selectedTask ? selectedTask.subtasks.filter((s) => !s.done).length : 0;
  const forecast = useMemo(
    () => forecastGears(targetMinutes, difficulty, pendingSubtasks),
    [targetMinutes, difficulty, pendingSubtasks]
  );

  const clockText = useMemo(() => {
    if (phase === 'idle') return `${String(targetMinutes).padStart(2, '0')}:00`;
    if (phase === 'break') return formatHMS(breakRemaining);
    if (countUp) return formatHMS(elapsedSeconds);
    return formatHMS(Math.max(0, targetMinutes * 60 - elapsedSeconds));
  }, [phase, targetMinutes, breakRemaining, countUp, elapsedSeconds]);

  const progressPct = useMemo(() => {
    if (phase === 'idle') return 0;
    if (phase === 'break') return ((300 - breakRemaining) / 300) * 100;
    if (countUp) return Math.min(100, (elapsedSeconds / 3600) * 100);
    return Math.min(100, (elapsedSeconds / Math.max(1, targetMinutes * 60)) * 100);
  }, [phase, breakRemaining, countUp, elapsedSeconds, targetMinutes]);

  const phaseBadge = useMemo(() => {
    if (phase === 'idle') return { text: '待开始', cls: '' };
    if (phase === 'paused') return { text: '已暂停', cls: '' };
    if (phase === 'break') return { text: '茶歇中', cls: 'focus' };
    if (liveDecision && (liveDecision.kind === 'feed' || liveDecision.kind === 'game' || liveDecision.kind === 'chat')) {
      return { text: '分心提醒', cls: 'warn' };
    }
    return { text: countUp ? '正计时专注中' : '专注计时中', cls: 'focus' };
  }, [phase, liveDecision, countUp]);

  const today = todayStr();
  const todayTasks = data.tasks.filter((t) => t.date === today);
  const doneTodayCount = todayTasks.filter((t) => t.done).length;
  const todayFocusSeconds = data.schedule
    .filter((b) => b.date === today && b.kind === 'focus')
    .reduce((sum, b) => sum + (b.seconds || (b.endMinute - b.startMinute) * 60), 0);
  const nextPendingTask = data.tasks.find((t) => !t.done);

  const nextCityNode = data.city.nodes.find((n) => !n.built);
  const builtNodeCount = data.city.nodes.filter((n) => n.built).length;
  const cityProgress = nextCityNode ? Math.min(1, data.city.gears / Math.max(1, nextCityNode.cost)) : 1;

  const isRunning = phase === 'focus' || phase === 'paused' || phase === 'break';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* Hero Banner matching GearHero */}
      <div className="hero-card">
        <ClockworkEtching light className="hero-etching" />
        <div className="hero-body">
          <div>
            <div className="hero-signature">
              <span className="hero-name">桑多涅</span>
              <span className="hero-latin">S A N D R O N E</span>
              <div className="hero-diamond-line">
                <span />
              </div>
              <button
                className="btn btn-link"
                style={{ marginLeft: 'auto', fontSize: 12.5, color: '#80541d', padding: '2px 8px' }}
                onClick={() => setShowManual(true)}
                title="查看工坊自习室使用说明书"
              >
                <BookOpen size={14} /> 说明书
              </button>
            </div>
            <div className="hero-clock-row">
              <div className="hero-clock">{clockText}</div>
              <span className={`phase-badge ${phaseBadge.cls}`}>{phaseBadge.text}</span>
            </div>
          </div>

          <div>
            <div className="hero-progress">
              <div className="hero-progress-fill" style={{ width: `${progressPct}%` }} />
            </div>
            <div className="hero-quote-row">
              <p className="hero-quote">「{currentQuote.text}」</p>
              <button
                className="btn btn-link"
                onClick={() => voicePlayer.replayLast()}
                title="点播当前台词"
                aria-label="点播当前台词"
              >
                <Volume2 size={18} color="#244768" />
              </button>
            </div>
          </div>
        </div>
        <div className="hero-portrait-wrap">
          <img src={heroPortrait} alt="桑多涅主题二创立绘" className="hero-portrait-img" />
        </div>
      </div>

      {/* Main Control Panel */}
      <div className="panel" style={{ padding: '18px 22px' }}>
        {!isRunning ? (
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
              <h2 className="panel-heading">这轮想完成什么？</h2>
              <button className="btn btn-link" onClick={() => setNav('reports')}>
                学习报备
              </button>
            </div>

            <div style={{ display: 'flex', gap: 10 }}>
              <select
                className="select"
                style={{ width: 230, flexShrink: 0 }}
                value={selectedTaskId}
                onChange={(e) => {
                  const id = e.target.value;
                  setSelectedTaskId(id);
                  const found = data.tasks.find((t) => t.id === id);
                  if (found) {
                    setGoal(found.title);
                    if (found.estimateMinutes >= 5 && found.estimateMinutes <= 180) {
                      setTargetMinutes(found.estimateMinutes);
                      setCountUp(false);
                    }
                  }
                }}
              >
                <option value="">从清单选择 · 或直接填写</option>
                {data.tasks
                  .filter((t) => !t.done)
                  .map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title}（估 {t.estimateMinutes} 分）
                    </option>
                  ))}
              </select>
              <input
                className="input"
                style={{ flex: 1 }}
                value={goal}
                maxLength={150}
                placeholder="例如：看完第三节网课，整理两页笔记"
                onChange={(e) => setGoal(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') startFocus();
                }}
              />
            </div>

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: 12,
                marginTop: 12,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <span className="hint-text">任务类型</span>
                <select className="select" style={{ width: 104 }} value={taskMode} onChange={(e) => setTaskMode(Number(e.target.value))}>
                  {TASK_MODES.map((m, i) => (
                    <option key={m} value={i}>
                      {m}
                    </option>
                  ))}
                </select>
                <span className="hint-text" style={{ marginLeft: 10 }}>
                  难度
                </span>
                <select className="select" style={{ width: 104 }} value={difficulty} onChange={(e) => setDifficulty(Number(e.target.value))}>
                  {DIFFICULTIES.map((d, i) => (
                    <option key={d} value={i}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, color: '#245370', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={data.settings.keyMouseCounting}
                  onChange={(e) => updateSettings({ keyMouseCounting: e.target.checked })}
                />
                键鼠计数
                <span className="hint-text" style={{ fontSize: 12 }}>
                  仅计活跃度，不留键位
                </span>
              </label>
            </div>

            {/* Duration Presets */}
            <div className="duration-grid">
              {PRESET_MINS.map((m) => {
                const f = forecastGears(m, difficulty, pendingSubtasks);
                const active = !countUp && targetMinutes === m;
                return (
                  <button
                    key={m}
                    className={`duration-btn ${active ? 'active' : ''}`}
                    onClick={() => {
                      setTargetMinutes(m);
                      setCountUp(false);
                    }}
                  >
                    <span>{m} 分钟</span>
                    <span className="sub-gear">+{f.total} 齿轮</span>
                  </button>
                );
              })}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5 }}>
                <span className="hint-text">自定</span>
                <input
                  className="input"
                  type="number"
                  min={1}
                  max={240}
                  style={{ width: 58, textAlign: 'center', height: 34, padding: '4px 6px' }}
                  value={targetMinutes}
                  onChange={(e) => {
                    const n = Math.max(1, Math.min(240, Number(e.target.value) || 25));
                    setTargetMinutes(n);
                    setCountUp(false);
                  }}
                />
                <span className="hint-text">分钟</span>
              </div>
              <button
                className={`duration-btn ${countUp ? 'active' : ''}`}
                onClick={() => setCountUp(true)}
                title="从零计时，手动结束"
              >
                <span>正计时</span>
                <span className="sub-gear">按实结算</span>
              </button>
            </div>

            {/* Gear Forecast Line */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginTop: 13,
                paddingBottom: 12,
                borderBottom: '1px solid var(--line)',
                flexWrap: 'wrap',
                gap: 8,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <Cog size={18} color="#986628" />
                <span style={{ color: '#8b5b21', fontWeight: 600 }}>
                  {countUp ? '正计时按实际专注分钟折算' : `满分预计 ${forecast.total} 枚齿轮`}
                </span>
                {!countUp && (
                  <span className="hint-text" style={{ fontSize: 12.5 }}>
                    基础 {forecast.base} · 品质 +{forecast.quality} · 难度 +{forecast.difficultyBonus} | 验收另 +5
                  </span>
                )}
              </div>
              <button className="btn btn-link" style={{ fontSize: 12.5 }} onClick={() => setShowRules((v) => !v)}>
                折算规则 {showRules ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
              </button>
            </div>

            {showRules && (
              <div
                style={{
                  background: '#f6f8fa',
                  borderRadius: 10,
                  padding: '12px 15px',
                  marginTop: 10,
                  fontSize: 13,
                  lineHeight: 1.6,
                  color: '#5b6d80',
                }}
              >
                <div style={{ color: '#245370', fontWeight: 600 }}>每满 1 分钟积攒 1 枚基础齿轮</div>
                <div style={{ marginBottom: 8 }}>暂停和分心时段不计；超过设定空闲时长按半速计算。阅读和听课不因没有输入扣分。</div>
                <div style={{ color: '#245370', fontWeight: 600 }}>专注品质怎样打分</div>
                <div style={{ marginBottom: 8 }}>工作占比 40 分，连续专注 20 分，减少分心提醒 15 分，减少长空闲 15 分，活跃度 10 分。</div>
                <div style={{ color: '#245370', fontWeight: 600 }}>满 5 分钟、品质超过 60 分可获加成</div>
                <div>满分品质奖 +30%，常规 / 进阶 / 攻坚分别另加 0% / 6% / 12%，每个未完成子任务另加 1%（最多 4%）。</div>
              </div>
            )}

            {/* Start Bar */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 14, flexWrap: 'wrap', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <select
                  className="select"
                  style={{ width: 132 }}
                  value={data.settings.alertMode}
                  onChange={(e) => updateSettings({ alertMode: e.target.value as AlertMode })}
                >
                  <option value="voice">语音提醒</option>
                  <option value="text">仅文字</option>
                  <option value="silent">静默校准</option>
                </select>
                <span className="hint-text">
                  {data.settings.alertMode === 'voice'
                    ? '桑多涅 · 46 条本地离线语音'
                    : data.settings.alertMode === 'text'
                    ? '弹出提醒卡片，静音不播语音'
                    : '只记录判断用于复盘校准'}
                </span>
              </div>
              <button className="btn btn-primary" style={{ minWidth: 158, fontSize: 15 }} onClick={() => startFocus()}>
                <Play size={16} /> 开始自习
              </button>
            </div>
          </div>
        ) : (
          /* Active Working Panel */
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
              <h2 className="panel-heading" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                当前目标：{goal}
              </h2>
              <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
                <button className="btn btn-link" onClick={() => setNav('reports')}>
                  学习报备
                </button>
                <button className="btn btn-link" onClick={helpStuck}>
                  我卡住了
                </button>
              </div>
            </div>

            {/* Current foreground activity card */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                marginTop: 10,
                padding: '12px 14px',
                borderRadius: 11,
                background:
                  liveDecision?.kind === 'feed' || liveDecision?.kind === 'game' || liveDecision?.kind === 'chat'
                    ? '#fdf1ee'
                    : '#f1f6f8',
                border: '1px solid #dce6ec',
                flexWrap: 'wrap',
              }}
            >
              <div>
                <div style={{ fontWeight: 600, color: '#1a3044', display: 'flex', alignItems: 'center', gap: 7 }}>
                  {liveDecision?.kind === 'feed' || liveDecision?.kind === 'game' ? (
                    <ShieldAlert size={16} color="#b54736" />
                  ) : (
                    <Sparkles size={16} color="#2b7a6b" />
                  )}
                  <span>
                    前台：{liveDecision ? liveDecision.app.name : '正在采集前台应用...'}
                    {liveDecision?.site ? `（${liveDecision.site}）` : ''}
                  </span>
                </div>
                <div className="hint-text" style={{ marginTop: 3 }}>
                  {liveDecision ? `${liveDecision.reason} · 停留 ${liveDecision.dwell} 秒` : '已启动每秒专注监测'}
                  {liveSample?.title ? ` · 「${liveSample.title.slice(0, 40)}」` : ''}
                </div>
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                <button className="btn" style={{ minHeight: 30, fontSize: 12.5, padding: '4px 11px' }} onClick={() => allowCurrentPage()}>
                  报备此页
                </button>
                <button className="btn" style={{ minHeight: 30, fontSize: 12.5, padding: '4px 11px' }} onClick={() => flagCurrentPage()}>
                  标为分心
                </button>
                <button className="btn btn-link" style={{ fontSize: 12.5 }} onClick={clearPageMarks}>
                  清除标记
                </button>
              </div>
            </div>

            {permissionNotice && (
              <div style={{ marginTop: 8, fontSize: 12.5, color: '#9c6720', background: '#fbf4e4', padding: '7px 12px', borderRadius: 8 }}>
                {permissionNotice}
              </div>
            )}

            {/* Non-macOS preview simulator bar so user can test alerts right away */}
            {!isTauriRuntime() && (
              <div
                style={{
                  marginTop: 10,
                  padding: '9px 12px',
                  borderRadius: 10,
                  background: '#faf6ec',
                  border: '1px dashed #d5b884',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  flexWrap: 'wrap',
                }}
              >
                <span style={{ fontSize: 12, fontWeight: 600, color: '#8b5b21', marginRight: 4 }}>预览模拟切屏：</span>
                {SIMULATOR_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    className={`btn btn-pill ${simulatorPresetId === p.id ? 'active' : ''}`}
                    style={{ minHeight: 26, fontSize: 12, padding: '2px 10px' }}
                    onClick={() => setSimulatorPresetId(p.id)}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            )}

            {/* Live gear report bar */}
            <div
              style={{
                marginTop: 12,
                padding: '10px 14px',
                borderRadius: 10,
                background: '#f5f8fa',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: 8,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
                <span style={{ color: '#245370', fontWeight: 600 }}>
                  本轮已积攒 {liveReport?.total ?? 0} 枚齿轮
                </span>
                <span className="hint-text">
                  专注品质 {liveReport?.score ?? 100} 分 · 工作 {formatHMS(liveReport?.studySeconds ?? 0)} · 分心{' '}
                  {formatHMS(liveReport?.offSeconds ?? 0)}
                </span>
              </div>
              <span className="hint-text" style={{ fontSize: 12 }}>
                最长连续 {formatHMS(liveReport?.streak ?? 0)}
              </span>
            </div>

            {/* Action buttons */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginTop: 14,
                paddingTop: 12,
                borderTop: '1px solid var(--line)',
                flexWrap: 'wrap',
                gap: 10,
              }}
            >
              <select
                className="select"
                style={{ width: 132 }}
                value={data.settings.alertMode}
                onChange={(e) => updateSettings({ alertMode: e.target.value as AlertMode })}
              >
                <option value="voice">语音提醒</option>
                <option value="text">仅文字</option>
                <option value="silent">静默校准</option>
              </select>
              <div style={{ display: 'flex', gap: 8 }}>
                <button className="btn btn-link" onClick={endFocusToReview}>
                  <StopCircle size={15} /> 结束本轮
                </button>
                <button className="btn" onClick={startBreak} disabled={phase === 'break'}>
                  <Coffee size={15} /> 休息 5 分钟
                </button>
                <button className="btn btn-primary" style={{ minHeight: 38, padding: '6px 20px' }} onClick={togglePause}>
                  {phase === 'focus' ? (
                    <>
                      <Pause size={15} /> 暂停
                    </>
                  ) : (
                    <>
                      <Play size={15} /> 继续
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Bottom 2-column summary cards matching MainWindow.xaml */}
      <div className="home-bottom-grid">
        <div className="panel" style={{ padding: '16px 20px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <h3 className="panel-heading">今日工单</h3>
            <button className="btn btn-link" style={{ fontSize: 13 }} onClick={() => setNav('board')}>
              查看清单 ›
            </button>
          </div>
          <div style={{ margin: '8px 0 4px', display: 'flex', alignItems: 'baseline', gap: 12 }}>
            <button
              className="btn btn-link"
              style={{ padding: 0, fontSize: 14, color: '#245370', fontWeight: 600 }}
              onClick={() => setNav('analysis')}
            >
              已完成 {doneTodayCount} / {todayTasks.length} 项 · 今日专注 {formatHMS(todayFocusSeconds)}
            </button>
          </div>
          {nextPendingTask ? (
            <button
              className="btn btn-link"
              style={{ padding: '2px 0', justifyContent: 'flex-start', color: '#34766a', fontSize: 13.5 }}
              onClick={() => startFocus(nextPendingTask.id, nextPendingTask.title)}
            >
              ▶ 下一项：{nextPendingTask.title}（估 {nextPendingTask.estimateMinutes} 分）
            </button>
          ) : (
            <span className="hint-text">今日工单已全部完成，去机械城看看吧！</span>
          )}
        </div>

        <div className="city-mini-card" onClick={() => setNav('city')} role="button" tabIndex={0}>
          <img src={manualCover} alt="" className="city-mini-bg" />
          <div style={{ position: 'relative', zIndex: 2 }}>
            <div style={{ fontSize: 16, fontWeight: 600, color: '#fff2d6' }}>
              {nextCityNode ? `下一座工程 · ${nextCityNode.name}` : '发条机械城 · 全域竣工'}
            </div>
            <div style={{ fontSize: 13, color: '#f7d8a6', margin: '6px 0 8px' }}>
              可用齿轮 {data.city.gears} 枚 · 已建 {builtNodeCount}/{data.city.nodes.length} 座设施
              {nextCityNode ? `（还需 ${Math.max(0, nextCityNode.cost - data.city.gears)} 枚）` : ''}
            </div>
            <div style={{ width: 190, height: 4, background: 'rgba(255,255,255,0.2)', borderRadius: 2, overflow: 'hidden' }}>
              <div style={{ width: `${cityProgress * 100}%`, height: '100%', background: '#e7b76f' }} />
            </div>
            <div style={{ marginTop: 10, fontSize: 13, color: '#d1eae7' }}>进入 3D 机械城 ›</div>
          </div>
        </div>
      </div>
    </div>
  );
};

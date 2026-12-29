import React, { useState } from 'react';
import { Cog, Volume2 } from 'lucide-react';
import { voicePlayer } from '../engine/voicePlayer';
import { formatHMS, useApp } from '../store/appStore';

export const ReviewPage: React.FC = () => {
  const {
    data,
    phase,
    goal,
    selectedTaskId,
    liveReport,
    roundEvents,
    saveReviewedRound,
    setNav,
  } = useApp();

  const [note, setNote] = useState('');
  const [missed, setMissed] = useState(0);
  const [completeTask, setCompleteTask] = useState(false);
  const [addQuickGoal, setAddQuickGoal] = useState(!selectedTaskId);
  const [saveSummary, setSaveSummary] = useState(data.settings.rememberSummary);

  const isReviewing = phase === 'review' && liveReport;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {isReviewing ? (
        <div className="panel">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <h2 className="panel-heading">本轮专注复盘</h2>
            <button className="btn btn-link" onClick={() => setNav('home')}>
              回到自习
            </button>
          </div>

          <div style={{ fontSize: 17, color: '#245370', fontWeight: 600, marginTop: 6 }}>{goal}</div>
          <div className="hint-text" style={{ marginTop: 6 }}>
            本轮计时 {formatHMS(liveReport.seconds)} · 有效工作 {formatHMS(liveReport.studySeconds)} · 提醒 {liveReport.alerts} 次
          </div>

          {/* Receipt Banner */}
          <div
            style={{
              marginTop: 14,
              background: '#f9f1e1',
              borderRadius: 12,
              padding: '13px 16px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              flexWrap: 'wrap',
            }}
          >
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#805222', fontWeight: 700, fontSize: 16 }}>
                <Cog size={18} /> 本轮预计入账 +{liveReport.total + (completeTask ? 5 : 0)} 枚齿轮
              </div>
              <div style={{ color: '#594d3c', fontSize: 13, marginTop: 4 }}>{liveReport.tip}</div>
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              <button className="btn btn-link" onClick={() => voicePlayer.speakScene('build', true)}>
                <Volume2 size={14} /> 听竣工留言
              </button>
              <button className="btn btn-link" onClick={() => setNav('city')}>
                去机械城 ›
              </button>
            </div>
          </div>

          {/* Score + Breakdown */}
          <div style={{ display: 'grid', gridTemplateColumns: '120px 1fr', gap: 18, marginTop: 16, alignItems: 'center' }}>
            <div style={{ background: '#eff6f6', borderRadius: 12, padding: '12px 10px', textAlign: 'center' }}>
              <div style={{ fontSize: 12.5, color: '#386562' }}>专注品质</div>
              <div style={{ fontSize: 32, fontWeight: 700, color: '#166b63' }}>{liveReport.score}</div>
              <div style={{ fontSize: 11.5, color: '#466e6b' }}>覆盖 {liveReport.coverage}%</div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
              <div style={{ fontWeight: 600, color: '#1a3044' }}>
                基础 {liveReport.base} + 品质加成 {liveReport.qualityBonus} + 难度与步骤 {liveReport.difficultyBonus}
                {completeTask ? ' + 验收完成 5' : ''}
              </div>
              <div className="hint-text">最长连续专注 {formatHMS(liveReport.streak)} · 分心 {formatHMS(liveReport.offSeconds)} · 长空闲 {formatHMS(liveReport.idleSeconds)}</div>
            </div>
          </div>

          {/* Round events */}
          {roundEvents.length > 0 && (
            <div style={{ marginTop: 14 }}>
              <div style={{ fontSize: 13, fontWeight: 600, color: '#1a3044', marginBottom: 6 }}>本轮提醒记录</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 160, overflowY: 'auto' }}>
                {roundEvents.map((ev) => (
                  <div
                    key={ev.id}
                    style={{
                      background: '#f6f8fa',
                      borderRadius: 8,
                      padding: '7px 10px',
                      fontSize: 12.5,
                      display: 'flex',
                      justifyContent: 'space-between',
                      gap: 8,
                    }}
                  >
                    <span>
                      <strong>{ev.time}</strong> · {ev.appName}（{ev.detail}）
                    </span>
                    <span className="hint-text">「{ev.line}」</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Missed distractions */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 14 }}>
            <span className="hint-text">有几次走神没被发现？</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <button className="btn" style={{ minHeight: 30, padding: '2px 12px' }} onClick={() => setMissed((m) => Math.max(0, m - 1))}>
                −
              </button>
              <span style={{ minWidth: 28, textAlign: 'center', fontWeight: 600 }}>{missed}</span>
              <button className="btn" style={{ minHeight: 30, padding: '2px 12px' }} onClick={() => setMissed((m) => m + 1)}>
                ＋
              </button>
            </div>
          </div>

          {/* Save options */}
          <div style={{ marginTop: 16, paddingTop: 14, borderTop: '1px solid var(--line)' }}>
            <div style={{ fontWeight: 600, marginBottom: 8 }}>下次从哪里继续？</div>
            <input
              className="input"
              style={{ width: '100%' }}
              maxLength={120}
              placeholder="写一句下一步便签，方便下轮直接接上思路..."
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 14, flexWrap: 'wrap', gap: 10 }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 7, fontSize: 13 }}>
                {!selectedTaskId && (
                  <label style={{ display: 'flex', alignItems: 'center', gap: 7, cursor: 'pointer' }}>
                    <input type="checkbox" checked={addQuickGoal} onChange={(e) => setAddQuickGoal(e.target.checked)} />
                    将临时目标加入今日任务清单
                  </label>
                )}
                <label style={{ display: 'flex', alignItems: 'center', gap: 7, cursor: 'pointer', fontWeight: 600, color: '#245370' }}>
                  <input type="checkbox" checked={completeTask} onChange={(e) => setCompleteTask(e.target.checked)} />
                  标记整项任务完成（另领 +5 枚验收齿轮）
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: 7, cursor: 'pointer', color: '#647589' }}>
                  <input type="checkbox" checked={saveSummary} onChange={(e) => setSaveSummary(e.target.checked)} />
                  另外保存提醒统计和便签（最多保留 30 轮）
                </label>
              </div>
              <button
                className="btn btn-primary"
                style={{ minWidth: 140 }}
                onClick={() =>
                  saveReviewedRound({
                    note,
                    completeTask,
                    addQuickGoal,
                    saveSummary,
                    missed,
                  })
                }
              >
                保存本轮
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="panel" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <h2 className="panel-heading">复盘记录</h2>
            <div className="hint-text" style={{ marginTop: 4 }}>
              每轮专注结束时会自动进入复盘结算页；下方保留最近 30 轮复盘汇总。
            </div>
          </div>
          <button className="btn btn-primary" style={{ minHeight: 36 }} onClick={() => setNav('home')}>
            回到自习
          </button>
        </div>
      )}

      {/* History List */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {data.sessions.map((s) => (
          <div key={s.id} className="panel" style={{ padding: '14px 18px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <div>
                <strong style={{ fontSize: 15, color: '#1a3044' }}>{s.goal}</strong>
                <span className="hint-text" style={{ marginLeft: 10, fontSize: 12.5 }}>
                  {s.date} · {s.startTime}–{s.endTime}
                </span>
              </div>
              <div style={{ display: 'flex', gap: 12, alignItems: 'center', fontSize: 13 }}>
                <span style={{ color: '#166b63', fontWeight: 600 }}>品质 {s.report.score} 分</span>
                <span style={{ color: '#986628', fontWeight: 600 }}>+{s.report.total} 齿轮</span>
              </div>
            </div>
            {s.note && (
              <div className="hint-text" style={{ marginTop: 6 }}>
                下一步便签：{s.note}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

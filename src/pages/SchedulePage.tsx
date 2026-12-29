import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus, Trash2 } from 'lucide-react';
import { formatHM, formatHMS, todayStr, useApp, type ScheduleBlock } from '../store/appStore';

const HOURS = Array.from({ length: 16 }, (_, i) => i + 8); // 08:00 - 23:00
const PALETTE = ['#3b6ea5', '#2b8a78', '#b97b32', '#7c569e', '#c04b4b', '#4d823b', '#2f8fa4', '#b85386'];

function getWeekDates(anchor: Date): { dateStr: string; label: string; dayNum: number; isToday: boolean }[] {
  const day = anchor.getDay();
  const diffToMon = (day === 0 ? -6 : 1) - day;
  const monday = new Date(anchor);
  monday.setDate(anchor.getDate() + diffToMon);
  const weekNames = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];
  const today = todayStr();
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    const ds = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    return { dateStr: ds, label: weekNames[i], dayNum: d.getDate(), isToday: ds === today };
  });
}

export const SchedulePage: React.FC = () => {
  const { data, addScheduleBlock, deleteScheduleBlock } = useApp();
  const [anchorDate, setAnchorDate] = useState(() => new Date());
  const [visibleGroups, setVisibleGroups] = useState<Record<string, boolean>>({});
  const [showPlan, setShowPlan] = useState(true);
  const [showFocus, setShowFocus] = useState(true);

  // Floating create/edit dialog
  const [modalOpen, setModalOpen] = useState(false);
  const [draftDate, setDraftDate] = useState(todayStr());
  const [draftTitle, setDraftTitle] = useState('');
  const [draftStart, setDraftStart] = useState('14:00');
  const [draftEnd, setDraftEnd] = useState('15:00');
  const [draftKind, setDraftKind] = useState<'plan' | 'focus'>('plan');
  const [draftTaskId, setDraftTaskId] = useState('');
  const [draftColor, setDraftColor] = useState(PALETTE[0]);

  const week = useMemo(() => getWeekDates(anchorDate), [anchorDate]);

  const isGroupVisible = (gid?: string) => {
    if (!gid) return true;
    return visibleGroups[gid] !== false;
  };

  const openQuickCreate = (dateStr: string, hour: number, kind: 'plan' | 'focus' = 'plan') => {
    setDraftDate(dateStr);
    setDraftStart(`${String(hour).padStart(2, '0')}:00`);
    setDraftEnd(`${String(Math.min(23, hour + 1)).padStart(2, '0')}:00`);
    setDraftKind(kind);
    setDraftTitle('');
    setDraftTaskId('');
    setDraftColor(PALETTE[0]);
    setModalOpen(true);
  };

  const parseHM = (val: string) => {
    const [h, m] = val.split(':').map(Number);
    return (h || 0) * 60 + (m || 0);
  };

  const saveDraft = () => {
    const startMin = parseHM(draftStart);
    const endMin = Math.max(startMin + 10, parseHM(draftEnd));
    const task = data.tasks.find((t) => t.id === draftTaskId);
    const title = draftTitle.trim() || task?.title || (draftKind === 'focus' ? '补记专注' : '日程安排');
    addScheduleBlock({
      title,
      date: draftDate,
      startMinute: startMin,
      endMinute: Math.min(1439, endMin),
      kind: draftKind,
      taskId: task?.id,
      groupId: task?.groupId,
      color: draftColor,
      seconds: draftKind === 'focus' ? (endMin - startMin) * 60 : undefined,
    });
    setModalOpen(false);
  };

  const todayFocusSec = data.schedule
    .filter((b) => b.date === todayStr() && b.kind === 'focus')
    .reduce((s, b) => s + (b.seconds || (b.endMinute - b.startMinute) * 60), 0);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12, height: '100%' }}>
      {/* Top Bar */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <h1 style={{ margin: 0, fontSize: 22, color: '#1a3044' }}>日程</h1>
          <button className="btn" style={{ minHeight: 32, padding: '4px 12px' }} onClick={() => setAnchorDate(new Date())}>
            今天
          </button>
          <button
            className="btn"
            style={{ minHeight: 32, padding: '4px 8px' }}
            onClick={() => {
              const d = new Date(anchorDate);
              d.setDate(d.getDate() - 7);
              setAnchorDate(d);
            }}
          >
            <ChevronLeft size={15} />
          </button>
          <button
            className="btn"
            style={{ minHeight: 32, padding: '4px 8px' }}
            onClick={() => {
              const d = new Date(anchorDate);
              d.setDate(d.getDate() + 7);
              setAnchorDate(d);
            }}
          >
            <ChevronRight size={15} />
          </button>
          <span style={{ fontWeight: 600, color: '#245370' }}>
            {week[0].dateStr} — {week[6].dateStr}
          </span>
        </div>

        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn" onClick={() => openQuickCreate(todayStr(), new Date().getHours(), 'focus')}>
            补记专注
          </button>
          <button className="btn btn-primary" style={{ minHeight: 36, padding: '6px 16px' }} onClick={() => openQuickCreate(todayStr(), 14, 'plan')}>
            <Plus size={15} /> 新建日程
          </button>
        </div>
      </div>

      {/* Main Split: Left Sidebar Filters + Right Weekly Timeline */}
      <div style={{ display: 'grid', gridTemplateColumns: '210px 1fr', gap: 14, alignItems: 'start' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="panel" style={{ padding: 14 }}>
            <div style={{ fontWeight: 600, color: '#1a3044', marginBottom: 10 }}>任务分组</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {data.groups.map((g) => (
                <label key={g.id} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={isGroupVisible(g.id)}
                    onChange={(e) => setVisibleGroups((prev) => ({ ...prev, [g.id]: e.target.checked }))}
                  />
                  <span style={{ width: 9, height: 9, borderRadius: 3, background: g.color }} />
                  <span>{g.name}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="panel" style={{ padding: 14 }}>
            <div style={{ fontWeight: 600, color: '#1a3044', marginBottom: 8 }}>显示类型</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 7, fontSize: 13 }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                <input type="checkbox" checked={showPlan} onChange={(e) => setShowPlan(e.target.checked)} />
                计划日程（虚线边框）
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                <input type="checkbox" checked={showFocus} onChange={(e) => setShowFocus(e.target.checked)} />
                实际专注记录（实色）
              </label>
            </div>
            <div style={{ marginTop: 12, paddingTop: 10, borderTop: '1px solid var(--line)', fontSize: 12.5, color: '#2b8a78', fontWeight: 600 }}>
              今日专注：{formatHMS(todayFocusSec)}
            </div>
          </div>
        </div>

        {/* Week Timeline Grid */}
        <div className="panel" style={{ padding: 0, overflow: 'hidden' }}>
          {/* Week header */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '58px repeat(7, 1fr)',
              borderBottom: '1px solid var(--line)',
              background: '#f8fafc',
            }}
          >
            <div style={{ padding: '10px 6px', fontSize: 12, color: '#7c8d9e', textAlign: 'center' }}>时段</div>
            {week.map((d) => {
              const dayFocus = data.schedule
                .filter((b) => b.date === d.dateStr && b.kind === 'focus')
                .reduce((s, b) => s + (b.seconds || (b.endMinute - b.startMinute) * 60), 0);
              return (
                <div
                  key={d.dateStr}
                  style={{
                    padding: '8px 4px',
                    textAlign: 'center',
                    borderLeft: '1px solid #edf2f6',
                    background: d.isToday ? '#edf4f9' : 'transparent',
                  }}
                >
                  <div style={{ fontSize: 12, color: d.isToday ? '#245370' : '#647589', fontWeight: d.isToday ? 700 : 500 }}>
                    {d.label}{' '}
                    <span
                      style={{
                        display: 'inline-block',
                        minWidth: 22,
                        height: 22,
                        lineHeight: '22px',
                        borderRadius: '50%',
                        background: d.isToday ? '#245370' : 'transparent',
                        color: d.isToday ? '#fff' : 'inherit',
                      }}
                    >
                      {d.dayNum}
                    </span>
                  </div>
                  <div style={{ fontSize: 11, color: '#2b8a78', marginTop: 2 }}>
                    {dayFocus > 0 ? `专注 ${Math.round(dayFocus / 60)}分` : '—'}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Scrollable hourly grid */}
          <div style={{ maxHeight: 560, overflowY: 'auto', position: 'relative' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '58px repeat(7, 1fr)', position: 'relative' }}>
              {/* Hour labels */}
              <div>
                {HOURS.map((h) => (
                  <div
                    key={h}
                    style={{
                      height: 48,
                      borderBottom: '1px solid #f0f4f7',
                      fontSize: 11.5,
                      color: '#8294a5',
                      textAlign: 'right',
                      paddingRight: 8,
                      paddingTop: 3,
                    }}
                  >
                    {String(h).padStart(2, '0')}:00
                  </div>
                ))}
              </div>

              {/* 7 Day columns */}
              {week.map((d) => {
                const dayBlocks = data.schedule.filter((b) => {
                  if (b.date !== d.dateStr) return false;
                  if (b.kind === 'plan' && !showPlan) return false;
                  if (b.kind === 'focus' && !showFocus) return false;
                  return isGroupVisible(b.groupId);
                });
                return (
                  <div
                    key={d.dateStr}
                    style={{
                      position: 'relative',
                      borderLeft: '1px solid #edf2f6',
                      background: d.isToday ? 'rgba(237, 244, 249, 0.35)' : 'transparent',
                    }}
                  >
                    {HOURS.map((h) => (
                      <div
                        key={h}
                        style={{ height: 48, borderBottom: '1px solid #f0f4f7', cursor: 'pointer' }}
                        onClick={() => openQuickCreate(d.dateStr, h, 'plan')}
                        title={`点击在 ${d.dateStr} ${String(h).padStart(2, '0')}:00 新建日程`}
                      />
                    ))}

                    {dayBlocks.map((b: ScheduleBlock) => {
                      const topPx = Math.max(0, ((b.startMinute - 480) / 60) * 48);
                      const heightPx = Math.max(24, ((b.endMinute - b.startMinute) / 60) * 48);
                      return (
                        <div
                          key={b.id}
                          style={{
                            position: 'absolute',
                            left: 3,
                            right: 3,
                            top: topPx,
                            height: heightPx,
                            background: b.kind === 'focus' ? `${b.color}22` : '#ffffff',
                            border: b.kind === 'focus' ? `1.5px solid ${b.color}` : `1.5px dashed ${b.color}`,
                            borderRadius: 7,
                            padding: '3px 6px',
                            overflow: 'hidden',
                            fontSize: 11.5,
                            color: '#1a3044',
                            zIndex: 2,
                          }}
                          title={`${b.title} (${formatHM(b.startMinute)}–${formatHM(b.endMinute)})`}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 2 }}>
                            <strong style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {b.kind === 'focus' ? '✓ ' : ''}
                              {b.title}
                            </strong>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                deleteScheduleBlock(b.id);
                              }}
                              style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', color: '#8a9bae', flexShrink: 0 }}
                              title="删除此条记录"
                            >
                              <Trash2 size={11} />
                            </button>
                          </div>
                          <div style={{ fontSize: 10.5, color: '#5c7084' }}>
                            {formatHM(b.startMinute)}–{formatHM(b.endMinute)}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Floating Create Schedule Dialog matching 日程浮窗.png */}
      {modalOpen && (
        <div className="modal-backdrop" onClick={() => setModalOpen(false)}>
          <div className="modal-card" style={{ maxWidth: 440, padding: 20 }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <strong style={{ fontSize: 15, color: '#245370' }}>
                {draftKind === 'focus' ? '补记专注时段' : '新建日程'} · {draftDate}
              </strong>
              <select className="select" style={{ height: 30, fontSize: 12.5 }} value={draftKind} onChange={(e) => setDraftKind(e.target.value as 'plan' | 'focus')}>
                <option value="plan">计划日程</option>
                <option value="focus">补记专注</option>
              </select>
            </div>
            <input
              className="input"
              style={{ width: '100%', marginBottom: 10 }}
              placeholder="输入日程标题，例如：齿轮传动方案评审"
              value={draftTitle}
              autoFocus
              onChange={(e) => setDraftTitle(e.target.value)}
            />
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8, marginBottom: 10 }}>
              <input type="date" className="input" value={draftDate} onChange={(e) => setDraftDate(e.target.value)} />
              <input type="time" className="input" value={draftStart} onChange={(e) => setDraftStart(e.target.value)} />
              <input type="time" className="input" value={draftEnd} onChange={(e) => setDraftEnd(e.target.value)} />
            </div>
            <select
              className="select"
              style={{ width: '100%', marginBottom: 12 }}
              value={draftTaskId}
              onChange={(e) => {
                setDraftTaskId(e.target.value);
                const t = data.tasks.find((x) => x.id === e.target.value);
                if (t && !draftTitle) setDraftTitle(t.title);
              }}
            >
              <option value="">关联任务清单（可选）</option>
              {data.tasks.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
            </select>
            <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
              {PALETTE.map((c) => (
                <button
                  key={c}
                  onClick={() => setDraftColor(c)}
                  style={{
                    width: 24,
                    height: 24,
                    borderRadius: '50%',
                    background: c,
                    border: draftColor === c ? '3px solid #18334c' : '2px solid transparent',
                    cursor: 'pointer',
                  }}
                />
              ))}
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button className="btn" onClick={() => setModalOpen(false)}>
                取消
              </button>
              <button className="btn btn-primary" style={{ minHeight: 36 }} onClick={saveDraft}>
                保存
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

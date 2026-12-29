import React, { useMemo, useState } from 'react';
import { formatHM, formatHMS, todayStr, useApp } from '../store/appStore';

const DONUT_COLORS = ['#245370', '#2b8a78', '#b97b32', '#7c569e', '#4c8ca8', '#c05c4b'];

export const AnalysisPage: React.FC = () => {
  const { data, setNav } = useApp();
  const [selectedDate, setSelectedDate] = useState(todayStr());

  const dayFocusBlocks = useMemo(
    () => data.schedule.filter((b) => b.date === selectedDate && b.kind === 'focus'),
    [data.schedule, selectedDate]
  );

  const dayTotalSec = dayFocusBlocks.reduce((s, b) => s + (b.seconds || (b.endMinute - b.startMinute) * 60), 0);
  const longestBlockSec = dayFocusBlocks.reduce(
    (max, b) => Math.max(max, b.seconds || (b.endMinute - b.startMinute) * 60),
    0
  );

  const dayTasks = data.tasks.filter((t) => t.date === selectedDate);
  const dayDone = dayTasks.filter((t) => t.done).length;

  // 7-day trend ending at selectedDate
  const trend = useMemo(() => {
    const base = new Date(selectedDate + 'T00:00:00');
    return Array.from({ length: 7 }, (_, idx) => {
      const d = new Date(base);
      d.setDate(base.getDate() - (6 - idx));
      const ds = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const secs = data.schedule
        .filter((b) => b.date === ds && b.kind === 'focus')
        .reduce((s, b) => s + (b.seconds || (b.endMinute - b.startMinute) * 60), 0);
      return {
        date: ds,
        label: idx === 6 ? '今日' : `${d.getMonth() + 1}/${d.getDate()}`,
        minutes: Math.round(secs / 60),
        seconds: secs,
        isToday: idx === 6,
      };
    });
  }, [data.schedule, selectedDate]);

  const weekTotalSec = trend.reduce((s, d) => s + d.seconds, 0);
  const maxTrendMin = Math.max(30, ...trend.map((d) => d.minutes));

  // Breakdown by title
  const breakdown = useMemo(() => {
    const map = new Map<string, number>();
    for (const b of dayFocusBlocks) {
      const sec = b.seconds || (b.endMinute - b.startMinute) * 60;
      map.set(b.title, (map.get(b.title) || 0) + sec);
    }
    return Array.from(map.entries())
      .map(([title, seconds], idx) => ({
        title,
        seconds,
        pct: dayTotalSec > 0 ? Math.round((seconds / dayTotalSec) * 1000) / 10 : 0,
        color: DONUT_COLORS[idx % DONUT_COLORS.length],
      }))
      .sort((a, b) => b.seconds - a.seconds);
  }, [dayFocusBlocks, dayTotalSec]);

  // SVG Donut arcs
  const radius = 64;
  const circumference = 2 * Math.PI * radius;
  let cumulative = 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <h1 style={{ margin: 0, fontSize: 22, color: '#1a3044' }}>专注分析</h1>
          <button className="btn" style={{ minHeight: 32, padding: '4px 12px' }} onClick={() => setSelectedDate(todayStr())}>
            今天
          </button>
          <input
            type="date"
            className="input"
            style={{ height: 32, fontSize: 13 }}
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
          />
        </div>
        <button className="btn btn-primary" style={{ minHeight: 36, padding: '6px 16px' }} onClick={() => setNav('schedule')}>
          查看日程 ›
        </button>
      </div>

      {/* 4 KPI Cards matching 分析.png */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12 }}>
        <div className="panel" style={{ padding: '16px 18px' }}>
          <div className="hint-text">实际专注</div>
          <div style={{ fontSize: 28, fontWeight: 700, color: '#245370', margin: '6px 0 4px', fontVariantNumeric: 'tabular-nums' }}>
            {formatHMS(dayTotalSec)}
          </div>
          <div className="hint-text" style={{ fontSize: 12 }}>
            共 {dayFocusBlocks.length} 段专注记录
          </div>
        </div>
        <div className="panel" style={{ padding: '16px 18px' }}>
          <div className="hint-text">任务完成</div>
          <div style={{ fontSize: 28, fontWeight: 700, color: '#2b8a78', margin: '6px 0 4px' }}>
            {dayDone} / {dayTasks.length}
          </div>
          <div className="hint-text" style={{ fontSize: 12 }}>
            当日清单 · 累计齿轮 {data.city.totalEarnedGears}
          </div>
        </div>
        <div className="panel" style={{ padding: '16px 18px' }}>
          <div className="hint-text">最长连续专注</div>
          <div style={{ fontSize: 28, fontWeight: 700, color: '#986628', margin: '6px 0 4px', fontVariantNumeric: 'tabular-nums' }}>
            {formatHMS(longestBlockSec)}
          </div>
          <div className="hint-text" style={{ fontSize: 12 }}>
            均值 {dayFocusBlocks.length ? formatHMS(Math.round(dayTotalSec / dayFocusBlocks.length)) : '00:00'}
          </div>
        </div>
        <div className="panel" style={{ padding: '16px 18px' }}>
          <div className="hint-text">近七日专注</div>
          <div style={{ fontSize: 28, fontWeight: 700, color: '#5c4b7d', margin: '6px 0 4px', fontVariantNumeric: 'tabular-nums' }}>
            {formatHMS(weekTotalSec)}
          </div>
          <div className="hint-text" style={{ fontSize: 12 }}>
            日均 {formatHMS(Math.round(weekTotalSec / 7))}
          </div>
        </div>
      </div>

      {/* Middle Charts Row */}
      <div style={{ display: 'grid', gridTemplateColumns: '1.15fr 0.85fr', gap: 14 }}>
        {/* Donut Chart */}
        <div className="panel">
          <h3 className="panel-heading" style={{ marginBottom: 14 }}>
            任务用时占比
          </h3>
          {breakdown.length === 0 ? (
            <div className="hint-text" style={{ padding: 36, textAlign: 'center' }}>
              所选日期暂无专注记录，开始一轮自习后将自动汇总。
            </div>
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', gap: 24, flexWrap: 'wrap' }}>
              <svg width={170} height={170} viewBox="0 0 170 170">
                <circle cx={85} cy={85} r={radius} fill="none" stroke="#e9eff4" strokeWidth={22} />
                {breakdown.map((item) => {
                  const frac = dayTotalSec > 0 ? item.seconds / dayTotalSec : 0;
                  const dash = frac * circumference;
                  const offset = -cumulative * circumference;
                  cumulative += frac;
                  return (
                    <circle
                      key={item.title}
                      cx={85}
                      cy={85}
                      r={radius}
                      fill="none"
                      stroke={item.color}
                      strokeWidth={22}
                      strokeDasharray={`${Math.max(0, dash - 2)} ${circumference}`}
                      strokeDashoffset={offset}
                      transform="rotate(-90 85 85)"
                    />
                  );
                })}
                <text x={85} y={82} textAnchor="middle" fontSize={16} fontWeight={700} fill="#1a3044">
                  {formatHMS(dayTotalSec)}
                </text>
                <text x={85} y={102} textAnchor="middle" fontSize={11.5} fill="#647589">
                  {breakdown.length} 项专注
                </text>
              </svg>

              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 9, minWidth: 200 }}>
                {breakdown.map((item) => (
                  <div key={item.title} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 13 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                      <span style={{ width: 9, height: 9, borderRadius: '50%', background: item.color, flexShrink: 0 }} />
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.title}</span>
                    </div>
                    <div style={{ display: 'flex', gap: 12, flexShrink: 0, fontVariantNumeric: 'tabular-nums' }}>
                      <strong>{formatHMS(item.seconds)}</strong>
                      <span className="hint-text" style={{ width: 42, textAlign: 'right' }}>
                        {item.pct}%
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* 7-Day Bar Chart */}
        <div className="panel">
          <h3 className="panel-heading" style={{ marginBottom: 14 }}>
            七日趋势 / 分钟
          </h3>
          <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', height: 174, paddingTop: 18, gap: 8 }}>
            {trend.map((d) => {
              const barH = Math.max(6, Math.round((d.minutes / maxTrendMin) * 124));
              return (
                <div key={d.date} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 5 }}>
                  <span style={{ fontSize: 11.5, color: d.isToday ? '#986628' : '#647589', fontWeight: d.isToday ? 700 : 500 }}>
                    {d.minutes}
                  </span>
                  <div
                    style={{
                      width: 24,
                      height: barH,
                      borderRadius: '6px 6px 2px 2px',
                      background: d.isToday ? '#b97b32' : '#6b9e9a',
                      transition: 'height 0.25s',
                    }}
                  />
                  <span style={{ fontSize: 11.5, color: d.isToday ? '#986628' : '#7b8d9e', fontWeight: d.isToday ? 600 : 400 }}>
                    {d.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Focus Detail Table */}
      <div className="panel">
        <h3 className="panel-heading" style={{ marginBottom: 12 }}>
          专注明细
        </h3>
        {dayFocusBlocks.length === 0 ? (
          <div className="hint-text">当日暂无明细记录。</div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {dayFocusBlocks.map((b) => (
              <div
                key={b.id}
                style={{
                  display: 'grid',
                  gridTemplateColumns: '64px 130px 1fr 90px',
                  alignItems: 'center',
                  padding: '9px 12px',
                  borderRadius: 9,
                  background: '#f7f9fb',
                  fontSize: 13.5,
                }}
              >
                <span style={{ color: '#986628', fontWeight: 600, fontSize: 12 }}>专注</span>
                <span style={{ color: '#647589', fontVariantNumeric: 'tabular-nums' }}>
                  {formatHM(b.startMinute)} — {formatHM(b.endMinute)}
                </span>
                <strong style={{ color: '#1a3044' }}>{b.title}</strong>
                <span style={{ textAlign: 'right', fontWeight: 600, color: '#245370', fontVariantNumeric: 'tabular-nums' }}>
                  {formatHMS(b.seconds || (b.endMinute - b.startMinute) * 60)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

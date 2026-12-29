import React, { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { useApp } from '../store/appStore';

export const ReportsPage: React.FC = () => {
  const { setNav, recentSite, activePasses, addStudyPass, removeStudyPass } = useApp();
  const [domain, setDomain] = useState('');
  const [duration, setDuration] = useState<'10' | '25' | 'round'>('25');
  const [purpose, setPurpose] = useState('');
  const [msg, setMsg] = useState('');

  const submitPass = () => {
    const mins = duration === 'round' ? null : Number(duration);
    const ok = addStudyPass(domain, mins, purpose);
    if (!ok) {
      setMsg('请输入合法的网站域名或链接，例如 bilibili.com');
      return;
    }
    setMsg(`已临时放行 ${domain.trim()}（${duration === 'round' ? '到本轮结束' : duration + ' 分钟'}）`);
    setDomain('');
    setPurpose('');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div className="panel">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2 className="panel-heading">学习报备</h2>
          <button className="btn btn-link" onClick={() => setNav('home')}>
            返回自习
          </button>
        </div>
        <p className="hint-text" style={{ margin: '6px 0 14px' }}>
          为本轮查资料临时放行网站及其子域名，不会改动永久黑白名单。
        </p>

        <div
          style={{
            background: '#f0f5f7',
            borderRadius: 10,
            padding: '11px 14px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 10,
            flexWrap: 'wrap',
          }}
        >
          <div>
            <div style={{ fontWeight: 600, color: '#245370' }}>快速填入常用资料站</div>
            <div className="hint-text" style={{ fontSize: 12.5 }}>
              最近识别网站：{recentSite || '暂无记录'}
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            {recentSite && (
              <button className="btn" style={{ minHeight: 32 }} onClick={() => setDomain(recentSite)}>
                填入最近网站
              </button>
            )}
            <button className="btn" style={{ minHeight: 32 }} onClick={() => setDomain('bilibili.com')}>
              填入 B 站
            </button>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 180px', gap: 12, marginTop: 14 }}>
          <div>
            <div style={{ fontSize: 13, marginBottom: 6 }}>网站域名或链接</div>
            <input
              className="input"
              style={{ width: '100%' }}
              placeholder="例如：bilibili.com 或 youtube.com"
              value={domain}
              onChange={(e) => setDomain(e.target.value)}
            />
          </div>
          <div>
            <div style={{ fontSize: 13, marginBottom: 6 }}>放行时长</div>
            <select className="select" style={{ width: '100%', height: 38 }} value={duration} onChange={(e) => setDuration(e.target.value as '10' | '25' | 'round')}>
              <option value="10">10 分钟</option>
              <option value="25">25 分钟</option>
              <option value="round">到本轮结束</option>
            </select>
          </div>
        </div>

        <div style={{ marginTop: 12 }}>
          <div style={{ fontSize: 13, marginBottom: 6 }}>学习用途（选填）</div>
          <input
            className="input"
            style={{ width: '100%' }}
            placeholder="例如：查 Three.js 材质教程 / 看线性代数网课"
            value={purpose}
            onChange={(e) => setPurpose(e.target.value)}
          />
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 16 }}>
          <span className="hint-text" style={{ color: '#2b7a6b' }}>
            {msg}
          </span>
          <button className="btn btn-primary" style={{ minHeight: 38 }} onClick={submitPass}>
            确认报备
          </button>
        </div>
      </div>

      <div className="panel">
        <h3 className="panel-heading" style={{ marginBottom: 10 }}>
          本轮生效中的放行（{activePasses.length}）
        </h3>
        {activePasses.length === 0 ? (
          <div className="hint-text">当前还没有临时放行记录。</div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {activePasses.map((p) => (
              <div
                key={p.id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '9px 12px',
                  borderRadius: 9,
                  background: '#f6f8fa',
                }}
              >
                <div>
                  <strong style={{ color: '#245370' }}>{p.domain}</strong>
                  <span className="hint-text" style={{ marginLeft: 10 }}>
                    {p.durationLabel} {p.purpose ? `· ${p.purpose}` : ''}
                  </span>
                </div>
                <button className="btn btn-link" onClick={() => removeStudyPass(p.id)}>
                  <Trash2 size={14} /> 撤销
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

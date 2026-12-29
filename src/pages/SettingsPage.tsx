import React, { useEffect, useMemo, useState } from 'react';
import { BookOpen, ShieldCheck, Volume2 } from 'lucide-react';
import { DEFAULT_ALLOWED_SITES, DEFAULT_BLOCKED_SITES, getAppCatalog } from '../engine/sitePolicy';
import { checkMacPermissions, getDataDirPath, openMacPrivacyPane, type MacPermissionStatus } from '../engine/tauriBridge';
import { VOICE_LINES, voicePlayer } from '../engine/voicePlayer';
import { useApp, type ClosePolicy } from '../store/appStore';

export const SettingsPage: React.FC = () => {
  const { data, updateSettings, updateRules, eraseHistory, setShowManual, recentApp } = useApp();
  const [subTab, setSubTab] = useState<'general' | 'apps' | 'chat'>('general');
  const [selectedVoice, setSelectedVoice] = useState(VOICE_LINES[0].name);
  const [appSearch, setAppSearch] = useState('');
  const [perm, setPerm] = useState<MacPermissionStatus | null>(null);
  const [dataPath, setDataPath] = useState('');

  useEffect(() => {
    void checkMacPermissions().then(setPerm);
    void getDataDirPath().then(setDataPath);
  }, []);

  const catalog = useMemo(() => getAppCatalog(), []);
  const filteredCatalog = useMemo(() => {
    const q = appSearch.trim().toLowerCase();
    if (!q) return catalog.slice(0, 60);
    return catalog
      .filter(
        (r) =>
          r.name.toLowerCase().includes(q) ||
          r.purpose.toLowerCase().includes(q) ||
          r.aliases.some((a) => a.includes(q))
      )
      .slice(0, 60);
  }, [catalog, appSearch]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* Sub-navigation matching MainWindow.xaml SettingsPanel */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
        <div style={{ display: 'flex', gap: 6 }}>
          <button className={`btn btn-pill ${subTab === 'general' ? 'active' : ''}`} onClick={() => setSubTab('general')}>
            语音、权限与常规
          </button>
          <button className={`btn btn-pill ${subTab === 'apps' ? 'active' : ''}`} onClick={() => setSubTab('apps')}>
            应用与网站规则 ({catalog.length})
          </button>
          <button className={`btn btn-pill ${subTab === 'chat' ? 'active' : ''}`} onClick={() => setSubTab('chat')}>
            聊天监督
          </button>
        </div>
        <button className="btn" onClick={() => setShowManual(true)}>
          <BookOpen size={15} /> 打开首次使用说明书
        </button>
      </div>

      {subTab === 'general' && (
        <>
          {/* Voice Audition Panel */}
          <div className="panel">
            <h2 className="panel-heading" style={{ marginBottom: 12 }}>
              离线语音输出（自带 46 条中文合成语音）
            </h2>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
              <span className="hint-text">播放音量</span>
              <input
                type="range"
                min={0}
                max={100}
                value={data.settings.volume}
                onChange={(e) => updateSettings({ volume: Number(e.target.value) })}
                style={{ width: 180 }}
              />
              <strong style={{ width: 42 }}>{data.settings.volume}%</strong>
            </div>

            <div style={{ display: 'flex', gap: 10, marginTop: 12, alignItems: 'center' }}>
              <select
                className="select"
                style={{ flex: 1 }}
                value={selectedVoice}
                onChange={(e) => setSelectedVoice(e.target.value)}
              >
                {VOICE_LINES.map((v) => (
                  <option key={v.name} value={v.name}>
                    {v.name} — {v.text}
                  </option>
                ))}
              </select>
              <button className="btn btn-primary" style={{ minHeight: 36, padding: '6px 16px' }} onClick={() => voicePlayer.playByName(selectedVoice, true)}>
                <Volume2 size={15} /> 试听
              </button>
            </div>
          </div>

          {/* macOS Permissions & Tray */}
          <div className="panel">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
              <ShieldCheck size={18} color="#245370" />
              <h2 className="panel-heading">macOS 系统权限与菜单栏行为</h2>
            </div>
            <div
              style={{
                background: '#f2f7fa',
                borderRadius: 10,
                padding: '11px 14px',
                marginBottom: 12,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: 8,
              }}
            >
              <div style={{ fontSize: 13 }}>
                <strong style={{ color: perm?.accessibilityOk ? '#23725b' : '#a6502c' }}>
                  辅助功能状态：{perm?.accessibilityOk ? '已就绪' : '待授权'}
                </strong>
                <div className="hint-text" style={{ marginTop: 2 }}>
                  {perm?.browserAutomationHint || '用于检测前台窗口标题及 Safari / Chrome / Arc 当前网址。'}
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button className="btn" style={{ minHeight: 32 }} onClick={() => void openMacPrivacyPane('accessibility')}>
                  打开辅助功能
                </button>
                <button className="btn" style={{ minHeight: 32 }} onClick={() => void openMacPrivacyPane('automation')}>
                  打开自动化权限
                </button>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: 13.5 }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={data.settings.hideOnStart}
                  onChange={(e) => updateSettings({ hideOnStart: e.target.checked })}
                />
                开始自习后自动收起到 macOS 顶部菜单栏（实时显示倒计时）
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={data.settings.rememberSummary}
                  onChange={(e) => updateSettings({ rememberSummary: e.target.checked })}
                />
                复盘时默认勾选保存汇总（最多 30 轮）
              </label>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                <span>点击窗口关闭按钮时：</span>
                <select
                  className="select"
                  style={{ width: 170 }}
                  value={data.settings.closePolicy}
                  onChange={(e) => updateSettings({ closePolicy: e.target.value as ClosePolicy })}
                >
                  <option value="tray">隐藏到菜单栏托盘</option>
                  <option value="quit">直接退出应用</option>
                </select>
                <button className="btn btn-link" style={{ color: '#b54736' }} onClick={eraseHistory}>
                  清空历史复盘汇总
                </button>
              </div>
            </div>
            <div className="hint-text" style={{ marginTop: 12, fontSize: 12 }}>
              本机存档路径：{dataPath}
            </div>
          </div>

          {/* Timing Thresholds */}
          <div className="panel">
            <h2 className="panel-heading" style={{ marginBottom: 10 }}>
              提醒灵敏度（秒）
            </h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10 }}>
              {(
                [
                  ['feedSeconds', '视频/娱乐首句'],
                  ['gameSeconds', '游戏前台首句'],
                  ['repeatSeconds', '停留追催间隔'],
                  ['idleSeconds', '长空闲判定'],
                ] as const
              ).map(([key, label]) => (
                <div key={key}>
                  <div className="hint-text" style={{ fontSize: 12, marginBottom: 4 }}>
                    {label}
                  </div>
                  <input
                    className="input"
                    type="number"
                    min={1}
                    max={1800}
                    style={{ width: '100%' }}
                    value={data.settings.rules[key]}
                    onChange={(e) => updateRules({ [key]: Math.max(1, Number(e.target.value) || 2) })}
                  />
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      {subTab === 'apps' && (
        <>
          <div className="panel">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <h2 className="panel-heading">网站黑白名单</h2>
              <label style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 13, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={data.settings.rules.readBrowserDomain}
                  onChange={(e) => updateRules({ readBrowserDomain: e.target.checked })}
                />
                尝试读取前台浏览器域名（Safari / Chrome / Arc / Edge）
              </label>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, marginTop: 12 }}>
              <div>
                <div style={{ fontSize: 13, color: '#90472c', marginBottom: 5 }}>黑名单 · 默认分心，报备后可放行</div>
                <textarea
                  className="textarea"
                  style={{ width: '100%' }}
                  rows={4}
                  value={data.settings.rules.blockedSites}
                  onChange={(e) => updateRules({ blockedSites: e.target.value })}
                />
              </div>
              <div>
                <div style={{ fontSize: 13, color: '#25614e', marginBottom: 5 }}>白名单 · 工作及查阅资料</div>
                <textarea
                  className="textarea"
                  style={{ width: '100%' }}
                  rows={4}
                  value={data.settings.rules.allowedSites}
                  onChange={(e) => updateRules({ allowedSites: e.target.value })}
                />
              </div>
            </div>
            <div style={{ marginTop: 8, textAlign: 'right' }}>
              <button
                className="btn btn-link"
                onClick={() => updateRules({ allowedSites: DEFAULT_ALLOWED_SITES, blockedSites: DEFAULT_BLOCKED_SITES })}
              >
                恢复默认网站名单
              </button>
            </div>
          </div>

          <div className="panel">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <h2 className="panel-heading">内置应用识别规则（含 macOS 原生 + 237 条通用规则）</h2>
              <input
                className="input"
                style={{ width: 220, height: 32, fontSize: 13 }}
                placeholder="搜应用或进程名..."
                value={appSearch}
                onChange={(e) => setAppSearch(e.target.value)}
              />
            </div>
            <div style={{ maxHeight: 190, overflowY: 'auto', background: '#f5f8fa', borderRadius: 9, padding: 6 }}>
              {filteredCatalog.map((r, i) => (
                <div
                  key={`${r.name}-${i}`}
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '1.1fr 1.2fr 1.4fr 70px',
                    gap: 8,
                    padding: '5px 8px',
                    fontSize: 12.5,
                    borderBottom: '1px solid #e9eff4',
                  }}
                >
                  <strong>{r.name}</strong>
                  <span style={{ fontFamily: 'ui-monospace, monospace', color: '#5c7286', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {r.aliases.slice(0, 3).join(', ')}
                  </span>
                  <span className="hint-text" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {r.purpose}
                  </span>
                  <span style={{ textAlign: 'right', fontWeight: 600, color: r.policy === 'work' ? '#25614e' : r.policy === 'game' || r.policy === 'leisure' ? '#a63d2b' : '#526a80' }}>
                    {r.policy}
                  </span>
                </div>
              ))}
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 12, marginBottom: 5 }}>
              <span style={{ fontSize: 13, fontWeight: 600 }}>个人修正（每行：进程名 | 显示名 | 工作/分心/中性/视频）</span>
              {recentApp && (
                <button
                  className="btn btn-link"
                  style={{ fontSize: 12.5 }}
                  onClick={() =>
                    updateRules({
                      personalApps: `${data.settings.rules.personalApps ? data.settings.rules.personalApps + '\n' : ''}${recentApp} | ${recentApp} | 工作`,
                    })
                  }
                >
                  填入最近应用 ({recentApp})
                </button>
              )}
            </div>
            <textarea
              className="textarea"
              style={{ width: '100%' }}
              rows={3}
              placeholder="例如：Xcode | Xcode 开发 | 工作"
              value={data.settings.rules.personalApps}
              onChange={(e) => updateRules({ personalApps: e.target.value })}
            />
          </div>
        </>
      )}

      {subTab === 'chat' && (
        <div className="panel">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h2 className="panel-heading">聊天应用监督（微信 / 飞书 / QQ / Slack / Discord）</h2>
            <label style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 13.5, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={data.settings.rules.watchChats}
                onChange={(e) => updateRules({ watchChats: e.target.checked })}
              />
              启用聊天监督
            </label>
          </div>
          <p className="hint-text" style={{ marginTop: 8 }}>
            macOS 端默认不读取聊天正文，仅根据前台窗口是否属于聊天窗口及停留时长温柔询问。微信/飞书的文档、日历、会议窗口自动排除，不计入聊天。
          </p>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 12 }}>
            <span>连续停留</span>
            <input
              className="input"
              type="number"
              min={2}
              max={3600}
              style={{ width: 82, textAlign: 'center' }}
              value={data.settings.rules.chatSeconds}
              onChange={(e) => updateRules({ chatSeconds: Math.max(2, Number(e.target.value) || 6) })}
            />
            <span>秒后询问用途，点击「工作沟通」可临时放行 5 分钟。</span>
          </div>
        </div>
      )}
    </div>
  );
};

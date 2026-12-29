import React, { useMemo, useState } from 'react';
import { Cog, Compass, Eye, Moon, Pause, Play, Sparkles, Sun, Volume2 } from 'lucide-react';
import { voicePlayer } from '../engine/voicePlayer';
import { MANOR_ROOMS, useApp } from '../store/appStore';
import { MechanicalCityCanvas, type CityCameraMode, type OrigSceneKey } from '../world/MechanicalCityCanvas';

const SLOT_LABELS = ['1F · 西翼', '1F · 东翼', '2F · 西翼', '2F · 东翼', '3F · 西翼', '3F · 东翼'];

export const CityPage: React.FC = () => {
  const {
    data,
    setNav,
    buildCityNode,
    buildManorRoom,
    swapManorSlots,
    buyRoomFurniture,
  } = useApp();

  const [cityTab, setCityTab] = useState<'city' | 'manor'>('city');
  const [manorView, setManorView] = useState<'full' | 'empty' | 'exterior' | number>('full');
  const [previewAll, setPreviewAll] = useState(false);
  const [nightMode, setNightMode] = useState(true);
  const [autoRotate, setAutoRotate] = useState(true);
  const [cameraMode, setCameraMode] = useState<CityCameraMode>('district');
  const [selectedSlot, setSelectedSlot] = useState<number>(3);
  const [swapSource, setSwapSource] = useState<number | null>(null);
  const [toast, setToast] = useState('');

  const builtNodes = data.city.nodes.filter((n) => n.built || previewAll);
  const totalResidents = builtNodes.reduce((s, n) => s + n.residents, 0);
  const ownedRoomsCount = data.city.manorSlots.filter((id) => id >= 0).length;

  // Determine exact 1:1 original GLB scene to display
  const activeSceneKey: OrigSceneKey = useMemo(() => {
    if (cityTab === 'manor') {
      if (typeof manorView === 'number') return `room_${manorView}` as OrigSceneKey;
      if (manorView === 'exterior') return 'manor_exterior';
      if (manorView === 'empty') return 'manor_empty';
      return 'manor_full';
    }
    if (previewAll || builtNodes.length >= 4) return 'city_full';
    if (builtNodes.length >= 1) return 'valley_founded';
    return 'valley_empty';
  }, [cityTab, manorView, previewAll, builtNodes.length]);

  const showMsg = (m: string) => {
    setToast(m);
    setTimeout(() => setToast(''), 2600);
  };

  const handleBuildNode = (nodeId: string, name: string, cost: number) => {
    const ok = buildCityNode(nodeId);
    if (ok) showMsg(`「${name}」已竣工点亮！`);
    else showMsg(`齿轮不足，建造「${name}」需要 ${cost} 枚齿轮。`);
  };

  const activeRoomId = data.city.manorSlots[selectedSlot];
  const activeRoomDef = activeRoomId >= 0 ? MANOR_ROOMS.find((r) => r.id === activeRoomId) : null;
  const activeFurnitureOwned = activeRoomId >= 0 ? data.city.furnitureOwned[activeRoomId] || [] : [];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      {/* Top Bar 1:1 matching 原版 发条工坊 */}
      <div className="city-topbar" style={{ flexWrap: 'nowrap', overflowX: 'auto' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, whiteSpace: 'nowrap' }}>
          <strong style={{ fontSize: 17, color: '#1a3044' }}>发条工坊</strong>
          <div style={{ display: 'flex', gap: 4, background: '#eef3f7', padding: 3, borderRadius: 9 }}>
            <button
              className={`btn btn-pill ${cityTab === 'city' ? 'active' : ''}`}
              style={{ border: 'none', minHeight: 26, padding: '2px 11px' }}
              onClick={() => {
                setCityTab('city');
                setCameraMode('district');
              }}
            >
              全城
            </button>
            <button
              className={`btn btn-pill ${cityTab === 'manor' ? 'active' : ''}`}
              style={{ border: 'none', minHeight: 26, padding: '2px 11px' }}
              onClick={() => {
                setCityTab('manor');
                setManorView(ownedRoomsCount > 0 || previewAll ? 'full' : 'empty');
                setCameraMode('manor_cut');
              }}
            >
              私邸 ({ownedRoomsCount}/6)
            </button>
          </div>
          <span className="hint-text" style={{ fontSize: 12 }}>
            {previewAll ? '5,178 人 · 6,584 岗位 · 46 工坊' : `${totalResidents.toLocaleString()} 人 · ${builtNodes.length}/${data.city.nodes.length} 设施`}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6, whiteSpace: 'nowrap' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: '#986628', fontWeight: 700, fontSize: 13 }}>
            <Cog size={15} /> {data.city.gears} 可用
          </span>
          <button className="btn btn-link" style={{ fontSize: 12.5, padding: '4px 8px' }} onClick={() => voicePlayer.speakScene('build', true)}>
            <Volume2 size={14} /> 工坊留言
          </button>
          <button
            className={`btn ${previewAll ? 'btn-primary' : ''}`}
            style={{ minHeight: 30, padding: '3px 10px', fontSize: 12.5 }}
            onClick={() => setPreviewAll((v) => !v)}
          >
            <Eye size={13} /> {previewAll ? '退出预览' : '竣工预览'}
          </button>
          <button className="btn" style={{ minHeight: 30, padding: '3px 10px', fontSize: 12.5 }} onClick={() => setNav('home')}>
            回到计时 ›
          </button>
        </div>
      </div>

      {/* 1:1 Original 3D Interactive Stage */}
      <div className="city-stage-wrap">
        <MechanicalCityCanvas
          sceneKey={activeSceneKey}
          nightMode={nightMode}
          autoRotate={autoRotate}
          cameraMode={cameraMode}
          showDoll={true}
        />

        {/* Top-left Camera / View Presets HUD */}
        <div style={{ position: 'absolute', top: 14, left: 16, display: 'flex', gap: 6, flexWrap: 'wrap', zIndex: 5 }}>
          {cityTab === 'city' ? (
            <>
              {(
                [
                  ['district', '城区'],
                  ['overview', '全图'],
                  ['center', '城心'],
                  ['top', '俯瞰'],
                  ['doll', '跟随人偶'],
                ] as [CityCameraMode, string][]
              ).map(([id, label]) => (
                <button
                  key={id}
                  className={`city-hud-pill ${cameraMode === id ? 'active' : ''}`}
                  onClick={() => setCameraMode(id)}
                >
                  {label}
                </button>
              ))}
            </>
          ) : (
            <>
              <button
                className={`city-hud-pill ${manorView === 'exterior' ? 'active' : ''}`}
                onClick={() => {
                  setManorView('exterior');
                  setCameraMode('manor_ext');
                }}
              >
                外观
              </button>
              <button
                className={`city-hud-pill ${manorView === 'full' ? 'active' : ''}`}
                onClick={() => {
                  setManorView('full');
                  setCameraMode('manor_cut');
                }}
              >
                整栋剖面
              </button>
              <button
                className={`city-hud-pill ${manorView === 'empty' ? 'active' : ''}`}
                onClick={() => {
                  setManorView('empty');
                  setCameraMode('manor_cut');
                }}
              >
                空位蓝图
              </button>
              {MANOR_ROOMS.map((r) => (
                <button
                  key={r.id}
                  className={`city-hud-pill ${manorView === r.id ? 'active' : ''}`}
                  onClick={() => {
                    setManorView(r.id);
                    setCameraMode('room');
                  }}
                >
                  {r.name}
                </button>
              ))}
            </>
          )}
        </div>

        {/* Top-right Environment HUD */}
        <div style={{ position: 'absolute', top: 14, right: 16, display: 'flex', gap: 6, zIndex: 5 }}>
          <button
            className="city-hud-pill"
            onClick={() => setNightMode((n) => !n)}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}
          >
            {nightMode ? <Sun size={13} /> : <Moon size={13} />}
            {nightMode ? '日景' : '夜景'}
          </button>
          <button
            className="city-hud-pill"
            onClick={() => setAutoRotate((r) => !r)}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}
          >
            {autoRotate ? <Pause size={13} /> : <Play size={13} />}
            {autoRotate ? '停转' : '旋转'}
          </button>
        </div>

        {/* Bottom-left Status Pill */}
        <div
          style={{
            position: 'absolute',
            left: 16,
            bottom: 14,
            background: 'rgba(16, 33, 50, 0.82)',
            border: '1px solid rgba(255, 224, 165, 0.25)',
            borderRadius: 10,
            padding: '6px 12px',
            color: '#dce9f4',
            fontSize: 12,
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            zIndex: 5,
          }}
        >
          <Compass size={14} color="#f4c883" />
          <span>
            1:1 原版机械城与私邸模型 · 左键旋转 / 右键平移 / 滚轮缩放 ·{' '}
            {previewAll ? '竣工预览（不改动存档）' : cityTab === 'manor' ? '点击上方房间名可进入单间精装室内' : '实景模式'}
          </span>
        </div>

        {toast && (
          <div
            style={{
              position: 'absolute',
              bottom: 54,
              left: '50%',
              transform: 'translateX(-50%)',
              background: '#f4c883',
              color: '#18334c',
              fontWeight: 600,
              padding: '8px 18px',
              borderRadius: 20,
              boxShadow: '0 8px 20px rgba(0,0,0,0.35)',
              zIndex: 10,
            }}
          >
            {toast}
          </div>
        )}
      </div>

      {/* Bottom Interactive Construction / Manor Deck */}
      <div
        style={{
          background: '#ffffff',
          borderTop: '1px solid var(--line)',
          padding: '12px 18px',
          flexShrink: 0,
        }}
      >
        {cityTab === 'city' ? (
          <div style={{ display: 'flex', gap: 10, overflowX: 'auto', paddingBottom: 2 }}>
            {data.city.nodes.map((node) => (
              <div
                key={node.id}
                style={{
                  minWidth: 185,
                  border: node.built ? '1px solid #cce3dc' : '1px solid #dfe6ed',
                  background: node.built ? '#f2faf7' : '#f9fbfc',
                  borderRadius: 11,
                  padding: '9px 12px',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: 6,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span
                    style={{
                      background: node.built ? '#2b8a78' : '#245370',
                      color: '#fff',
                      fontSize: 11,
                      fontWeight: 700,
                      padding: '1px 6px',
                      borderRadius: 5,
                    }}
                  >
                    {node.code}
                  </span>
                  <span style={{ fontSize: 11.5, color: node.built ? '#2b8a78' : '#986628', fontWeight: 600 }}>
                    {node.built ? '已竣工' : `${node.cost} 齿轮`}
                  </span>
                </div>
                <div style={{ fontWeight: 600, fontSize: 13, color: '#1a3044' }}>{node.name}</div>
                {!node.built && (
                  <button
                    className="btn btn-primary"
                    style={{ minHeight: 28, padding: '2px 10px', fontSize: 12 }}
                    disabled={data.city.gears < node.cost}
                    onClick={() => handleBuildNode(node.id, node.name, node.cost)}
                  >
                    <Sparkles size={12} /> 动工建造
                  </button>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: '1.15fr 1fr', gap: 16, alignItems: 'start' }}>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 7 }}>
                <span style={{ fontSize: 13, fontWeight: 600, color: '#1a3044' }}>三层私邸翼房布局（点击选房，支持免费跨层调换）</span>
                {swapSource !== null && (
                  <button className="btn btn-link" style={{ fontSize: 12, padding: '1px 6px' }} onClick={() => setSwapSource(null)}>
                    取消换位
                  </button>
                )}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                {[4, 5, 2, 3, 0, 1].map((slotIdx) => {
                  const rid = data.city.manorSlots[slotIdx];
                  const def = rid >= 0 ? MANOR_ROOMS.find((r) => r.id === rid) : null;
                  const selected = selectedSlot === slotIdx;
                  return (
                    <button
                      key={slotIdx}
                      className={`btn ${selected ? 'btn-primary' : ''}`}
                      style={{
                        minHeight: 34,
                        fontSize: 12.5,
                        justifyContent: 'space-between',
                        padding: '4px 12px',
                        borderStyle: def ? 'solid' : 'dashed',
                      }}
                      onClick={() => {
                        if (swapSource !== null && swapSource !== slotIdx) {
                          swapManorSlots(swapSource, slotIdx);
                          setSwapSource(null);
                          setSelectedSlot(slotIdx);
                          showMsg('房间已免费搬迁至新楼层！');
                        } else {
                          setSelectedSlot(slotIdx);
                        }
                      }}
                    >
                      <span>{SLOT_LABELS[slotIdx]}</span>
                      <strong>{def ? def.name : '空翼（可建造）'}</strong>
                    </button>
                  );
                })}
              </div>
            </div>

            <div style={{ background: '#f7f9fb', borderRadius: 11, padding: '10px 14px', border: '1px solid #e3eaf1' }}>
              {activeRoomDef ? (
                <>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                    <strong style={{ color: '#1a3044' }}>
                      {SLOT_LABELS[selectedSlot]} · {activeRoomDef.name}（陈设 {activeFurnitureOwned.length}/6）
                    </strong>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button
                        className="btn"
                        style={{ minHeight: 26, fontSize: 12, padding: '2px 10px' }}
                        onClick={() => {
                          setManorView(activeRoomDef.id);
                          setCameraMode('room');
                        }}
                      >
                        进入室内
                      </button>
                      <button
                        className="btn"
                        style={{ minHeight: 26, fontSize: 12, padding: '2px 10px' }}
                        onClick={() => {
                          setSwapSource(selectedSlot);
                          showMsg('请点击左侧任意目标翼房位置完成免费搬家');
                        }}
                      >
                        跨层搬家
                      </button>
                    </div>
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {activeRoomDef.items.map((item, idx) => {
                      const owned = activeFurnitureOwned.includes(idx);
                      return (
                        <button
                          key={item}
                          className="btn"
                          style={{
                            minHeight: 28,
                            padding: '2px 10px',
                            fontSize: 12,
                            background: owned ? '#e8f5f0' : '#ffffff',
                            borderColor: owned ? '#8bc7b6' : '#d8e1ea',
                            color: owned ? '#1d6b57' : '#245370',
                          }}
                          disabled={owned || data.city.gears < 20}
                          onClick={() => {
                            if (buyRoomFurniture(activeRoomDef.id, idx)) {
                              showMsg(`已为「${activeRoomDef.name}」添置：${item}`);
                            }
                          }}
                        >
                          {item} {owned ? '✓' : '· 20齿轮'}
                        </button>
                      );
                    })}
                  </div>
                </>
              ) : (
                <>
                  <div style={{ fontWeight: 600, color: '#1a3044', marginBottom: 8 }}>
                    在 {SLOT_LABELS[selectedSlot]} 建造新房间：
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {MANOR_ROOMS.map((r) => {
                      const alreadyBuilt = data.city.manorSlots.includes(r.id);
                      return (
                        <button
                          key={r.id}
                          className="btn"
                          style={{ minHeight: 28, padding: '2px 10px', fontSize: 12 }}
                          disabled={alreadyBuilt || data.city.gears < r.cost}
                          onClick={() => {
                            if (buildManorRoom(selectedSlot, r.id)) {
                              showMsg(`「${r.name}」已在 ${SLOT_LABELS[selectedSlot]} 落成！`);
                            }
                          }}
                        >
                          {r.name} {alreadyBuilt ? '✓' : `· ${r.cost} 齿轮`}
                        </button>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

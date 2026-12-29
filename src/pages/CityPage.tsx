import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Cog,
  Compass,
  Eye,
  FastForward,
  Footprints,
  Moon,
  Pause,
  Play,
  Sparkles,
  Sun,
  TrainFront,
  Volume2,
  X,
} from 'lucide-react';
import { CITY_LANDMARKS, getCurrentScheduledStop } from '../engine/residentRoutine';
import { voicePlayer } from '../engine/voicePlayer';
import { MANOR_ROOMS, useApp } from '../store/appStore';
import {
  MechanicalCityCanvas,
  type CityCameraMode,
  type OrigRoutesData,
  type OrigSceneKey,
  type OrigTrip,
  type TripPlaybackInfo,
} from '../world/MechanicalCityCanvas';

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
  const [selectedLandmark, setSelectedLandmark] = useState(0);
  const [selectedSlot, setSelectedSlot] = useState<number>(3);
  const [swapSource, setSwapSource] = useState<number | null>(null);
  const [toast, setToast] = useState('');

  // 1:1 Original Resident Routine & Continuous Pathfinding State
  const [routesData, setRoutesData] = useState<OrigRoutesData | null>(null);
  const [followDoll, setFollowDoll] = useState(false);
  const [activeTrip, setActiveTrip] = useState<OrigTrip | null>(null);
  const [tripPaused, setTripPaused] = useState(false);
  const [tripSpeed, setTripSpeed] = useState<number>(1);
  const [tripInfo, setTripInfo] = useState<TripPlaybackInfo | null>(null);
  const [seekRequest, setSeekRequest] = useState<{ time: number; seq: number } | null>(null);
  const [nowClock, setNowClock] = useState(() => new Date());

  useEffect(() => {
    fetch('/models/orig_routes.json')
      .then((r) => r.json())
      .then((d: OrigRoutesData) => setRoutesData(d))
      .catch(() => {});
    const id = window.setInterval(() => setNowClock(new Date()), 30000);
    return () => window.clearInterval(id);
  }, []);

  // Original keyboard shortcuts: G toggles Follow, Esc exits Follow / Trip / Single Room
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'g' || e.key === 'G') {
        setFollowDoll((v) => !v);
      } else if (e.key === 'Escape') {
        if (activeTrip) {
          setActiveTrip(null);
          setTripInfo(null);
        } else if (followDoll) {
          setFollowDoll(false);
        } else if (typeof manorView === 'number') {
          setManorView('full');
          setCameraMode('manor_cut');
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeTrip, followDoll, manorView]);

  const builtNodes = data.city.nodes.filter((n) => n.built || previewAll);
  const totalResidents = builtNodes.reduce((s, n) => s + n.residents, 0);
  const ownedRoomsCount = data.city.manorSlots.filter((id) => id >= 0).length;
  const founded = builtNodes.length > 0;

  const scheduledStop = useMemo(
    () => getCurrentScheduledStop(nowClock, founded || previewAll),
    [nowClock, founded, previewAll]
  );

  // Determine exact 1:1 original GLB scene to display when not inside a cross-scene trip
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

  const launchTrip = useCallback(
    (tripId: string) => {
      if (!routesData) return;
      const found = routesData.trips.find((t) => t.id === tripId);
      if (!found) return;
      setPreviewAll(true);
      setActiveTrip(found);
      setTripPaused(false);
      setFollowDoll(true);
      showMsg(`开始随行：${found.label}`);
    },
    [routesData]
  );

  const handleTripFinish = useCallback(() => {
    setTripPaused(true);
    setActiveTrip((cur) => {
      if (cur) showMsg(`已抵达：${cur.toName}`);
      return null;
    });
    setTripInfo(null);
  }, []);

  const handleBuildNode = (nodeId: string, name: string, cost: number) => {
    const ok = buildCityNode(nodeId);
    if (ok) showMsg(`「${name}」已竣工点亮！`);
    else showMsg(`齿轮不足，建造「${name}」需要 ${cost} 枚齿轮。`);
  };

  const activeRoomId = data.city.manorSlots[selectedSlot];
  const activeRoomDef = activeRoomId >= 0 ? MANOR_ROOMS.find((r) => r.id === activeRoomId) : null;
  const activeFurnitureOwned = activeRoomId >= 0 ? data.city.furnitureOwned[activeRoomId] || [] : [];
  const activeLandmark = CITY_LANDMARKS[selectedLandmark] || CITY_LANDMARKS[0];
  const landmarkNode = data.city.nodes[selectedLandmark];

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
                setActiveTrip(null);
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
                setActiveTrip(null);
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
            onClick={() => {
              setActiveTrip(null);
              setPreviewAll((v) => !v);
            }}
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
          followDoll={followDoll}
          routesData={routesData}
          idleSpotKind={scheduledStop.kind}
          idleSpotId={scheduledStop.id}
          activeTrip={activeTrip}
          tripPaused={tripPaused}
          tripSpeed={tripSpeed}
          seekRequest={seekRequest}
          onTripProgress={setTripInfo}
          onTripFinish={handleTripFinish}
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
                ] as [CityCameraMode, string][]
              ).map(([id, label]) => (
                <button
                  key={id}
                  className={`city-hud-pill ${!followDoll && cameraMode === id ? 'active' : ''}`}
                  onClick={() => {
                    setFollowDoll(false);
                    setCameraMode(id);
                  }}
                >
                  {label}
                </button>
              ))}
              <button
                className={`city-hud-pill ${activeTrip?.id === 'tea_to_research' ? 'active' : ''}`}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}
                onClick={() => launchTrip('tea_to_research')}
                title="1:1 原版连续寻路演示：茶会厅 → 乘升降梯 → 步出私邸 → 搭云轨列车 → 研究院"
              >
                <TrainFront size={13} /> 茶会厅 → 研究院
              </button>
            </>
          ) : (
            <>
              <button
                className={`city-hud-pill ${manorView === 'exterior' ? 'active' : ''}`}
                onClick={() => {
                  setActiveTrip(null);
                  setFollowDoll(false);
                  setManorView('exterior');
                  setCameraMode('manor_ext');
                }}
              >
                外观
              </button>
              <button
                className={`city-hud-pill ${manorView === 'full' ? 'active' : ''}`}
                onClick={() => {
                  setActiveTrip(null);
                  setFollowDoll(false);
                  setManorView('full');
                  setCameraMode('manor_cut');
                }}
              >
                整栋剖面
              </button>
              <button
                className={`city-hud-pill ${manorView === 'empty' ? 'active' : ''}`}
                onClick={() => {
                  setActiveTrip(null);
                  setFollowDoll(false);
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
                    setActiveTrip(null);
                    setFollowDoll(false);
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

        {/* Top-right Follow + Environment HUD (matching original 跟随桑多涅 · 日景 · 停转) */}
        <div style={{ position: 'absolute', top: 14, right: 16, display: 'flex', gap: 6, zIndex: 5 }}>
          <button
            className={`city-hud-pill ${followDoll ? 'active' : ''}`}
            onClick={() => setFollowDoll((f) => !f)}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}
            title="按 G 随时切换跟随视角"
          >
            <Footprints size={13} /> {followDoll ? '正在跟随 (G)' : '跟随桑多涅 (G)'}
          </button>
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

        {/* Bottom-left Live Routine / Continuous Journey Bar (matching original 随行前往 + 倍速 + 暂停) */}
        <div
          style={{
            position: 'absolute',
            left: 16,
            right: 16,
            bottom: 14,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            flexWrap: 'wrap',
            pointerEvents: 'none',
            zIndex: 6,
          }}
        >
          <div
            style={{
              pointerEvents: 'auto',
              background: 'rgba(16, 33, 50, 0.88)',
              backdropFilter: 'blur(8px)',
              border: '1px solid rgba(244, 200, 131, 0.38)',
              borderRadius: 11,
              padding: '7px 13px',
              color: '#f2e8d2',
              fontSize: 12.5,
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              flexWrap: 'wrap',
            }}
          >
            <Compass size={15} color="#f4c883" />
            {tripInfo ? (
              <>
                <strong style={{ color: '#ffe1a8' }}>{tripInfo.title || tripInfo.tripLabel}</strong>
                <span style={{ color: '#9ed2d8', fontSize: 12 }}>
                  {tripInfo.inside ? '私邸室内' : '室外全城'} · {Math.round((tripInfo.elapsed / Math.max(1, tripInfo.duration)) * 100)}%
                </span>
                <input
                  type="range"
                  aria-label="行程进度条"
                  min={0}
                  max={Math.max(1, tripInfo.duration)}
                  step={0.1}
                  value={Math.min(tripInfo.elapsed, tripInfo.duration)}
                  onMouseDown={(e) => e.stopPropagation()}
                  onPointerDown={(e) => e.stopPropagation()}
                  onChange={(e) => {
                    const nextT = Number(e.target.value);
                    setSeekRequest((prev) => ({ time: nextT, seq: (prev?.seq ?? 0) + 1 }));
                    setTripInfo((prev) => (prev ? { ...prev, elapsed: nextT } : prev));
                  }}
                  style={{ width: 96, accentColor: '#f4c883', cursor: 'pointer' }}
                />
                <button
                  className="city-hud-pill"
                  style={{ padding: '2px 8px', fontSize: 11.5 }}
                  onClick={() => setTripPaused((p) => !p)}
                >
                  {tripPaused ? '继续' : '暂停'}
                </button>
                <button
                  className="city-hud-pill"
                  style={{ padding: '2px 8px', fontSize: 11.5, display: 'inline-flex', alignItems: 'center', gap: 3 }}
                  onClick={() => setTripSpeed((s) => (s === 1 ? 2 : s === 2 ? 4 : 1))}
                >
                  <FastForward size={11} /> {tripSpeed}x
                </button>
                <button
                  className="city-hud-pill"
                  style={{ padding: '2px 7px', fontSize: 11.5 }}
                  onClick={() => {
                    setActiveTrip(null);
                    setTripInfo(null);
                  }}
                  title="结束随行演示 (Esc)"
                >
                  <X size={12} />
                </button>
              </>
            ) : (
              <>
                <strong style={{ color: '#ffe1a8' }}>
                  {scheduledStop.timeSlot} · {scheduledStop.place}
                </strong>
                <span style={{ color: '#cbd9e6' }}>{scheduledStop.activity}</span>
                <span style={{ color: '#f4c883', fontSize: 12 }}>{scheduledStop.line}</span>
              </>
            )}
          </div>

          {/* 随行前往 Route Launcher */}
          {routesData && (
            <div
              style={{
                pointerEvents: 'auto',
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                background: 'rgba(16, 33, 50, 0.88)',
                backdropFilter: 'blur(8px)',
                border: '1px solid rgba(255, 224, 165, 0.25)',
                borderRadius: 11,
                padding: '5px 10px',
              }}
            >
              <span style={{ color: '#f4c883', fontSize: 12, fontWeight: 600 }}>随行前往：</span>
              <select
                className="select"
                style={{
                  height: 26,
                  padding: '0 8px',
                  fontSize: 12,
                  background: '#173049',
                  color: '#fff5e0',
                  borderColor: 'rgba(244, 200, 131, 0.4)',
                }}
                value={activeTrip?.id || ''}
                onChange={(e) => {
                  if (e.target.value) launchTrip(e.target.value);
                }}
              >
                <option value="">选择 1:1 真实路线演示...</option>
                {routesData.trips.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}（{Math.round(t.duration)}秒）
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {toast && (
          <div
            style={{
              position: 'absolute',
              bottom: 62,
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

      {/* Bottom Interactive Construction / Manor Deck (1:1 Original Copy & Landmarks) */}
      <div
        style={{
          background: '#ffffff',
          borderTop: '1px solid var(--line)',
          padding: '12px 18px',
          flexShrink: 0,
        }}
      >
        {cityTab === 'city' ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
            {/* Original 6 Landmark Strip */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 6 }}>
              {CITY_LANDMARKS.map((lm, idx) => {
                const node = data.city.nodes[idx];
                const isBuilt = node?.built || previewAll;
                const active = selectedLandmark === idx;
                return (
                  <button
                    key={lm.id}
                    className={`btn ${active ? 'btn-primary' : ''}`}
                    style={{ minHeight: 31, padding: '3px 8px', fontSize: 12.5 }}
                    onClick={() => setSelectedLandmark(idx)}
                  >
                    {lm.name} · {isBuilt ? (previewAll ? '3级' : '已建') : '未建'}
                  </button>
                );
              })}
            </div>

            {/* Selected Landmark Exact Original Blueprint & Dialogue Card */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 14,
                background: '#fffefb',
                border: '1px solid #e1dcce',
                borderRadius: 11,
                padding: '9px 14px',
              }}
            >
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 700, fontSize: 14.5, color: '#25455d' }}>
                  {activeLandmark.name} / {activeLandmark.drawings[landmarkNode?.built || previewAll ? 1 : 0]}
                </div>
                <div style={{ fontSize: 13, color: '#54493e', marginTop: 3 }}>
                  「{activeLandmark.dialogues[landmarkNode?.built || previewAll ? 1 : 0]}」
                </div>
                <div style={{ fontSize: 12, color: '#396e68', marginTop: 2 }}>{activeLandmark.benefit}</div>
              </div>
              <div style={{ flexShrink: 0, textAlign: 'right' }}>
                {landmarkNode && !landmarkNode.built ? (
                  <button
                    className="btn btn-primary"
                    style={{ minHeight: 34, padding: '5px 16px', fontSize: 13 }}
                    disabled={data.city.gears < landmarkNode.cost}
                    onClick={() => handleBuildNode(landmarkNode.id, activeLandmark.name, landmarkNode.cost)}
                  >
                    <Sparkles size={13} /> {landmarkNode.cost === 0 ? '建立工坊 · 免费' : `动工建造（${landmarkNode.cost} 齿轮）`}
                  </button>
                ) : (
                  <span style={{ color: '#2b8a78', fontWeight: 600, fontSize: 13 }}>
                    {previewAll ? '竣工预览展示中' : '已竣工投产 ✓'}
                  </span>
                )}
              </div>
            </div>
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
                          setActiveTrip(null);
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

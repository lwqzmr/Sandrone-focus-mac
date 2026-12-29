import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export type OrigSceneKey =
  | 'valley_empty'
  | 'valley_founded'
  | 'city_full'
  | 'manor_empty'
  | 'manor_full'
  | 'manor_exterior'
  | 'room_0'
  | 'room_1'
  | 'room_2'
  | 'room_3'
  | 'room_4'
  | 'room_5';

export type CityCameraMode = 'district' | 'overview' | 'center' | 'top' | 'doll' | 'manor_cut' | 'manor_ext' | 'room';

export interface RouteSpot {
  x: number;
  y: number;
  z: number;
  h: number;
  f: number;
  yaw: number;
  pitch: number;
  w: number;
}

export interface RouteFrame extends RouteSpot {
  t: number;
  phase: string;
  title: string;
  walk: boolean;
}

export interface RouteSegment {
  inside: boolean;
  duration: number;
  frames: RouteFrame[];
}

export interface OrigTrip {
  id: string;
  label: string;
  fromKind: string;
  fromId: number;
  fromName: string;
  toKind: string;
  toId: number;
  toName: string;
  duration: number;
  segments: RouteSegment[];
}

export interface OrigRoutesData {
  manorLayout: number[];
  labDeckId: number;
  spots: {
    camp: RouteSpot;
    landmarks: RouteSpot[];
    landmarksL1: RouteSpot[];
    roomsLocal: RouteSpot[];
    roomsWing: RouteSpot[];
    decks: Record<string, { id: number; code: string; name: string; spot: RouteSpot }>;
    porch: RouteSpot;
  };
  trips: OrigTrip[];
}

export interface TripPlaybackInfo {
  tripLabel: string;
  phase: string;
  title: string;
  inside: boolean;
  elapsed: number;
  duration: number;
}

const SCENE_URLS: Record<OrigSceneKey, string> = {
  valley_empty: '/models/orig_valley_empty.glb',
  valley_founded: '/models/orig_valley_founded.glb',
  city_full: '/models/orig_city_full_night.glb',
  manor_empty: '/models/orig_manor_empty.glb',
  manor_full: '/models/orig_manor_full_night.glb',
  manor_exterior: '/models/orig_manor_exterior.glb',
  room_0: '/models/orig_room_0.glb',
  room_1: '/models/orig_room_1.glb',
  room_2: '/models/orig_room_2.glb',
  room_3: '/models/orig_room_3.glb',
  room_4: '/models/orig_room_4.glb',
  room_5: '/models/orig_room_5.glb',
};

interface Props {
  sceneKey: OrigSceneKey;
  nightMode: boolean;
  autoRotate: boolean;
  cameraMode: CityCameraMode;
  followDoll: boolean;
  routesData: OrigRoutesData | null;
  idleSpotKind: 'camp' | 'landmark' | 'room' | 'deck';
  idleSpotId: number;
  activeTrip: OrigTrip | null;
  tripPaused: boolean;
  tripSpeed: number;
  onTripProgress?: (info: TripPlaybackInfo | null) => void;
  onTripFinish?: () => void;
}

function sampleSegmentFrame(seg: RouteSegment, localT: number): RouteFrame {
  const frames = seg.frames;
  if (frames.length === 0) {
    return { t: 0, x: 0, y: 0, z: 0, h: 1, f: 0, yaw: 0, pitch: 0.2, w: 3, phase: 'wait', title: '', walk: false };
  }
  if (localT <= frames[0].t) return frames[0];
  const last = frames[frames.length - 1];
  if (localT >= last.t) return last;

  let lo = 0;
  let hi = frames.length - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (frames[mid].t <= localT) lo = mid;
    else hi = mid;
  }
  const a = frames[lo];
  const b = frames[hi];
  const span = Math.max(1e-5, b.t - a.t);
  const u = Math.max(0, Math.min(1, (localT - a.t) / span));

  const angleLerp = (degA: number, degB: number, t: number) => {
    let diff = ((degB - degA + 540) % 360) - 180;
    return degA + diff * t;
  };
  const radLerp = (rA: number, rB: number, t: number) => {
    let diff = ((rB - rA + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    return rA + diff * t;
  };

  return {
    t: localT,
    x: a.x + (b.x - a.x) * u,
    y: a.y + (b.y - a.y) * u,
    z: a.z + (b.z - a.z) * u,
    h: a.h + (b.h - a.h) * u,
    f: angleLerp(a.f, b.f, u),
    yaw: radLerp(a.yaw, b.yaw, u),
    pitch: a.pitch + (b.pitch - a.pitch) * u,
    w: a.w + (b.w - a.w) * u,
    phase: a.phase,
    title: a.title,
    walk: a.walk,
  };
}

export const MechanicalCityCanvas: React.FC<Props> = ({
  sceneKey,
  nightMode,
  autoRotate,
  cameraMode,
  followDoll,
  routesData,
  idleSpotKind,
  idleSpotId,
  activeTrip,
  tripPaused,
  tripSpeed,
  onTripProgress,
  onTripFinish,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [loading, setLoading] = useState(true);

  const propsRef = useRef({
    sceneKey,
    nightMode,
    autoRotate,
    cameraMode,
    followDoll,
    routesData,
    idleSpotKind,
    idleSpotId,
    activeTrip,
    tripPaused,
    tripSpeed,
    onTripProgress,
    onTripFinish,
  });
  propsRef.current = {
    sceneKey,
    nightMode,
    autoRotate,
    cameraMode,
    followDoll,
    routesData,
    idleSpotKind,
    idleSpotId,
    activeTrip,
    tripPaused,
    tripSpeed,
    onTripProgress,
    onTripFinish,
  };

  const tripClockRef = useRef(0);
  const prevTripIdRef = useRef<string | null>(null);

  const runtimeRef = useRef<{
    loadScene?: (key: OrigSceneKey) => void;
    applyLighting?: (night: boolean, key: OrigSceneKey) => void;
    applyCamera?: (mode: CityCameraMode, key: OrigSceneKey) => void;
  }>({});

  // Reset trip elapsed clock whenever a new trip starts
  useEffect(() => {
    const nextId = activeTrip?.id ?? null;
    if (nextId !== prevTripIdRef.current) {
      prevTripIdRef.current = nextId;
      tripClockRef.current = 0;
      if (!activeTrip) {
        onTripProgress?.(null);
      }
    }
  }, [activeTrip, onTripProgress]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#132236');

    const width = container.clientWidth || 960;
    const height = container.clientHeight || 560;
    const camera = new THREE.PerspectiveCamera(40, width / height, 0.08, 800);
    camera.position.set(42, 34, 46);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.maxPolarAngle = Math.PI / 2 - 0.02;
    controls.minDistance = 0.8;
    controls.maxDistance = 320;

    // Exact WPF CityScene 3-light rig
    const ambient = new THREE.AmbientLight('#687990', 1.15);
    scene.add(ambient);
    const keyLight = new THREE.DirectionalLight('#ffe1b3', 1.85);
    keyLight.position.set(-55, 100, 40);
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight('#689baf', 1.05);
    rimLight.position.set(80, 50, -80);
    scene.add(rimLight);
    const hemiLight = new THREE.HemisphereLight('#c4dce8', '#243547', 0.55);
    scene.add(hemiLight);

    const dracoLoader = new DRACOLoader();
    dracoLoader.setDecoderPath('/draco/');
    const loader = new GLTFLoader();
    loader.setDRACOLoader(dracoLoader);

    const stageGroup = new THREE.Group();
    scene.add(stageGroup);

    const cache = new Map<OrigSceneKey, { root: THREE.Group; center: THREE.Vector3; radius: number; minY: number }>();
    let activeKey: OrigSceneKey | null = null;
    let loadSeq = 0;

    // Load exact original Inspection Automaton Doll (orig_doll.glb)
    let dollGroup: THREE.Group | null = null;
    loader.load('/models/orig_doll.glb', (gltf) => {
      dollGroup = new THREE.Group();
      dollGroup.add(gltf.scene);
      scene.add(dollGroup);
    });

    // Load exact original Sky-Rail Train (orig_train.glb)
    let trainGroup: THREE.Group | null = null;
    loader.load('/models/orig_train.glb', (gltf) => {
      trainGroup = new THREE.Group();
      trainGroup.add(gltf.scene);
      trainGroup.visible = false;
      scene.add(trainGroup);
    });

    const applyLighting = (night: boolean, key: OrigSceneKey) => {
      const isManorCut = key === 'manor_empty' || key === 'manor_full' || key.startsWith('room_');
      if (night) {
        scene.background = new THREE.Color(isManorCut ? '#17273b' : '#122134');
        ambient.color.set('#4c658f');
        ambient.intensity = isManorCut ? 1.05 : 0.92;
        keyLight.color.set('#d9b6a8');
        keyLight.intensity = isManorCut ? 1.55 : 1.35;
        rimLight.color.set('#5a9cc0');
        rimLight.intensity = 1.05;
        hemiLight.intensity = 0.45;
      } else {
        scene.background = new THREE.Color(isManorCut ? '#aebcc6' : '#7b92a1');
        ambient.color.set('#8ca0b5');
        ambient.intensity = 1.35;
        keyLight.color.set('#ffebd0');
        keyLight.intensity = 2.05;
        rimLight.color.set('#89b8cc');
        rimLight.intensity = 1.15;
        hemiLight.intensity = 0.72;
      }
    };

    const applyCamera = (mode: CityCameraMode, key: OrigSceneKey) => {
      const entry = cache.get(key);
      if (!entry) return;
      const { center, radius } = entry;
      const r = Math.max(radius, 3.5);

      if (key === 'manor_empty' || key === 'manor_full') {
        controls.target.set(center.x, center.y, center.z);
        camera.position.set(center.x, center.y + r * 0.22, center.z + r * 1.92);
      } else if (key === 'manor_exterior') {
        controls.target.set(center.x, center.y, center.z);
        camera.position.set(center.x + r * 1.25, center.y + r * 0.65, center.z + r * 1.45);
      } else if (key.startsWith('room_')) {
        controls.target.set(center.x, center.y - r * 0.05, center.z);
        camera.position.set(center.x + r * 0.85, center.y + r * 0.62, center.z + r * 1.65);
      } else if (mode === 'overview') {
        controls.target.set(center.x, center.y * 0.4, center.z);
        camera.position.set(center.x + r * 0.85, center.y + r * 0.78, center.z + r * 0.92);
      } else if (mode === 'top') {
        controls.target.set(center.x, center.y * 0.3, center.z);
        camera.position.set(center.x + 0.2, center.y + r * 1.45, center.z + r * 0.18);
      } else if (mode === 'center') {
        controls.target.set(0, 2.2, 0);
        camera.position.set(14, 12, 18);
      } else {
        controls.target.set(center.x, center.y * 0.32, center.z);
        camera.position.set(center.x + r * 0.44, center.y + r * 0.42, center.z + r * 0.50);
      }
      controls.update();
    };

    const mountEntry = (key: OrigSceneKey, entry: { root: THREE.Group; center: THREE.Vector3; radius: number; minY: number }) => {
      stageGroup.clear();
      stageGroup.add(entry.root);
      activeKey = key;
      applyLighting(propsRef.current.nightMode, key);
      if (!propsRef.current.followDoll && !propsRef.current.activeTrip) {
        applyCamera(propsRef.current.cameraMode, key);
      }
      setLoading(false);
    };

    const loadScene = (key: OrigSceneKey) => {
      if (activeKey === key && cache.has(key)) {
        applyLighting(propsRef.current.nightMode, key);
        if (!propsRef.current.followDoll && !propsRef.current.activeTrip) {
          applyCamera(propsRef.current.cameraMode, key);
        }
        setLoading(false);
        return;
      }
      if (cache.has(key)) {
        mountEntry(key, cache.get(key)!);
        return;
      }
      const seq = ++loadSeq;
      setLoading(true);
      loader.load(
        SCENE_URLS[key],
        (gltf) => {
          if (seq !== loadSeq) return;
          const root = gltf.scene;
          root.traverse((obj) => {
            if ((obj as THREE.Mesh).isMesh) {
              const m = (obj as THREE.Mesh).material as THREE.MeshStandardMaterial;
              if (m && m.emissive && (m.emissive.r > 0.05 || m.emissive.g > 0.05 || m.emissive.b > 0.05)) {
                m.emissiveIntensity = 1.45;
              }
            }
          });
          const box = new THREE.Box3().setFromObject(root);
          const center = new THREE.Vector3();
          const sphere = new THREE.Sphere();
          box.getCenter(center);
          box.getBoundingSphere(sphere);
          const entry = { root, center, radius: sphere.radius, minY: box.min.y };
          cache.set(key, entry);
          mountEntry(key, entry);
        },
        undefined,
        () => {
          if (seq === loadSeq) setLoading(false);
        }
      );
    };

    runtimeRef.current = { loadScene, applyLighting, applyCamera };
    loadScene(propsRef.current.sceneKey);

    let animId = 0;
    let lastReportTime = 0;
    let prevTime = performance.now();

    const getIdleSpot = (curKey: OrigSceneKey, rData: OrigRoutesData | null, kind: string, id: number): RouteSpot | null => {
      if (!rData) return null;
      if (curKey === 'valley_empty') return rData.spots.camp;
      if (curKey === 'valley_founded') return rData.spots.landmarksL1[0] || rData.spots.camp;
      if (curKey === 'manor_empty') return null;
      if (curKey === 'manor_exterior') return rData.spots.porch;
      if (curKey.startsWith('room_')) {
        const rid = Number(curKey.slice(5));
        return rData.spots.roomsLocal[rid] || rData.spots.roomsLocal[0];
      }
      if (curKey === 'manor_full') {
        const rid = kind === 'room' ? id : 4; // default Tea Room
        return rData.spots.roomsWing[rid] || rData.spots.roomsWing[4];
      }
      // Full City outdoor spot
      if (kind === 'deck') {
        const deck = rData.spots.decks[String(id)] || rData.spots.decks[String(rData.labDeckId)];
        if (deck) return deck.spot;
      }
      if (kind === 'landmark' && rData.spots.landmarks[id]) {
        return rData.spots.landmarks[id];
      }
      return rData.spots.landmarks[0] || rData.spots.camp;
    };

    const animate = () => {
      animId = requestAnimationFrame(animate);
      const nowMs = performance.now();
      const dt = Math.min(0.1, (nowMs - prevTime) / 1000);
      prevTime = nowMs;
      const elapsedWall = nowMs / 1000;

      const {
        autoRotate: spin,
        cameraMode: camMode,
        followDoll: follow,
        sceneKey: curKey,
        routesData: rData,
        idleSpotKind: iKind,
        idleSpotId: iId,
        activeTrip: trip,
        tripPaused: paused,
        tripSpeed: speed,
        onTripProgress: reportCb,
        onTripFinish: finishCb,
      } = propsRef.current;

      let targetSpot: RouteSpot | null = null;
      let isWalking = false;
      let ridingTrain = false;
      let trainDir: THREE.Vector3 | null = null;

      if (trip && trip.segments.length > 0) {
        if (!paused) {
          tripClockRef.current += dt * speed;
        }
        if (tripClockRef.current >= trip.duration) {
          tripClockRef.current = trip.duration;
          finishCb?.();
        }
        // Locate current segment
        let rem = tripClockRef.current;
        let seg = trip.segments[trip.segments.length - 1];
        for (const s of trip.segments) {
          if (rem <= s.duration) {
            seg = s;
            break;
          }
          rem -= s.duration;
        }
        const desiredKey: OrigSceneKey = seg.inside ? 'manor_full' : 'city_full';
        if (activeKey !== desiredKey) {
          loadScene(desiredKey);
        }
        const frame = sampleSegmentFrame(seg, rem);
        targetSpot = frame;
        isWalking = frame.walk;
        ridingTrain = frame.phase === 'train' || frame.phase === 'board';

        if (ridingTrain) {
          const nextFrame = sampleSegmentFrame(seg, Math.min(seg.duration, rem + 0.25));
          const dv = new THREE.Vector3(nextFrame.x - frame.x, 0, nextFrame.z - frame.z);
          if (dv.lengthSq() > 1e-6) {
            trainDir = dv.normalize();
          }
        }

        if (nowMs - lastReportTime > 120) {
          lastReportTime = nowMs;
          reportCb?.({
            tripLabel: trip.label,
            phase: frame.phase,
            title: frame.title,
            inside: seg.inside,
            elapsed: Math.min(tripClockRef.current, trip.duration),
            duration: trip.duration,
          });
        }
      } else {
        targetSpot = getIdleSpot(curKey, rData, iKind, iId);
      }

      // Position exact 1:1 original inspection doll (NO MORE CIRCLING!)
      if (dollGroup) {
        if (targetSpot) {
          dollGroup.visible = true;
          const bob = isWalking
            ? Math.abs(Math.sin(elapsedWall * 7.5)) * targetSpot.h * 0.04
            : Math.sin(elapsedWall * 2.0) * targetSpot.h * 0.018;
          dollGroup.position.set(targetSpot.x, targetSpot.y + bob, targetSpot.z);
          dollGroup.scale.setScalar(targetSpot.h);
          dollGroup.rotation.y = (targetSpot.f * Math.PI) / 180;
        } else {
          dollGroup.visible = false;
        }
      }

      // Position exact 1:1 original Sky-Rail Train underneath the doll when riding!
      if (trainGroup) {
        if (ridingTrain && targetSpot) {
          trainGroup.visible = true;
          const trainScale = 0.68;
          trainGroup.scale.setScalar(trainScale);
          trainGroup.position.set(targetSpot.x, targetSpot.y - 0.02, targetSpot.z);
          if (trainDir) {
            // Original RailJourney.Train runs along local +X axis
            trainGroup.rotation.y = Math.atan2(-trainDir.z, trainDir.x);
          }
        } else {
          trainGroup.visible = false;
        }
      }

      // Real-time 1:1 Follow Camera matching ResidentStage / TravelPath framing
      if ((follow || camMode === 'doll') && targetSpot) {
        const dist = Math.max(1.8, targetSpot.w * 1.45);
        const pitch = Math.max(0.08, Math.min(1.15, targetSpot.pitch + 0.14));
        const yaw = targetSpot.yaw;
        const horiz = Math.cos(pitch) * dist;
        const desiredPos = new THREE.Vector3(
          targetSpot.x + Math.sin(yaw) * horiz,
          targetSpot.y + targetSpot.h * 0.62 + Math.sin(pitch) * dist,
          targetSpot.z + Math.cos(yaw) * horiz
        );
        const desiredTarget = new THREE.Vector3(
          targetSpot.x,
          targetSpot.y + targetSpot.h * 0.56,
          targetSpot.z
        );
        camera.position.lerp(desiredPos, 0.1);
        controls.target.lerp(desiredTarget, 0.14);
      }

      const isCutaway = activeKey === 'manor_empty' || activeKey === 'manor_full';
      controls.autoRotate = spin && !follow && camMode !== 'doll' && !trip && !isCutaway;
      controls.autoRotateSpeed = 0.42;
      controls.update();
      renderer.render(scene, camera);
    };

    animate();

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 960;
      const h = container.clientHeight || 560;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', onResize);
      dracoLoader.dispose();
      controls.dispose();
      renderer.dispose();
    };
  }, []);

  useEffect(() => {
    if (!activeTrip) {
      runtimeRef.current.loadScene?.(sceneKey);
    }
  }, [sceneKey, activeTrip]);

  useEffect(() => {
    runtimeRef.current.applyLighting?.(nightMode, sceneKey);
  }, [nightMode, sceneKey]);

  useEffect(() => {
    if (!followDoll && !activeTrip) {
      runtimeRef.current.applyCamera?.(cameraMode, sceneKey);
    }
  }, [cameraMode, sceneKey, followDoll, activeTrip]);

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%' }}>
      <div ref={containerRef} style={{ width: '100%', height: '100%' }} />
      {loading && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: 'rgba(16, 33, 50, 0.55)',
            color: '#ffe4b0',
            fontSize: 14,
            fontWeight: 600,
            pointerEvents: 'none',
          }}
        >
          正在载入原版 1:1 机械城 3D 场景...
        </div>
      )}
    </div>
  );
};

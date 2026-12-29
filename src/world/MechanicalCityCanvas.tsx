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
  liftMats?: Record<string, number[]> | null;
  dynMats?: number[][] | null;
}

export interface RouteSegment {
  inside: boolean;
  duration: number;
  infraGlb?: string | null;
  dynGlb?: string | null;
  dynNames?: string[];
  frames: RouteFrame[];
}

export interface ManorIdleFrame {
  t: number;
  liftMats: Record<string, number[]>;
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
  floorHeight?: number;
  manorIdleDuration?: number;
  manorIdleFrames?: ManorIdleFrame[];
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
  seekRequest?: { time: number; seq: number } | null;
  onTripProgress?: (info: TripPlaybackInfo | null) => void;
  onTripFinish?: () => void;
}

// Pre-allocated scratch math objects for 60 FPS zero-GC matrix interpolation
const _mA = new THREE.Matrix4();
const _mB = new THREE.Matrix4();
const _pA = new THREE.Vector3();
const _pB = new THREE.Vector3();
const _qA = new THREE.Quaternion();
const _qB = new THREE.Quaternion();
const _sA = new THREE.Vector3();
const _sB = new THREE.Vector3();

function applyInterpolatedMatrix(obj: THREE.Object3D, matA: number[], matB: number[] | undefined, u: number) {
  _mA.fromArray(matA);
  if (!matB || u <= 1e-4) {
    obj.matrix.copy(_mA);
  } else if (u >= 1 - 1e-4) {
    obj.matrix.fromArray(matB);
  } else {
    _mB.fromArray(matB);
    _mA.decompose(_pA, _qA, _sA);
    _mB.decompose(_pB, _qB, _sB);
    _pA.lerp(_pB, u);
    _qA.slerp(_qB, u);
    _sA.lerp(_sB, u);
    obj.matrix.compose(_pA, _qA, _sA);
  }
  obj.matrixWorldNeedsUpdate = true;
}

interface SampledSegment {
  frame: RouteFrame;
  a: RouteFrame;
  b: RouteFrame;
  u: number;
}

function sampleSegmentBracket(seg: RouteSegment, localT: number): SampledSegment {
  const frames = seg.frames;
  if (frames.length === 0) {
    const empty: RouteFrame = {
      t: 0, x: 0, y: 0, z: 0, h: 1, f: 0, yaw: 0, pitch: 0.2, w: 3, phase: 'wait', title: '', walk: false,
    };
    return { frame: empty, a: empty, b: empty, u: 0 };
  }
  if (localT <= frames[0].t) return { frame: frames[0], a: frames[0], b: frames[0], u: 0 };
  const last = frames[frames.length - 1];
  if (localT >= last.t) return { frame: last, a: last, b: last, u: 0 };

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
    const diff = ((degB - degA + 540) % 360) - 180;
    return degA + diff * t;
  };
  const radLerp = (rA: number, rB: number, t: number) => {
    const diff = ((rB - rA + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    return rA + diff * t;
  };

  const frame: RouteFrame = {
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
  return { frame, a, b, u };
}

function sampleIdleLiftBracket(frames: ManorIdleFrame[], localT: number): { a: ManorIdleFrame; b: ManorIdleFrame; u: number } {
  if (localT <= frames[0].t) return { a: frames[0], b: frames[0], u: 0 };
  const last = frames[frames.length - 1];
  if (localT >= last.t) return { a: last, b: last, u: 0 };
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
  return { a, b, u: Math.max(0, Math.min(1, (localT - a.t) / span)) };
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
  seekRequest,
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
    if (seekRequest && activeTrip) {
      tripClockRef.current = Math.max(0, Math.min(activeTrip.duration, seekRequest.time));
    }
  }, [seekRequest, activeTrip]);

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

    // Dynamic outdoor trip infrastructure (walkways, lift masts, viaduct bridge, station platforms)
    // and articulated moving vehicles (lift carriage, telescopic pistons, train body/doors/skylight/wheels/rods)
    const tripOverlayGroup = new THREE.Group();
    scene.add(tripOverlayGroup);

    const cache = new Map<
      OrigSceneKey,
      {
        root: THREE.Group;
        center: THREE.Vector3;
        radius: number;
        minY: number;
        liftNodes?: Map<string, THREE.Object3D>;
      }
    >();
    const overlayCache = new Map<string, { root: THREE.Group; dynNodes: (THREE.Object3D | null)[] }>();
    const overlayLoading = new Set<string>();
    let activeOverlayKey = '';
    let activeDynRoot: THREE.Group | null = null;
    let activeDynNodes: (THREE.Object3D | null)[] = [];
    let snapFollowCam = false;

    let activeKey: OrigSceneKey | null = null;
    let loadSeq = 0;

    const boostEmissives = (root: THREE.Object3D) => {
      root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = (obj as THREE.Mesh).material as THREE.MeshStandardMaterial;
          if (m && m.emissive && (m.emissive.r > 0.05 || m.emissive.g > 0.05 || m.emissive.b > 0.05)) {
            m.emissiveIntensity = 1.45;
          }
        }
      });
    };

    const ensureTripOverlay = (infraGlb?: string | null, dynGlb?: string | null, dynNames?: string[]) => {
      const overlayKey = `${infraGlb ?? ''}|${dynGlb ?? ''}`;
      if (overlayKey === activeOverlayKey) return;
      activeOverlayKey = overlayKey;
      tripOverlayGroup.clear();
      activeDynRoot = null;
      activeDynNodes = [];

      if (!infraGlb && !dynGlb) return;

      const mountFile = (fileName: string, isDyn: boolean) => {
        const cached = overlayCache.get(fileName);
        if (cached) {
          if (activeOverlayKey !== overlayKey) return;
          if (isDyn) {
            cached.root.visible = false; // Unhide on first matrix apply so it never flashes at origin
            activeDynRoot = cached.root;
            activeDynNodes = cached.dynNodes;
          }
          tripOverlayGroup.add(cached.root);
          return;
        }
        if (overlayLoading.has(fileName)) return;
        overlayLoading.add(fileName);
        loader.load(
          `/models/${fileName}`,
          (gltf) => {
            overlayLoading.delete(fileName);
            const root = gltf.scene;
            boostEmissives(root);
            const dynNodes: (THREE.Object3D | null)[] = [];
            if (isDyn && dynNames && dynNames.length > 0) {
              for (let k = 0; k < dynNames.length; k++) {
                const node = root.getObjectByName(dynNames[k]) ?? null;
                if (node) {
                  node.matrixAutoUpdate = false;
                }
                dynNodes.push(node);
              }
            }
            overlayCache.set(fileName, { root, dynNodes });
            if (activeOverlayKey === overlayKey) {
              if (isDyn) {
                root.visible = false;
                activeDynRoot = root;
                activeDynNodes = dynNodes;
              }
              tripOverlayGroup.add(root);
            }
          },
          undefined,
          () => {
            overlayLoading.delete(fileName);
          }
        );
      };

      if (infraGlb) mountFile(infraGlb, false);
      if (dynGlb) mountFile(dynGlb, true);
    };

    // Load exact original Inspection Automaton Doll (orig_doll.glb)
    let dollGroup: THREE.Group | null = null;
    loader.load('/models/orig_doll.glb', (gltf) => {
      dollGroup = new THREE.Group();
      dollGroup.add(gltf.scene);
      scene.add(dollGroup);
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
          boostEmissives(root);
          let liftNodes: Map<string, THREE.Object3D> | undefined;
          if (key === 'manor_full') {
            liftNodes = new Map<string, THREE.Object3D>();
            root.traverse((obj) => {
              if (obj.name && obj.name.startsWith('lift_')) {
                obj.matrixAutoUpdate = false;
                liftNodes!.set(obj.name, obj);
              }
            });
          }
          const box = new THREE.Box3().setFromObject(root);
          const center = new THREE.Vector3();
          const sphere = new THREE.Sphere();
          box.getCenter(center);
          box.getBoundingSphere(sphere);
          const entry = { root, center, radius: sphere.radius, minY: box.min.y, liftNodes };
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
      let droveManorLiftFromTrip = false;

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
          snapFollowCam = true;
          loadScene(desiredKey);
        }

        const sampled = sampleSegmentBracket(seg, rem);
        const frame = sampled.frame;
        targetSpot = frame;
        isWalking = frame.walk;

        if (seg.inside) {
          // Indoor manor segment: clear outdoor trip overlay, drive all 15 manor elevator parts 1:1!
          ensureTripOverlay(null, null);
          const manorEntry = cache.get('manor_full');
          if (manorEntry?.liftNodes && sampled.a.liftMats) {
            droveManorLiftFromTrip = true;
            const matsA = sampled.a.liftMats;
            const matsB = sampled.b.liftMats ?? undefined;
            manorEntry.liftNodes.forEach((node, name) => {
              const mA = matsA[name];
              if (mA) {
                applyInterpolatedMatrix(node, mA, matsB?.[name], sampled.u);
              }
            });
          }
        } else {
          // Outdoor city segment: mount exact walkways/lift masts/viaduct/stations + animate lift cage & articulated train!
          ensureTripOverlay(seg.infraGlb, seg.dynGlb, seg.dynNames);
          if (activeDynRoot && activeDynNodes.length > 0 && sampled.a.dynMats) {
            const dynA = sampled.a.dynMats;
            const dynB = sampled.b.dynMats ?? undefined;
            for (let k = 0; k < activeDynNodes.length; k++) {
              const node = activeDynNodes[k];
              const mA = dynA[k];
              if (node && mA) {
                applyInterpolatedMatrix(node, mA, dynB?.[k], sampled.u);
              }
            }
            activeDynRoot.visible = true;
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
        ensureTripOverlay(null, null);
        targetSpot = getIdleSpot(curKey, rData, iKind, iId);
      }

      // Living 1:1 idle manor elevator cycle when viewing manor_full outside of a trip (ResidenceHallLift.State)
      if (!droveManorLiftFromTrip && activeKey === 'manor_full' && rData?.manorIdleFrames?.length) {
        const manorEntry = cache.get('manor_full');
        if (manorEntry?.liftNodes) {
          const idleDur = rData.manorIdleDuration || 28.0;
          const idleT = elapsedWall % idleDur;
          const { a, b, u } = sampleIdleLiftBracket(rData.manorIdleFrames, idleT);
          manorEntry.liftNodes.forEach((node, name) => {
            const mA = a.liftMats[name];
            if (mA) {
              applyInterpolatedMatrix(node, mA, b.liftMats[name], u);
            }
          });
        }
      }

      // Position exact 1:1 original inspection doll (exact Feet, Height, Facing — zero drift!)
      if (dollGroup) {
        if (targetSpot) {
          dollGroup.visible = true;
          const bob = isWalking
            ? Math.abs(Math.sin(elapsedWall * 7.5)) * targetSpot.h * 0.035
            : Math.sin(elapsedWall * 2.0) * targetSpot.h * 0.012;
          dollGroup.position.set(targetSpot.x, targetSpot.y + bob, targetSpot.z);
          dollGroup.scale.setScalar(targetSpot.h);
          dollGroup.rotation.y = (targetSpot.f * Math.PI) / 180;
        } else {
          dollGroup.visible = false;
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
        if (snapFollowCam) {
          camera.position.copy(desiredPos);
          controls.target.copy(desiredTarget);
          snapFollowCam = false;
        } else {
          camera.position.lerp(desiredPos, 0.14);
          controls.target.lerp(desiredTarget, 0.18);
        }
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

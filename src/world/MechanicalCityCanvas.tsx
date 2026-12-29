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
  showDoll: boolean;
}

export const MechanicalCityCanvas: React.FC<Props> = ({
  sceneKey,
  nightMode,
  autoRotate,
  cameraMode,
  showDoll,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [loading, setLoading] = useState(true);

  const propsRef = useRef({ sceneKey, nightMode, autoRotate, cameraMode, showDoll });
  propsRef.current = { sceneKey, nightMode, autoRotate, cameraMode, showDoll };

  const runtimeRef = useRef<{
    loadScene?: (key: OrigSceneKey) => void;
    applyLighting?: (night: boolean, key: OrigSceneKey) => void;
    applyCamera?: (mode: CityCameraMode, key: OrigSceneKey) => void;
  }>({});

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#132236');

    const width = container.clientWidth || 960;
    const height = container.clientHeight || 560;
    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 800);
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
    controls.maxPolarAngle = Math.PI / 2 - 0.03;
    controls.minDistance = 2;
    controls.maxDistance = 320;

    // Exact WPF CityScene 3-light rig (Ambient + Key Sun + Rim Cool)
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

    // Offline Draco + GLTF Loader
    const dracoLoader = new DRACOLoader();
    dracoLoader.setDecoderPath('/draco/');
    const loader = new GLTFLoader();
    loader.setDRACOLoader(dracoLoader);

    const stageGroup = new THREE.Group();
    scene.add(stageGroup);

    const cache = new Map<OrigSceneKey, { root: THREE.Group; center: THREE.Vector3; radius: number; minY: number }>();
    let activeKey: OrigSceneKey | null = null;
    let loadSeq = 0;

    // Original inspection doll (ResidentProps.Proxy)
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
        // Exact Figure 3 / 私邸夜景.png frontal cutaway elevation angle
        controls.target.set(center.x, center.y, center.z);
        camera.position.set(center.x, center.y + r * 0.22, center.z + r * 1.92);
      } else if (key === 'manor_exterior') {
        controls.target.set(center.x, center.y, center.z);
        camera.position.set(center.x + r * 1.25, center.y + r * 0.65, center.z + r * 1.45);
      } else if (key.startsWith('room_')) {
        // Cozy diagonal dollhouse view into the individual furnished room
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
        // Default district 3/4 isometric-style framing matching Figure 1 & 河谷夜景.png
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
      applyCamera(propsRef.current.cameraMode, key);
      setLoading(false);
    };

    const loadScene = (key: OrigSceneKey) => {
      if (activeKey === key && cache.has(key)) {
        applyLighting(propsRef.current.nightMode, key);
        applyCamera(propsRef.current.cameraMode, key);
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
          // Ensure crisp material colors & emissive warmth matching WPF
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
    const clock = new THREE.Clock();
    const animate = () => {
      animId = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();
      const { autoRotate: spin, cameraMode: camMode, showDoll: dollOn, sceneKey: curKey } = propsRef.current;

      if (dollGroup) {
        const entry = cache.get(curKey);
        const visible = dollOn && !!entry && curKey !== 'manor_empty';
        dollGroup.visible = visible;
        if (visible && entry) {
          const isRoom = curKey.startsWith('room_');
          const isManor = curKey === 'manor_full' || curKey === 'manor_exterior';
          const scale = isRoom ? 1.65 : isManor ? 1.15 : 2.3;
          dollGroup.scale.setScalar(scale);
          if (isRoom) {
            dollGroup.position.set(entry.center.x, entry.minY + 0.05 + Math.sin(t * 2.2) * 0.05, entry.center.z + 0.4);
            dollGroup.rotation.y = Math.sin(t * 0.7) * 0.45;
          } else if (isManor) {
            dollGroup.position.set(entry.center.x, entry.minY + 0.25 + Math.sin(t * 2.2) * 0.05, entry.center.z + 1.2);
            dollGroup.rotation.y = Math.sin(t * 0.7) * 0.5;
          } else {
            const ang = t * 0.35;
            const orbitR = 5.2;
            const dx = Math.cos(ang) * orbitR;
            const dz = Math.sin(ang) * orbitR;
            dollGroup.position.set(dx, 0.75 + Math.sin(t * 2.5) * 0.08, dz);
            dollGroup.rotation.y = -ang;
          }
          if (camMode === 'doll') {
            const dp = dollGroup.position;
            const dist = isRoom ? 5.2 : 11.5;
            camera.position.lerp(new THREE.Vector3(dp.x + dist * 0.7, dp.y + dist * 0.55, dp.z + dist * 0.85), 0.07);
            controls.target.lerp(new THREE.Vector3(dp.x, dp.y + 1.2, dp.z), 0.1);
          }
        }
      }

      const isCutaway = curKey === 'manor_empty' || curKey === 'manor_full';
      controls.autoRotate = spin && camMode !== 'doll' && !isCutaway;
      controls.autoRotateSpeed = 0.45;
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
    runtimeRef.current.loadScene?.(sceneKey);
  }, [sceneKey]);

  useEffect(() => {
    runtimeRef.current.applyLighting?.(nightMode, sceneKey);
  }, [nightMode, sceneKey]);

  useEffect(() => {
    runtimeRef.current.applyCamera?.(cameraMode, sceneKey);
  }, [cameraMode, sceneKey]);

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

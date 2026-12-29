import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { CityNode } from '../store/appStore';

export type CityCameraMode = 'district' | 'overview' | 'top' | 'train' | 'doll' | 'manor';

interface Props {
  nodes: CityNode[];
  previewAll: boolean;
  nightMode: boolean;
  autoRotate: boolean;
  cameraMode: CityCameraMode;
  onSelectNode?: (node: CityNode) => void;
}

export const MechanicalCityCanvas: React.FC<Props> = ({
  nodes,
  previewAll,
  nightMode,
  autoRotate,
  cameraMode,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef({ previewAll, nightMode, autoRotate, cameraMode, nodes });
  stateRef.current = { previewAll, nightMode, autoRotate, cameraMode, nodes };

  // Dynamic refs updated cleanly without rebuilding WebGL context
  const sceneObjsRef = useRef<{
    scene?: THREE.Scene;
    camera?: THREE.PerspectiveCamera;
    controls?: OrbitControls;
    sunLight?: THREE.DirectionalLight;
    hemiLight?: THREE.HemisphereLight;
    ambientLight?: THREE.AmbientLight;
    nodeGroups?: Map<string, { solid: THREE.Group; blueprint: THREE.Group }>;
    viaductGroup?: THREE.Group;
    skyLightColor?: () => void;
    applyCameraPreset?: (mode: CityCameraMode) => void;
  }>({});

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#102134');
    scene.fog = new THREE.FogExp2('#102134', 0.017);

    const width = container.clientWidth || 900;
    const height = container.clientHeight || 560;
    const camera = new THREE.PerspectiveCamera(44, width / height, 0.2, 180);
    camera.position.set(17, 13.5, 19);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.maxPolarAngle = Math.PI / 2 - 0.06;
    controls.minDistance = 5;
    controls.maxDistance = 46;
    controls.target.set(0, 2.2, -1);

    // Lighting
    const ambientLight = new THREE.AmbientLight('#7da7c8', 0.65);
    scene.add(ambientLight);
    const hemiLight = new THREE.HemisphereLight('#8dc4e6', '#16283b', 0.9);
    scene.add(hemiLight);
    const sunLight = new THREE.DirectionalLight('#ffd79a', 2.2);
    sunLight.position.set(18, 26, 14);
    scene.add(sunLight);

    const warmIslandLight = new THREE.PointLight('#ffb85c', 32, 26, 1.4);
    warmIslandLight.position.set(0, 6.2, 1.5);
    scene.add(warmIslandLight);

    const cyanRiverLight = new THREE.PointLight('#52e5df', 18, 28, 1.5);
    cyanRiverLight.position.set(-8, 3.5, 6);
    scene.add(cyanRiverLight);

    // Shared materials
    const matBrass = new THREE.MeshStandardMaterial({ color: '#d4a04a', metalness: 0.86, roughness: 0.26 });
    const matBronze = new THREE.MeshStandardMaterial({ color: '#6e502f', metalness: 0.78, roughness: 0.4 });
    const matNavy = new THREE.MeshStandardMaterial({ color: '#1b354f', metalness: 0.45, roughness: 0.42 });
    const matWater = new THREE.MeshStandardMaterial({
      color: '#175468',
      metalness: 0.55,
      roughness: 0.22,
      emissive: '#0c2d3a',
      emissiveIntensity: 0.4,
    });
    const matBlueprint = new THREE.MeshBasicMaterial({
      color: '#6ad9e8',
      wireframe: true,
      transparent: true,
      opacity: 0.34,
    });

    // 1. River Valley Water Plane
    const waterGeo = new THREE.CircleGeometry(65, 64);
    const waterMesh = new THREE.Mesh(waterGeo, matWater);
    waterMesh.rotation.x = -Math.PI / 2;
    waterMesh.position.y = -0.35;
    scene.add(waterMesh);

    // Subtle mechanical river grid ring
    const ringGrid = new THREE.PolarGridHelper(28, 12, 8, 64, '#295772', '#1c3e55');
    ringGrid.position.y = -0.3;
    scene.add(ringGrid);

    // 2. Central River Island Platform ("河心岛")
    const islandBase = new THREE.Mesh(new THREE.CylinderGeometry(6.2, 6.9, 1.1, 12), matNavy);
    islandBase.position.y = 0.05;
    scene.add(islandBase);
    const islandTrim = new THREE.Mesh(new THREE.TorusGeometry(6.28, 0.14, 12, 36), matBrass);
    islandTrim.rotation.x = Math.PI / 2;
    islandTrim.position.y = 0.62;
    scene.add(islandTrim);

    // Spinning plaza floor clockwork gears on the River Island
    const spinningGears: THREE.Object3D[] = [];
    const createFlatGear = (r: number, teeth: number, y: number, x = 0, z = 0) => {
      const grp = new THREE.Group();
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.14, 8, 28), matBrass);
      ring.rotation.x = Math.PI / 2;
      grp.add(ring);
      for (let i = 0; i < teeth; i++) {
        const a = (i / teeth) * Math.PI * 2;
        const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.34), matBrass);
        tooth.position.set(Math.cos(a) * (r + 0.16), 0, Math.sin(a) * (r + 0.16));
        tooth.rotation.y = -a;
        grp.add(tooth);
      }
      for (let s = 0; s < 4; s++) {
        const spoke = new THREE.Mesh(new THREE.BoxGeometry(r * 1.9, 0.09, 0.14), matBronze);
        spoke.rotation.y = (s * Math.PI) / 4;
        grp.add(spoke);
      }
      grp.position.set(x, y, z);
      scene.add(grp);
      spinningGears.push(grp);
      return grp;
    };
    createFlatGear(5.35, 24, 0.64, 0, 0);
    createFlatGear(2.1, 14, 0.02, -7.5, 3.5);
    createFlatGear(2.2, 14, 0.02, 8.5, -2.0);
    createFlatGear(2.4, 16, 0.02, 5.5, -9.5);
    createFlatGear(2.4, 16, 0.02, -9.5, -7.5);

    // Outer rocky shoreline silhouettes
    const shoreMat = new THREE.MeshStandardMaterial({ color: '#14263a', roughness: 0.85, metalness: 0.1 });
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      const dist = 23 + (i % 3) * 4.5;
      const rock = new THREE.Mesh(new THREE.ConeGeometry(4.2 + (i % 4), 4.5 + (i % 3) * 2.5, 6), shoreMat);
      rock.position.set(Math.cos(a) * dist, 1.4, Math.sin(a) * dist);
      rock.rotation.y = i;
      scene.add(rock);
    }

    // 3. Elevated Sky-Rail Viaduct Loop (sweeping around the island sides & north bay so the front Manor view is 100% unobstructed!)
    const railPoints = [
      new THREE.Vector3(6.6, 4.4, 8.8),
      new THREE.Vector3(10.8, 4.7, 2.5),
      new THREE.Vector3(10.2, 5.2, -4.5),
      new THREE.Vector3(5.8, 5.7, -10.8),
      new THREE.Vector3(-2.0, 5.8, -13.0),
      new THREE.Vector3(-10.4, 5.2, -7.8),
      new THREE.Vector3(-10.2, 4.6, 2.8),
      new THREE.Vector3(-6.6, 4.4, 8.8),
      new THREE.Vector3(0, 4.4, 13.8),
    ];
    const railCurve = new THREE.CatmullRomCurve3(railPoints, true, 'catmullrom', 0.45);
    const viaductGroup = new THREE.Group();
    scene.add(viaductGroup);

    const trackTube = new THREE.Mesh(new THREE.TubeGeometry(railCurve, 140, 0.24, 8, true), matNavy);
    viaductGroup.add(trackTube);
    const brassRailTop = new THREE.Mesh(new THREE.TubeGeometry(railCurve, 140, 0.09, 6, true), matBrass);
    brassRailTop.position.y = 0.24;
    viaductGroup.add(brassRailTop);

    // Support piers along the viaduct (skip center front so Manor sightline stays completely open)
    for (let i = 0; i < 14; i++) {
      const pt = railCurve.getPointAt(i / 14);
      if (pt.z > 7 && Math.abs(pt.x) < 4.5) continue;
      const pier = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.36, pt.y + 0.4, 8), matNavy);
      pier.position.set(pt.x, (pt.y - 0.4) / 2, pt.z);
      viaductGroup.add(pier);
      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.16, 8), matBrass);
      collar.position.set(pt.x, pt.y - 0.3, pt.z);
      viaductGroup.add(collar);
    }

    // 4. Starfield particles
    const starGeo = new THREE.BufferGeometry();
    const starPositions = new Float32Array(300 * 3);
    for (let i = 0; i < 300; i++) {
      const r = 38 + Math.random() * 25;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI * 0.42;
      starPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPositions[i * 3 + 1] = Math.abs(r * Math.cos(phi)) + 6;
      starPositions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    const stars = new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({ color: '#ffe5b0', size: 0.28, transparent: true, opacity: 0.78 })
    );
    scene.add(stars);

    // 5. Load Blender PBR .glb Hero Assets!
    const loader = new GLTFLoader();
    const nodeGroups = new Map<string, { solid: THREE.Group; blueprint: THREE.Group }>();
    let trainAnchor: THREE.Group | null = null;
    let dollAnchor: THREE.Group | null = null;
    let manorLiftCab: THREE.Object3D | null = null;

    const placeNodePlatform = (node: CityNode): { solid: THREE.Group; blueprint: THREE.Group } => {
      const solid = new THREE.Group();
      const blueprint = new THREE.Group();
      solid.position.set(node.x, node.elevation * 0.4, node.z);
      blueprint.position.copy(solid.position);

      if (node.kind !== 'island' && node.kind !== 'viaduct') {
        const pad = new THREE.Mesh(new THREE.CylinderGeometry(2.15, 2.45, 0.8 + node.elevation * 0.6, 8), matNavy);
        pad.position.y = -0.1;
        solid.add(pad);
        const rim = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.08, 8, 24), matBrass);
        rim.rotation.x = Math.PI / 2;
        rim.position.y = 0.35 + node.elevation * 0.3;
        solid.add(rim);

        const ghost = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.8, 3.6, 8), matBlueprint);
        ghost.position.y = 1.8;
        blueprint.add(ghost);
      }

      scene.add(solid);
      scene.add(blueprint);
      nodeGroups.set(node.id, { solid, blueprint });
      return { solid, blueprint };
    };

    stateRef.current.nodes.forEach(placeNodePlatform);

    // Load Grand Manor onto River Island (H2)
    loader.load('/models/grand_manor.glb', (gltf) => {
      const root = gltf.scene;
      root.scale.setScalar(1.05);
      root.position.set(0, 0.62, -0.4);
      root.traverse((obj) => {
        if (obj.name.includes('LiftCab')) {
          manorLiftCab = obj;
        }
      });
      const h2 = nodeGroups.get('n-h2');
      if (h2) h2.solid.add(root);
      else scene.add(root);
    });

    // Load Clockwork Tower onto tower nodes
    loader.load('/models/clockwork_tower.glb', (gltf) => {
      for (const node of stateRef.current.nodes) {
        if (node.kind !== 'tower') continue;
        const entry = nodeGroups.get(node.id);
        if (!entry) continue;
        const clone = gltf.scene.clone(true);
        clone.scale.setScalar(1.05);
        clone.position.y = 0.35;
        entry.solid.add(clone);
      }
    });

    // Load Steam Workshop onto workshop nodes
    loader.load('/models/steam_workshop.glb', (gltf) => {
      for (const node of stateRef.current.nodes) {
        if (node.kind !== 'workshop') continue;
        const entry = nodeGroups.get(node.id);
        if (!entry) continue;
        const clone = gltf.scene.clone(true);
        clone.scale.setScalar(1.15);
        clone.position.y = 0.35;
        entry.solid.add(clone);
      }
    });

    // Load Sky-Rail Train riding along the viaduct
    loader.load('/models/skyrail_train.glb', (gltf) => {
      trainAnchor = new THREE.Group();
      const train = gltf.scene;
      train.scale.setScalar(0.88);
      // Align Blender +X forward axis to Three.js +Z for lookAt
      train.rotation.y = -Math.PI / 2;
      trainAnchor.add(train);
      scene.add(trainAnchor);
    });

    // Load Clockwork Inspection Automaton ("巡检人偶") patrolling the River Island promenade
    loader.load('/models/automaton_doll.glb', (gltf) => {
      dollAnchor = new THREE.Group();
      const doll = gltf.scene;
      doll.scale.setScalar(0.92);
      dollAnchor.add(doll);
      scene.add(dollAnchor);
    });

    const applySkyMode = () => {
      const night = stateRef.current.nightMode;
      const bg = new THREE.Color(night ? '#102134' : '#b7d6e8');
      scene.background = bg;
      scene.fog = new THREE.FogExp2(night ? '#102134' : '#b7d6e8', night ? 0.017 : 0.011);
      sunLight.intensity = night ? 1.8 : 3.2;
      sunLight.color.set(night ? '#ffd18b' : '#fff5de');
      ambientLight.intensity = night ? 0.62 : 1.15;
      stars.visible = night;
      matWater.color.set(night ? '#175468' : '#2d8ba3');
    };

    const applyCameraPreset = (mode: CityCameraMode) => {
      if (mode === 'district') {
        camera.position.set(17, 13.5, 19);
        controls.target.set(0, 2.2, -1);
      } else if (mode === 'overview') {
        camera.position.set(24, 21, 24);
        controls.target.set(0, 1.5, -2.5);
      } else if (mode === 'top') {
        camera.position.set(0.1, 33, 4.5);
        controls.target.set(0, 0, -2.5);
      } else if (mode === 'manor') {
        camera.position.set(0, 4.2, 9.8);
        controls.target.set(0, 2.8, -0.4);
      }
      controls.update();
    };

    sceneObjsRef.current = {
      scene,
      camera,
      controls,
      sunLight,
      hemiLight,
      ambientLight,
      nodeGroups,
      viaductGroup,
      skyLightColor: applySkyMode,
      applyCameraPreset,
    };

    applySkyMode();

    // Animation loop
    let animId = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      animId = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();
      const { previewAll: showAll, autoRotate: spin, cameraMode: camMode, nodes: curNodes } = stateRef.current;

      // Sync built vs blueprint visibility
      for (const n of curNodes) {
        const entry = nodeGroups.get(n.id);
        if (!entry) continue;
        const active = showAll || n.built;
        entry.solid.visible = active;
        entry.blueprint.visible = !active;
      }

      // Spin plaza gears
      spinningGears.forEach((g, idx) => {
        g.rotation.y = t * (idx % 2 === 0 ? 0.25 : -0.35);
      });

      // Animate Manor central lift cab gently riding 1F -> 3F
      if (manorLiftCab) {
        manorLiftCab.position.y = 1.9 + Math.sin(t * 0.7) * 1.05;
      }

      // Move Sky-Rail Train smoothly along elevated viaduct
      if (trainAnchor) {
        const u = (t * 0.032) % 1;
        const pos = railCurve.getPointAt(u);
        const look = railCurve.getPointAt((u + 0.01) % 1);
        trainAnchor.position.set(pos.x, pos.y + 0.34, pos.z);
        trainAnchor.lookAt(look.x, look.y + 0.34, look.z);

        if (camMode === 'train') {
          const offset = new THREE.Vector3(pos.x - look.x, 0, pos.z - look.z).normalize().multiplyScalar(5.8);
          camera.position.lerp(new THREE.Vector3(pos.x + offset.x, pos.y + 3.1, pos.z + offset.z), 0.08);
          controls.target.lerp(new THREE.Vector3(pos.x, pos.y + 0.8, pos.z), 0.12);
        }
      }

      // Patrol Automaton Doll along River Island ring path
      if (dollAnchor) {
        const ang = t * 0.36;
        const r = 4.6;
        const dx = Math.cos(ang) * r;
        const dz = Math.sin(ang) * r;
        const nx = Math.cos(ang + 0.08) * r;
        const nz = Math.sin(ang + 0.08) * r;
        dollAnchor.position.set(dx, 0.64 + Math.abs(Math.sin(t * 5.2)) * 0.08, dz);
        dollAnchor.lookAt(nx, 0.64, nz);

        if (camMode === 'doll') {
          camera.position.lerp(new THREE.Vector3(dx * 1.75, 3.6, dz * 1.75), 0.07);
          controls.target.lerp(new THREE.Vector3(dx, 1.7, dz), 0.12);
        }
      }

      controls.autoRotate = spin && camMode !== 'train' && camMode !== 'doll';
      controls.autoRotateSpeed = 0.6;
      controls.update();
      renderer.render(scene, camera);
    };

    animate();

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 900;
      const h = container.clientHeight || 560;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', onResize);
      controls.dispose();
      renderer.dispose();
    };
  }, []);

  useEffect(() => {
    sceneObjsRef.current.skyLightColor?.();
  }, [nightMode]);

  useEffect(() => {
    sceneObjsRef.current.applyCameraPreset?.(cameraMode);
  }, [cameraMode]);

  return <div ref={containerRef} style={{ width: '100%', height: '100%' }} />;
};

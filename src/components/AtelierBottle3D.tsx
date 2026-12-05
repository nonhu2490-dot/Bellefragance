import { ChevronDown, ChevronUp, Layers, RotateCcw, Sparkles } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';

interface EssencePreset {
  id: 'ambre' | 'rose' | 'noir';
  label: string;
  fragranceName: string;
  inspiration: string;
  liquidHex: number;
  attenuationHex: number;
  tasselHex: number;
  swatchClass: string;
}

const ESSENCE_PRESETS: EssencePreset[] = [
  {
    id: 'ambre',
    label: "Ambre D'Or",
    fragranceName: 'GOOD BELLE',
    inspiration: 'Good Girl',
    liquidHex: 0xd1942e,
    attenuationHex: 0xc27b14,
    tasselHex: 0xc89b3c,
    swatchClass: 'bg-[#C99235]',
  },
  {
    id: 'rose',
    label: 'Rose Champagne',
    fragranceName: 'IDOL BELLE',
    inspiration: 'Idolê',
    liquidHex: 0xe2b49a,
    attenuationHex: 0xd6967a,
    tasselHex: 0xd4aa68,
    swatchClass: 'bg-[#DFAC92]',
  },
  {
    id: 'noir',
    label: 'Nuit Émeraude',
    fragranceName: 'LANCELOT',
    inspiration: 'Althair',
    liquidHex: 0x9b6622,
    attenuationHex: 0x164434,
    tasselHex: 0x0e3b2c,
    swatchClass: 'bg-[#0E3B2C]',
  },
];

// Reusable module-scoped math helpers (zero GC inside render loop)
const _vec3 = new THREE.Vector3();

function createPlaqueTexture(fragranceName: string, inspiration: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Deep Obsidian Velvet label background
    ctx.fillStyle = '#141210';
    ctx.fillRect(0, 0, 512, 512);

    // Double hairline gold frame
    ctx.strokeStyle = '#C99D4A';
    ctx.lineWidth = 6;
    ctx.strokeRect(24, 24, 464, 464);

    ctx.strokeStyle = 'rgba(201, 157, 74, 0.45)';
    ctx.lineWidth = 2;
    ctx.strokeRect(38, 38, 436, 436);

    // Monogram B
    ctx.fillStyle = '#D4AF63';
    ctx.font = '600 120px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('B', 256, 178);

    // Brand Title
    ctx.fillStyle = '#FAF8F4';
    ctx.font = '500 28px Georgia, serif';
    ctx.fillText('BELLE FRAGRANCES', 256, 232);

    // Divider line
    ctx.strokeStyle = '#C99D4A';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(136, 260);
    ctx.lineTo(376, 260);
    ctx.stroke();

    // Fragrance Name
    ctx.fillStyle = '#D4AF63';
    ctx.font = '600 34px Georgia, serif';
    ctx.fillText(fragranceName, 256, 326);

    // Subtitle
    ctx.fillStyle = '#C9C0B0';
    ctx.font = '400 18px sans-serif';
    ctx.fillText(`INSP. ${inspiration.toUpperCase()}`, 256, 368);

    ctx.fillStyle = '#9E9382';
    ctx.font = '400 16px monospace';
    ctx.fillText('PARFUM ARTESANAL · 50 ML', 256, 428);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createTravertineTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#EAE1D0';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 60; i++) {
      const y = Math.random() * 512;
      const h = 2 + Math.random() * 14;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(195, 180, 155, 0.25)' : 'rgba(255, 252, 245, 0.32)';
      ctx.fillRect(0, y, 512, h);
    }
    for (let i = 0; i < 180; i++) {
      ctx.fillStyle = 'rgba(130, 114, 90, 0.14)';
      ctx.fillRect(Math.random() * 512, Math.random() * 512, 2 + Math.random() * 10, 1.5);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 126);
    grad.addColorStop(0, 'rgba(20, 16, 12, 0.45)');
    grad.addColorStop(0.55, 'rgba(20, 16, 12, 0.14)');
    grad.addColorStop(1, 'rgba(20, 16, 12, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function AtelierBottle3D({
  onExploreFragrance,
}: {
  onExploreFragrance?: (fragranceName: string) => void;
}) {
  const mountRef = useRef<HTMLDivElement>(null);
  const [activePreset, setActivePreset] = useState<EssencePreset>(ESSENCE_PRESETS[0]);
  const [exploded, setExploded] = useState(false);
  const [dockOpen, setDockOpen] = useState(true);
  const [resetSignal, setResetSignal] = useState(0);

  const explodedRef = useRef(exploded);
  explodedRef.current = exploded;

  const presetRef = useRef(activePreset);
  presetRef.current = activePreset;

  const sceneHooksRef = useRef<{
    applyPreset: (p: EssencePreset) => void;
    resetCamera: () => void;
  } | null>(null);

  useEffect(() => {
    sceneHooksRef.current?.applyPreset(activePreset);
  }, [activePreset]);

  useEffect(() => {
    if (resetSignal > 0) {
      sceneHooksRef.current?.resetCamera();
    }
  }, [resetSignal]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    // Software WebGL Guard
    const isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const width = container.clientWidth || 800;
    const height = container.clientHeight || 520;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xf6f2ea);
    scene.fog = new THREE.FogExp2(0xf6f2ea, 0.045);

    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 60);
    camera.position.set(2.9, 2.35, 5.4);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.domElement.style.maxWidth = '100%';
    renderer.domElement.style.display = 'block';
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    // Mandatory Studio RoomEnvironment
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTexture;
    pmrem.dispose();

    // 3-Point Warm/Cool Lighting + Studio Softboxes
    const hemi = new THREE.HemisphereLight(0xfff9ef, 0xd8cbb6, 0.85);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff3dd, 2.1);
    keyLight.position.set(4.5, 6.5, 4.5);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -4;
    keyLight.shadow.camera.right = 4;
    keyLight.shadow.camera.top = 4;
    keyLight.shadow.camera.bottom = -4;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xe5f4ee, 1.1);
    rimLight.position.set(-4.5, 4.0, -3.5);
    scene.add(rimLight);

    if (!isSoftwareGl) {
      RectAreaLightUniformsLib.init();
      const softboxL = new THREE.RectAreaLight(0xfff5e4, 2.8, 3.2, 5.0);
      softboxL.position.set(-4.2, 2.8, 2.6);
      softboxL.lookAt(0, 1.4, 0);
      scene.add(softboxL);

      const softboxR = new THREE.RectAreaLight(0xd9efe6, 1.8, 2.8, 4.4);
      softboxR.position.set(4.4, 2.4, -1.8);
      softboxR.lookAt(0, 1.4, 0);
      scene.add(softboxR);
    }

    // Track disposables
    const geometries: THREE.BufferGeometry[] = [];
    const materials: THREE.Material[] = [];
    const textures: THREE.Texture[] = [];

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const travertineTex = createTravertineTexture();
    travertineTex.anisotropy = maxAniso;
    textures.push(travertineTex);

    const shadowTex = createContactShadowTexture();
    textures.push(shadowTex);

    // 1. Studio Ground & Travertine Marble Pedestal (bottom-center grounded)
    const studioFloorGeo = new THREE.PlaneGeometry(30, 30);
    const studioFloorMat = new THREE.MeshStandardMaterial({
      color: 0xf4efe5,
      roughness: 0.92,
      metalness: 0.0,
    });
    const studioFloor = new THREE.Mesh(studioFloorGeo, studioFloorMat);
    studioFloor.rotation.x = -Math.PI / 2;
    studioFloor.position.y = -0.35;
    studioFloor.receiveShadow = true;
    scene.add(studioFloor);
    geometries.push(studioFloorGeo);
    materials.push(studioFloorMat);

    const plinthGeo = new THREE.CylinderGeometry(1.75, 1.88, 0.35, 8);
    const plinthMat = new THREE.MeshStandardMaterial({
      map: travertineTex,
      roughness: 0.58,
      metalness: 0.04,
    });
    const plinth = new THREE.Mesh(plinthGeo, plinthMat);
    plinth.position.y = -0.175;
    plinth.receiveShadow = true;
    plinth.castShadow = true;
    scene.add(plinth);
    geometries.push(plinthGeo);
    materials.push(plinthMat);

    const contactGeo = new THREE.PlaneGeometry(2.3, 2.3);
    const contactMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.45,
    });
    const contactPlane = new THREE.Mesh(contactGeo, contactMat);
    contactPlane.rotation.x = -Math.PI / 2;
    contactPlane.position.y = 0.008;
    scene.add(contactPlane);
    geometries.push(contactGeo);
    materials.push(contactMat);

    // Composite 9-Part Couture Perfume Bottle Group
    const bottleGroup = new THREE.Group();
    bottleGroup.position.y = 0.01;
    scene.add(bottleGroup);

    // Materials
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.06,
      metalness: 0.0,
      transmission: isSoftwareGl ? 0 : 0.92,
      transparent: true,
      opacity: isSoftwareGl ? 0.35 : 1,
      ior: 1.54,
      thickness: 1.45,
      attenuationColor: new THREE.Color(0xfffaf0),
      attenuationDistance: 4.5,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      depthWrite: false,
    });

    const liquidMat = new THREE.MeshPhysicalMaterial({
      color: presetRef.current.liquidHex,
      roughness: 0.14,
      metalness: 0.05,
      transmission: isSoftwareGl ? 0 : 0.45,
      transparent: true,
      opacity: 0.92,
      ior: 1.38,
      attenuationColor: new THREE.Color(presetRef.current.attenuationHex),
      attenuationDistance: 1.2,
    });

    const brushedGoldMat = new THREE.MeshPhysicalMaterial({
      color: 0xd4ad5a,
      metalness: 0.95,
      roughness: 0.17,
      anisotropy: 0.8,
      anisotropyRotation: Math.PI / 2,
      clearcoat: 0.25,
    });

    const tasselMat = new THREE.MeshStandardMaterial({
      color: presetRef.current.tasselHex,
      roughness: 0.72,
      metalness: 0.18,
    });

    let plaqueTex = createPlaqueTexture(
      presetRef.current.fragranceName,
      presetRef.current.inspiration,
    );
    plaqueTex.anisotropy = maxAniso;
    textures.push(plaqueTex);

    const plaqueMat = new THREE.MeshStandardMaterial({
      map: plaqueTex,
      roughness: 0.28,
      metalness: 0.15,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });

    const tubeMat = new THREE.MeshStandardMaterial({
      color: 0xf4efe8,
      roughness: 0.2,
      transparent: true,
      opacity: 0.45,
    });

    materials.push(glassMat, liquidMat, brushedGoldMat, tasselMat, plaqueMat, tubeMat);

    // Part 1: Heavy Crystal Base Slab
    const baseShape = new THREE.Shape();
    const bw = 0.72;
    const bd = 0.46;
    const r = 0.09;
    baseShape.moveTo(-bw + r, -bd);
    baseShape.lineTo(bw - r, -bd);
    baseShape.quadraticCurveTo(bw, -bd, bw, -bd + r);
    baseShape.lineTo(bw, bd - r);
    baseShape.quadraticCurveTo(bw, bd, bw - r, bd);
    baseShape.lineTo(-bw + r, bd);
    baseShape.quadraticCurveTo(-bw, bd, -bw, bd - r);
    baseShape.lineTo(-bw, -bd + r);
    baseShape.quadraticCurveTo(-bw, -bd, -bw + r, -bd);

    const baseGlassGeo = new THREE.ExtrudeGeometry(baseShape, {
      depth: 0.24,
      bevelEnabled: true,
      bevelSegments: 3,
      steps: 1,
      bevelSize: 0.03,
      bevelThickness: 0.03,
    });
    baseGlassGeo.rotateX(-Math.PI / 2);
    const baseGlass = new THREE.Mesh(baseGlassGeo, glassMat);
    baseGlass.position.y = 0.03;
    baseGlass.renderOrder = 2;
    baseGlass.castShadow = true;
    bottleGroup.add(baseGlass);
    geometries.push(baseGlassGeo);

    // Part 2: Main Faceted Crystal Body
    const bodyGlassGeo = new THREE.ExtrudeGeometry(baseShape, {
      depth: 1.56,
      bevelEnabled: true,
      bevelSegments: 4,
      steps: 1,
      bevelSize: 0.05,
      bevelThickness: 0.05,
    });
    bodyGlassGeo.rotateX(-Math.PI / 2);
    const bodyGlass = new THREE.Mesh(bodyGlassGeo, glassMat);
    bodyGlass.position.y = 0.27;
    bodyGlass.renderOrder = 3;
    bodyGlass.castShadow = true;
    bottleGroup.add(bodyGlass);
    geometries.push(bodyGlassGeo);

    // Part 3: Inner Golden Parfum Liquid Core
    const liquidShape = new THREE.Shape();
    const lw = 0.62;
    const ld = 0.36;
    liquidShape.moveTo(-lw + 0.06, -ld);
    liquidShape.lineTo(lw - 0.06, -ld);
    liquidShape.quadraticCurveTo(lw, -ld, lw, -ld + 0.06);
    liquidShape.lineTo(lw, ld - 0.06);
    liquidShape.quadraticCurveTo(lw, ld, lw - 0.06, ld);
    liquidShape.lineTo(-lw + 0.06, ld);
    liquidShape.quadraticCurveTo(-lw, ld, -lw, ld - 0.06);
    liquidShape.lineTo(-lw, -ld + 0.06);
    liquidShape.quadraticCurveTo(-lw, -ld, -lw + 0.06, -ld);

    const liquidGeo = new THREE.ExtrudeGeometry(liquidShape, {
      depth: 1.32,
      bevelEnabled: true,
      bevelSegments: 2,
      bevelSize: 0.02,
      bevelThickness: 0.02,
    });
    liquidGeo.rotateX(-Math.PI / 2);
    const liquidMesh = new THREE.Mesh(liquidGeo, liquidMat);
    liquidMesh.position.y = 0.32;
    liquidMesh.renderOrder = 1;
    bottleGroup.add(liquidMesh);
    geometries.push(liquidGeo);

    // Part 4: Internal Dip Tube
    const dipCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 1.85, 0),
      new THREE.Vector3(0.03, 1.15, 0.02),
      new THREE.Vector3(0.16, 0.35, 0.05),
    ]);
    const dipGeo = new THREE.TubeGeometry(dipCurve, 18, 0.018, 8, false);
    const dipMesh = new THREE.Mesh(dipGeo, tubeMat);
    dipMesh.renderOrder = 1;
    bottleGroup.add(dipMesh);
    geometries.push(dipGeo);

    // Part 5: Front Gold-Framed Crest Plaque
    const plaqueGeo = new THREE.PlaneGeometry(0.92, 0.96);
    const plaqueMesh = new THREE.Mesh(plaqueGeo, plaqueMat);
    plaqueMesh.position.set(0, 1.06, 0.515);
    plaqueMesh.renderOrder = 4;
    bottleGroup.add(plaqueMesh);
    geometries.push(plaqueGeo);

    // Part 6: Brushed Gold Shoulder Collar (animated in exploded view)
    const collarPoints = [
      new THREE.Vector2(0.28, 0.0),
      new THREE.Vector2(0.32, 0.02),
      new THREE.Vector2(0.32, 0.14),
      new THREE.Vector2(0.24, 0.18),
      new THREE.Vector2(0.24, 0.25),
      new THREE.Vector2(0.18, 0.25),
    ];
    const collarGeo = new THREE.LatheGeometry(collarPoints, 36);
    const collarMesh = new THREE.Mesh(collarGeo, brushedGoldMat);
    collarMesh.position.y = 1.86;
    collarMesh.castShadow = true;
    bottleGroup.add(collarMesh);
    geometries.push(collarGeo);

    // Part 7: Micro Atomizer Head
    const nozzleGeo = new THREE.CylinderGeometry(0.13, 0.15, 0.22, 28);
    const nozzleMesh = new THREE.Mesh(nozzleGeo, brushedGoldMat);
    nozzleMesh.position.y = 2.18;
    bottleGroup.add(nozzleMesh);
    geometries.push(nozzleGeo);

    // Part 8: Couture Sculpted Cap Group (lifts smoothly when exploded / clicked)
    const capGroup = new THREE.Group();
    capGroup.position.y = 2.08;
    capGroup.layers.enable(1); // Raycast target
    bottleGroup.add(capGroup);

    const capPoints = [
      new THREE.Vector2(0.34, 0.0),
      new THREE.Vector2(0.35, 0.04),
      new THREE.Vector2(0.35, 0.44),
      new THREE.Vector2(0.41, 0.48),
      new THREE.Vector2(0.41, 0.62),
      new THREE.Vector2(0.36, 0.66),
      new THREE.Vector2(0.0, 0.66),
    ];
    const capGeo = new THREE.LatheGeometry(capPoints, 48);
    const capMesh = new THREE.Mesh(capGeo, brushedGoldMat);
    capMesh.castShadow = true;
    capMesh.layers.enable(1);
    capGroup.add(capMesh);
    geometries.push(capGeo);

    // Part 9: Silk Cord & Tassel Drape
    const cordCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.0, 1.98, 0.28),
      new THREE.Vector3(0.32, 1.94, 0.2),
      new THREE.Vector3(0.56, 1.66, 0.16),
      new THREE.Vector3(0.64, 1.28, 0.12),
    ]);
    const cordGeo = new THREE.TubeGeometry(cordCurve, 24, 0.022, 8, false);
    const cordMesh = new THREE.Mesh(cordGeo, tasselMat);
    bottleGroup.add(cordMesh);
    geometries.push(cordGeo);

    const tasselKnotGeo = new THREE.SphereGeometry(0.055, 16, 16);
    const tasselKnot = new THREE.Mesh(tasselKnotGeo, brushedGoldMat);
    tasselKnot.position.set(0.64, 1.24, 0.12);
    bottleGroup.add(tasselKnot);
    geometries.push(tasselKnotGeo);

    const tasselSkirtGeo = new THREE.ConeGeometry(0.095, 0.34, 20);
    const tasselSkirt = new THREE.Mesh(tasselSkirtGeo, tasselMat);
    tasselSkirt.position.set(0.64, 1.04, 0.12);
    bottleGroup.add(tasselSkirt);
    geometries.push(tasselSkirtGeo);

    // Instanced Golden Aroma Motes (InstancedMesh with computeBoundingSphere)
    const moteCount = 36;
    const moteGeo = new THREE.SphereGeometry(0.018, 8, 8);
    const moteMat = new THREE.MeshStandardMaterial({
      color: 0xd9b366,
      metalness: 0.7,
      roughness: 0.25,
      transparent: true,
      opacity: 0.7,
    });
    const moteMesh = new THREE.InstancedMesh(moteGeo, moteMat, moteCount);
    moteMesh.frustumCulled = false;
    const moteSeeds = Array.from({ length: moteCount }, (_, idx) => ({
      angle: (idx / moteCount) * Math.PI * 2,
      radius: 1.15 + (idx % 5) * 0.22,
      baseY: 0.3 + (idx % 7) * 0.36,
      speed: 0.22 + (idx % 4) * 0.08,
      scale: 0.65 + (idx % 3) * 0.3,
    }));
    const dummy = new THREE.Object3D();
    moteSeeds.forEach((s, i) => {
      dummy.position.set(Math.cos(s.angle) * s.radius, s.baseY, Math.sin(s.angle) * s.radius);
      dummy.scale.setScalar(s.scale);
      dummy.updateMatrix();
      moteMesh.setMatrixAt(i, dummy.matrix);
    });
    moteMesh.instanceMatrix.needsUpdate = true;
    moteMesh.computeBoundingSphere();
    scene.add(moteMesh);
    geometries.push(moteGeo);
    materials.push(moteMat);

    // OrbitControls
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 1.25, 0);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.055;
    controls.enablePan = false;
    controls.minDistance = 3.2;
    controls.maxDistance = 7.6;
    controls.minPolarAngle = 0.45;
    controls.maxPolarAngle = Math.PI / 2 - 0.06;
    controls.autoRotate = !isSoftwareGl;
    controls.autoRotateSpeed = 0.75;
    controls.update();

    // Raycasting on Cap Click -> toggles Exploded Cap view
    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);
    const pointer = new THREE.Vector2();
    let downX = 0;
    let downY = 0;

    const handlePointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };

    const handlePointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - downX, e.clientY - downY);
      if (dist > 6) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObject(capGroup, true);
      if (hits.length > 0) {
        setExploded((prev) => !prev);
      }
    };

    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);

    // Camera transition target
    let resettingCamera = false;
    controls.addEventListener('start', () => {
      resettingCamera = false;
    });

    sceneHooksRef.current = {
      applyPreset: (preset: EssencePreset) => {
        liquidMat.color.setHex(preset.liquidHex);
        liquidMat.attenuationColor.setHex(preset.attenuationHex);
        tasselMat.color.setHex(preset.tasselHex);
        const nextTex = createPlaqueTexture(preset.fragranceName, preset.inspiration);
        nextTex.anisotropy = maxAniso;
        plaqueMat.map = nextTex;
        plaqueMat.needsUpdate = true;
        plaqueTex.dispose();
        plaqueTex = nextTex;
        textures.push(nextTex);
      },
      resetCamera: () => {
        resettingCamera = true;
      },
    };

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Animation Loop with Software-WebGL afterDraw Pacing
    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed) return;
      const delta = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.getElapsedTime();

      // Smooth exponential damping for Exploded Cap & Collar
      const capTargetY = explodedRef.current ? 2.75 : 2.08;
      const collarTargetY = explodedRef.current ? 2.02 : 1.86;
      capGroup.position.y = THREE.MathUtils.damp(capGroup.position.y, capTargetY, 6, delta);
      collarMesh.position.y = THREE.MathUtils.damp(collarMesh.position.y, collarTargetY, 6, delta);

      // Gentle float on golden aroma motes
      for (let i = 0; i < moteCount; i++) {
        const s = moteSeeds[i];
        const a = s.angle + elapsed * s.speed * 0.25;
        dummy.position.set(
          Math.cos(a) * s.radius,
          s.baseY + Math.sin(elapsed * s.speed + i) * 0.14,
          Math.sin(a) * s.radius,
        );
        dummy.scale.setScalar(s.scale);
        dummy.updateMatrix();
        moteMesh.setMatrixAt(i, dummy.matrix);
      }
      moteMesh.instanceMatrix.needsUpdate = true;

      if (resettingCamera) {
        _vec3.set(2.9, 2.35, 5.4);
        camera.position.x = THREE.MathUtils.damp(camera.position.x, _vec3.x, 5, delta);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _vec3.y, 5, delta);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _vec3.z, 5, delta);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, 1.25, 5, delta);
        if (camera.position.distanceTo(_vec3) < 0.03) resettingCamera = false;
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    tick();

    const handleResize = () => {
      if (!container || disposed) return;
      const w = container.clientWidth || 800;
      const h = container.clientHeight || 520;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);
    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(handleResize) : null;
    resizeObserver?.observe(container);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', handleResize);
      resizeObserver?.disconnect();
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      controls.dispose();
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
      envTexture.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <section className="border-b border-[#E5DEC9] dark:border-[#2F2A24] bg-[#F6F2EA] dark:bg-[#161412]">
      <div className="max-w-[1280px] mx-auto px-6 py-14 md:py-16 space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <span className="text-[11px] uppercase tracking-[0.24em] text-[#B88A3B] font-medium">
              L’Atelier 360° · Experiência Interativa
            </span>
            <h2 className="font-serif-display text-3xl md:text-[42px] font-medium text-[#161412] dark:text-[#F6F1E7] leading-tight">
              O Frasco Escultural em{' '}
              <span className="font-editorial-italic text-[#0E3B2C] dark:text-[#D1A654]">
                Cristal & Ouro Escovado
              </span>
            </h2>
          </div>
          <p className="text-xs text-[#5C5346] dark:text-[#B6AA99] max-w-sm leading-relaxed">
            Gire o flacon em 360°, aproxime os detalhes em vidro lapidado ou toque na tampa dourada para revelar o atomizador.
          </p>
        </div>

        {/* Dedicated 3D Viewport with Collapsible Bottom Control Dock (Zero Side-Panel Occlusion & No backdrop-blur) */}
        <div className="relative h-[460px] md:h-[540px] w-full rounded-2xl border border-[#E5DEC9] dark:border-[#2F2A24] overflow-hidden bg-[#F6F2EA]">
          <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

          {/* Minimal Top-Left Spec Label (solid surface, no backdrop-blur over WebGL) */}
          <div className="pointer-events-none absolute top-4 left-4 rounded-xl bg-[#FAF8F4]/95 border border-[#E5DEC9] px-4 py-2.5 text-xs text-[#161412] shadow-sm">
            <div className="font-serif-display font-semibold text-base tracking-wide">
              {activePreset.fragranceName}
            </div>
            <div className="text-[11px] text-[#5C5346]">
              Inspiração: {activePreset.inspiration} · 50ml Extrait Parfum
            </div>
          </div>

          {/* Collapsible Bottom Control Dock */}
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 w-[min(780px,94%)] flex flex-col items-center">
            <button
              type="button"
              onClick={() => setDockOpen((prev) => !prev)}
              className="px-4 py-1.5 rounded-t-full text-[11px] font-medium bg-[#FAF8F4] border border-b-0 border-[#E5DEC9] text-[#5C5346] hover:text-[#161412] flex items-center gap-1.5 cursor-pointer"
            >
              {dockOpen ? (
                <>
                  <ChevronDown className="w-3.5 h-3.5" />
                  <span>Ocultar Controles</span>
                </>
              ) : (
                <>
                  <ChevronUp className="w-3.5 h-3.5" />
                  <span>Mostrar Controles 3D</span>
                </>
              )}
            </button>

            {dockOpen && (
              <div className="w-full rounded-2xl bg-[#FAF8F4]/95 border border-[#E5DEC9] px-5 py-3 flex flex-wrap items-center justify-between gap-3 shadow-md">
                {/* Essence Swatches */}
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[11px] font-medium text-[#5C5346] mr-1">Essência:</span>
                  {ESSENCE_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => setActivePreset(preset)}
                      className={`px-3.5 py-1.5 rounded-full text-xs flex items-center gap-2 border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        activePreset.id === preset.id
                          ? 'border-[#0E3B2C] bg-white text-[#161412] font-medium shadow-xs'
                          : 'border-[#E5DEC9] bg-transparent text-[#5C5346] hover:text-[#161412]'
                      }`}
                    >
                      <span className={`w-2.5 h-2.5 rounded-full ${preset.swatchClass}`} />
                      <span>{preset.label}</span>
                    </button>
                  ))}
                </div>

                {/* Action Controls */}
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setExploded((prev) => !prev)}
                    className={`px-4 py-1.5 rounded-full text-xs font-medium border flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                      exploded
                        ? 'bg-[#0E3B2C] text-[#FAF8F4] border-[#0E3B2C]'
                        : 'bg-white text-[#161412] border-[#E5DEC9] hover:border-[#0E3B2C]'
                    }`}
                  >
                    <Layers className="w-3.5 h-3.5" />
                    <span>{exploded ? 'Fechar Tampa' : 'Vista Explodida'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setResetSignal((n) => n + 1)}
                    aria-label="Resetar ângulo da câmera 3D"
                    className="p-2 rounded-full bg-white border border-[#E5DEC9] text-[#5C5346] hover:text-[#161412] cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>

                  {onExploreFragrance && (
                    <button
                      type="button"
                      onClick={() => onExploreFragrance(activePreset.fragranceName)}
                      className="px-4 py-1.5 rounded-full text-xs font-medium bg-[#B88A3B] text-[#FAF8F4] hover:opacity-90 flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Ver Perfume</span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

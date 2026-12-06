import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { Compass, Info, X } from 'lucide-react';
import { MoonlitShorelineBackdrop } from '../MoonlitShorelineBackdrop';
import styles from './MoonlitShoreline3D.module.css';

export type ShorelineLandmarkId = 'notes' | 'memories' | 'letter' | 'sound';
export type ShorelineCameraPreset = 'overview' | 'moon' | 'frame' | 'water';

interface MoonlitShoreline3DProps {
  mode?: 'stage' | 'backdrop';
  heroPhotoUrl?: string;
  activePreset?: ShorelineCameraPreset;
  onPresetChange?: (preset: ShorelineCameraPreset) => void;
  onInspectLandmark?: (landmark: ShorelineLandmarkId) => void;
}

const CAMERA_PRESETS: Record<
  ShorelineCameraPreset,
  { label: string; pos: [number, number, number]; look: [number, number, number] }
> = {
  overview: { label: 'Cove Overview', pos: [0, 3.6, 13.5], look: [0.5, 1.35, -14] },
  moon: { label: 'Moon Horizon', pos: [-1.4, 2.9, 11.2], look: [4.2, 4.1, -28] },
  frame: { label: 'Keepsake Frame', pos: [0.85, 2.25, 9.2], look: [3.2, 1.35, 3.2] },
  water: { label: "Water's Edge", pos: [-0.8, 1.55, 8.8], look: [1.8, 1.1, -18] },
};

const LANDMARK_LABELS: Record<ShorelineLandmarkId, string> = {
  notes: 'Shore Lantern · Notes & Petals',
  memories: 'Driftwood Keepsake Frame · Chapter Photos',
  letter: 'Tide Buoy · Open Note',
  sound: 'Horizon Tide Shell · Chapter Audio',
};

function canUseWebGL(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  try {
    const testCanvas = document.createElement('canvas');
    const gl =
      testCanvas.getContext('webgl2', { powerPreference: 'low-power' }) ||
      testCanvas.getContext('webgl', { powerPreference: 'low-power' }) ||
      testCanvas.getContext('experimental-webgl');
    return Boolean(gl);
  } catch {
    return false;
  }
}

function buildMoonCanvasTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(104, 96, 12, 128, 128, 126);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.55, '#e8f1fb');
    grad.addColorStop(0.86, '#b7d4f2');
    grad.addColorStop(1, '#7ea8d8');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);

    const maria = [
      [88, 92, 26, 0.14],
      [152, 82, 22, 0.12],
      [118, 146, 30, 0.1],
      [164, 152, 18, 0.13],
      [74, 156, 15, 0.09],
    ];
    for (const [mx, my, mr, ma] of maria) {
      ctx.fillStyle = `rgba(100, 128, 165, ${ma})`;
      ctx.beginPath();
      ctx.arc(mx, my, mr, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildGlowSpriteTexture(innerColor: string, midColor: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(128, 128, 8, 128, 128, 128);
    g.addColorStop(0, innerColor);
    g.addColorStop(0.32, midColor);
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildEmptyFramePlaqueTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 384;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const bg = ctx.createLinearGradient(0, 0, 512, 384);
    bg.addColorStop(0, '#07172d');
    bg.addColorStop(1, '#0d2647');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 512, 384);

    ctx.strokeStyle = 'rgba(186, 230, 253, 0.35)';
    ctx.lineWidth = 4;
    ctx.strokeRect(20, 20, 472, 344);

    ctx.fillStyle = '#bae6fd';
    ctx.font = '600 22px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('Shoreline Keepsake Frame', 256, 156);

    ctx.fillStyle = 'rgba(226, 232, 240, 0.82)';
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText('No hero photograph selected yet.', 256, 198);
    ctx.fillText('Tap to choose a real photo from Our Archive', 256, 226);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export const MoonlitShoreline3D: React.FC<MoonlitShoreline3DProps> = ({
  mode = 'stage',
  heroPhotoUrl,
  activePreset: controlledPreset,
  onPresetChange,
  onInspectLandmark,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglFailed, setWebglFailed] = useState<boolean>(() => !canUseWebGL());
  const [internalPreset, setInternalPreset] = useState<ShorelineCameraPreset>('overview');
  const [hoveredLandmark, setHoveredLandmark] = useState<ShorelineLandmarkId | null>(null);
  const [showAttribution, setShowAttribution] = useState<boolean>(false);

  const activePreset = controlledPreset ?? internalPreset;
  const targetPresetRef = useRef<ShorelineCameraPreset>(activePreset);
  const onInspectRef = useRef(onInspectLandmark);
  const photoMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const emptyPlaqueTexRef = useRef<THREE.CanvasTexture | null>(null);
  const loadedPhotoTexRef = useRef<THREE.Texture | null>(null);

  useEffect(() => {
    targetPresetRef.current = activePreset;
  }, [activePreset]);

  useEffect(() => {
    onInspectRef.current = onInspectLandmark;
  }, [onInspectLandmark]);

  // Swap 3D keepsake photo texture dynamically without recreating the WebGL context
  useEffect(() => {
    const mat = photoMatRef.current;
    if (!mat) return;

    const cleanUrl = (heroPhotoUrl || '').trim();
    if (!cleanUrl) {
      if (loadedPhotoTexRef.current) {
        loadedPhotoTexRef.current.dispose();
        loadedPhotoTexRef.current = null;
      }
      if (emptyPlaqueTexRef.current) {
        mat.map = emptyPlaqueTexRef.current;
        mat.emissiveMap = emptyPlaqueTexRef.current;
        mat.needsUpdate = true;
      }
      return;
    }

    let cancelled = false;
    const loader = new THREE.TextureLoader();
    loader.load(
      cleanUrl,
      (tex) => {
        if (cancelled) {
          tex.dispose();
          return;
        }
        tex.colorSpace = THREE.SRGBColorSpace;
        if (loadedPhotoTexRef.current) {
          loadedPhotoTexRef.current.dispose();
        }
        loadedPhotoTexRef.current = tex;
        mat.map = tex;
        mat.emissiveMap = tex;
        mat.needsUpdate = true;
      },
      undefined,
      () => {
        if (!cancelled && emptyPlaqueTexRef.current) {
          mat.map = emptyPlaqueTexRef.current;
          mat.emissiveMap = emptyPlaqueTexRef.current;
          mat.needsUpdate = true;
        }
      }
    );

    return () => {
      cancelled = true;
    };
  }, [heroPhotoUrl, webglFailed]);

  useEffect(() => {
    if (webglFailed) return;
    const container = mountRef.current;
    if (!container) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: 'high-performance',
        alpha: false,
      });
    } catch {
      queueMicrotask(() => setWebglFailed(true));
      return;
    }

    const getDimensions = () => {
      const w = container.clientWidth || window.innerWidth || 360;
      const h = container.clientHeight || window.innerHeight || 320;
      return { w, h, isMobile: window.innerWidth < 768 };
    };

    const { w: initW, h: initH, isMobile: initMobile } = getDimensions();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, initMobile ? 1.35 : 1.75));
    renderer.setSize(initW, initH);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.domElement.className = styles.webglCanvas;
    renderer.domElement.setAttribute('data-shoreline-renderer', 'webgl');
    renderer.domElement.setAttribute(
      'aria-label',
      'Interactive 3D Moonlit Shoreline coastal scene'
    );
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglFailed(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#030a18');
    scene.fog = new THREE.FogExp2('#07172d', 0.0115);

    const camera = new THREE.PerspectiveCamera(48, initW / Math.max(1, initH), 0.1, 240);
    camera.position.set(...CAMERA_PRESETS.overview.pos);

    const disposables: { dispose: () => void }[] = [];
    const register = <T extends { dispose: () => void }>(item: T): T => {
      disposables.push(item);
      return item;
    };

    // 1. Atmospheric Night Fjord Sky Dome (gradient zenith -> misty horizon inspired by Brofjorden CC0)
    const skyGeo = register(new THREE.SphereGeometry(140, 32, 20));
    const skyMat = register(
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: {
          uTopColor: { value: new THREE.Color('#020714') },
          uMidColor: { value: new THREE.Color('#081b36') },
          uHorizonColor: { value: new THREE.Color('#193f66') },
        },
        vertexShader: `
          varying vec3 vWorldPos;
          void main() {
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vWorldPos = wp.xyz;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: `
          uniform vec3 uTopColor;
          uniform vec3 uMidColor;
          uniform vec3 uHorizonColor;
          varying vec3 vWorldPos;
          void main() {
            float h = clamp(normalize(vWorldPos).y, 0.0, 1.0);
            vec3 col = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.24, h));
            col = mix(col, uTopColor, smoothstep(0.2, 0.72, h));
            gl_FragColor = vec4(col, 1.0);
          }
        `,
      })
    );
    scene.add(new THREE.Mesh(skyGeo, skyMat));

    // 2. 3D Starfield
    const starCount = initMobile ? 260 : 520;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const s1 = ((i * 73 + 17) % 197) / 197;
      const s2 = ((i * 43 + 11) % 151) / 151;
      const theta = s1 * Math.PI * 2;
      const phi = 0.08 + s2 * 1.15;
      const r = 105;
      starPos[i * 3] = Math.cos(theta) * Math.cos(phi) * r;
      starPos[i * 3 + 1] = Math.sin(phi) * r + 4;
      starPos[i * 3 + 2] = Math.sin(theta) * Math.cos(phi) * r - 18;
    }
    const starGeo = register(new THREE.BufferGeometry());
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const starMat = register(
      new THREE.PointsMaterial({
        color: '#dbeafe',
        size: initMobile ? 0.52 : 0.44,
        transparent: true,
        opacity: 0.78,
        fog: false,
      })
    );
    scene.add(new THREE.Points(starGeo, starMat));

    // 3. Luminous Moon + Lunar Corona + Moonlight Illumination
    const moonPos = new THREE.Vector3(12, 18.5, -64);
    const moonTex = register(buildMoonCanvasTexture());
    const moonGeo = register(new THREE.SphereGeometry(3.4, 28, 28));
    const moonMat = register(
      new THREE.MeshBasicMaterial({
        map: moonTex,
        fog: false,
      })
    );
    const moonMesh = new THREE.Mesh(moonGeo, moonMat);
    moonMesh.position.copy(moonPos);
    scene.add(moonMesh);

    const haloTex = register(
      buildGlowSpriteTexture('rgba(224, 242, 254, 0.85)', 'rgba(125, 211, 252, 0.24)')
    );
    const haloMat = register(
      new THREE.SpriteMaterial({
        map: haloTex,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      })
    );
    const moonHalo = new THREE.Sprite(haloMat);
    moonHalo.position.copy(moonPos);
    moonHalo.scale.set(22, 22, 1);
    scene.add(moonHalo);

    const hemiLight = new THREE.HemisphereLight('#7dd3fc', '#0b182c', 0.58);
    scene.add(hemiLight);

    const moonDirLight = new THREE.DirectionalLight('#dceeff', 1.45);
    moonDirLight.position.copy(moonPos);
    scene.add(moonDirLight);

    // 4. Custom GLSL Moonlit Ocean with Waves, Specular Lunar Path & Interactive Ripples
    const oceanGeo = register(
      new THREE.PlaneGeometry(160, 110, initMobile ? 72 : 140, initMobile ? 48 : 92)
    );
    oceanGeo.rotateX(-Math.PI / 2);

    const rippleUniform = [
      new THREE.Vector4(0, 0, -999, 0),
      new THREE.Vector4(0, 0, -999, 0),
      new THREE.Vector4(0, 0, -999, 0),
      new THREE.Vector4(0, 0, -999, 0),
    ];
    let rippleWriteIdx = 0;

    const oceanMat = register(
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uMoonDir: { value: moonPos.clone().normalize() },
          uDeepColor: { value: new THREE.Color('#04152a') },
          uShallowColor: { value: new THREE.Color('#0d3154') },
          uSkyColor: { value: new THREE.Color('#193f66') },
          uMoonSpecColor: { value: new THREE.Color('#e8f4ff') },
          uRipples: { value: rippleUniform },
        },
        vertexShader: `
          uniform float uTime;
          uniform vec4 uRipples[4];
          varying vec3 vWorldPos;
          varying float vWaveHeight;

          void main() {
            vec3 pos = position;
            float w1 = sin(pos.x * 0.24 + pos.z * 0.31 + uTime * 1.15) * 0.14;
            float w2 = cos(pos.x * 0.52 - pos.z * 0.44 + uTime * 1.45) * 0.08;
            float w3 = sin(pos.z * 0.95 + uTime * 1.9) * 0.04;
            float rippleBoost = 0.0;
            for (int i = 0; i < 4; i++) {
              float age = uTime - uRipples[i].z;
              if (age > 0.0 && age < 4.5) {
                float dist = distance(pos.xz, uRipples[i].xy);
                rippleBoost += sin(dist * 3.8 - age * 6.5) * exp(-dist * 0.45) * exp(-age * 0.75) * 0.11;
              }
            }
            float h = w1 + w2 + w3 + rippleBoost;
            pos.y += h;
            vec4 wp = modelMatrix * vec4(pos, 1.0);
            vWorldPos = wp.xyz;
            vWaveHeight = h;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: `
          uniform float uTime;
          uniform vec3 uMoonDir;
          uniform vec3 uDeepColor;
          uniform vec3 uShallowColor;
          uniform vec3 uSkyColor;
          uniform vec3 uMoonSpecColor;
          uniform vec4 uRipples[4];
          varying vec3 vWorldPos;
          varying float vWaveHeight;

          void main() {
            float dx = cos(vWorldPos.x * 0.24 + vWorldPos.z * 0.31 + uTime * 1.15) * 0.042
                     - sin(vWorldPos.x * 0.52 - vWorldPos.z * 0.44 + uTime * 1.45) * 0.046
                     + sin(vWorldPos.x * 2.1 + uTime * 2.2) * 0.025;
            float dz = cos(vWorldPos.x * 0.24 + vWorldPos.z * 0.31 + uTime * 1.15) * 0.052
                     + cos(vWorldPos.z * 0.95 + uTime * 1.9) * 0.048
                     + cos(vWorldPos.z * 2.6 - uTime * 1.8) * 0.024;

            for (int i = 0; i < 4; i++) {
              float age = uTime - uRipples[i].z;
              if (age > 0.0 && age < 4.5) {
                vec2 d = vWorldPos.xz - uRipples[i].xy;
                float dist = length(d) + 0.001;
                float amp = cos(dist * 3.8 - age * 6.5) * exp(-dist * 0.45) * exp(-age * 0.75) * 0.14;
                dx += (d.x / dist) * amp;
                dz += (d.y / dist) * amp;
              }
            }

            vec3 n = normalize(vec3(-dx, 1.0, -dz));
            vec3 viewDir = normalize(cameraPosition - vWorldPos);
            float fresnel = pow(1.0 - max(dot(viewDir, n), 0.0), 3.6);

            float shoreBlend = smoothstep(-28.0, 5.0, vWorldPos.z);
            vec3 waterBase = mix(uDeepColor, uShallowColor, shoreBlend * 0.55);
            vec3 reflected = mix(waterBase, uSkyColor, clamp(fresnel * 0.75, 0.0, 0.85));

            vec3 halfVec = normalize(uMoonDir + viewDir);
            float shimmerTight = pow(max(dot(n, halfVec), 0.0), 115.0);
            float shimmerBroad = pow(max(dot(n, halfVec), 0.0), 20.0);
            float glitter = (shimmerTight * 1.45 + shimmerBroad * 0.22);

            float distFog = smoothstep(22.0, 88.0, length(cameraPosition - vWorldPos));
            vec3 col = reflected + uMoonSpecColor * glitter + vec3(0.06, 0.14, 0.22) * max(vWaveHeight, 0.0);
            col = mix(col, uSkyColor, distFog * 0.72);
            gl_FragColor = vec4(col, 1.0);
          }
        `,
      })
    );
    const oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
    oceanMesh.position.set(0, -0.05, -45);
    scene.add(oceanMesh);

    // 5. 3D Sculpted Shoreline Sandbar & Damp Surf Edge
    const sandSegX = initMobile ? 48 : 88;
    const sandSegZ = initMobile ? 28 : 44;
    const sandGeo = register(new THREE.PlaneGeometry(54, 24, sandSegX, sandSegZ));
    sandGeo.rotateX(-Math.PI / 2);
    const sandPosAttr = sandGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < sandPosAttr.count; i++) {
      const vx = sandPosAttr.getX(i);
      const vz = sandPosAttr.getZ(i);
      const shoreCurve = Math.sin(vx * 0.14) * 1.35 + Math.cos(vx * 0.07) * 0.7;
      const distFromWater = vz - shoreCurve;
      const y =
        distFromWater < -1.2
          ? -0.65
          : Math.max(-0.5, (distFromWater + 1.2) * 0.12) +
            Math.sin(vx * 0.26 + vz * 0.35) * 0.08 +
            Math.pow(Math.abs(vx) * 0.055, 2.0) * 0.24;
      sandPosAttr.setY(i, y);
    }
    sandGeo.computeVertexNormals();
    const sandMat = register(
      new THREE.MeshStandardMaterial({
        color: '#1b2b42',
        roughness: 0.78,
        metalness: 0.08,
      })
    );
    const sandMesh = new THREE.Mesh(sandGeo, sandMat);
    sandMesh.position.set(0, 0, 10.5);
    scene.add(sandMesh);

    // Gentle foam line along cove shore
    const foamGeo = register(new THREE.RingGeometry(15.2, 16.0, initMobile ? 36 : 64, 1, Math.PI * 0.14, Math.PI * 0.72));
    foamGeo.rotateX(-Math.PI / 2);
    const foamMat = register(
      new THREE.MeshBasicMaterial({
        color: '#bae6fd',
        transparent: true,
        opacity: 0.22,
        side: THREE.DoubleSide,
      })
    );
    const foamMesh = new THREE.Mesh(foamGeo, foamMat);
    foamMesh.position.set(0, 0.02, 16.6);
    scene.add(foamMesh);

    // 6. Nordic Coastal Granite Headlands & Wind-Swaying Pines
    const rockMat = register(
      new THREE.MeshStandardMaterial({
        color: '#0b182b',
        roughness: 0.9,
        metalness: 0.06,
        flatShading: true,
      })
    );
    const buildHeadland = (x: number, z: number, sx: number, sy: number, sz: number, seed: number) => {
      const geo = register(new THREE.IcosahedronGeometry(1, 2));
      const posAttr = geo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < posAttr.count; i++) {
        const vx = posAttr.getX(i);
        const vy = posAttr.getY(i);
        const vz = posAttr.getZ(i);
        const ridge =
          0.78 +
          0.22 * Math.sin(vx * 3.7 + seed) * Math.cos(vz * 3.1 - seed) +
          0.12 * Math.sin(vy * 5.2 + vx * 2.4);
        posAttr.setXYZ(i, vx * ridge, (vy > 0 ? vy * 1.05 : vy * 0.65) * ridge, vz * ridge);
      }
      geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo, rockMat);
      mesh.position.set(x, sy * 0.28 - 0.55, z);
      mesh.scale.set(sx, sy, sz);
      scene.add(mesh);
    };
    buildHeadland(-18, -14, 11.5, 4.3, 13.5, 0.7);
    buildHeadland(-25, -28, 15.5, 5.6, 18.0, 2.1);
    buildHeadland(20, -16, 12.2, 4.6, 14.0, 3.4);
    buildHeadland(28, -32, 16.0, 6.0, 19.0, 4.9);

    const trunkMat = register(new THREE.MeshStandardMaterial({ color: '#1b1615', roughness: 0.95 }));
    const needleMat = register(new THREE.MeshStandardMaterial({ color: '#0b222e', roughness: 0.85 }));
    const pineTrees: { group: THREE.Group; phase: number }[] = [];
    const addPine = (x: number, y: number, z: number, scale: number, phase: number) => {
      const group = new THREE.Group();
      group.position.set(x, y, z);
      const trunk = new THREE.Mesh(register(new THREE.CylinderGeometry(0.11 * scale, 0.16 * scale, 1.4 * scale, 6)), trunkMat);
      trunk.position.y = 0.7 * scale;
      group.add(trunk);
      for (let tier = 0; tier < 3; tier++) {
        const cone = new THREE.Mesh(
          register(new THREE.ConeGeometry((0.95 - tier * 0.22) * scale, (1.4 - tier * 0.18) * scale, 7)),
          needleMat
        );
        cone.position.y = (1.35 + tier * 0.72) * scale;
        group.add(cone);
      }
      scene.add(group);
      pineTrees.push({ group, phase });
    };
    addPine(-12.5, 0.55, -2.5, 1.05, 0.4);
    addPine(-14.2, 0.9, -4.8, 1.25, 1.2);
    addPine(-10.4, 0.45, 0.6, 0.9, 2.0);
    addPine(12.2, 0.6, -2.2, 1.15, 0.8);
    addPine(14.5, 1.0, -5.2, 1.32, 1.7);
    addPine(9.8, 0.35, 1.8, 0.85, 2.4);

    // 7. Raycasted Interactive 3D World Landmarks
    const interactiveMeshes: THREE.Object3D[] = [];
    const tagLandmark = (obj: THREE.Object3D, landmarkId: ShorelineLandmarkId) => {
      obj.userData.landmarkId = landmarkId;
      obj.traverse((child) => {
        child.userData.landmarkId = landmarkId;
      });
      interactiveMeshes.push(obj);
    };

    // (a) Warm Shore Lantern -> Notes & Petals
    const lanternGroup = new THREE.Group();
    lanternGroup.position.set(-3.4, 0.35, 3.6);
    const woodMat = register(new THREE.MeshStandardMaterial({ color: '#3b281c', roughness: 0.9 }));
    const post = new THREE.Mesh(register(new THREE.CylinderGeometry(0.08, 0.1, 2.1, 8)), woodMat);
    post.position.y = 1.05;
    lanternGroup.add(post);
    const arm = new THREE.Mesh(register(new THREE.BoxGeometry(0.55, 0.08, 0.08)), woodMat);
    arm.position.set(0.24, 2.04, 0);
    lanternGroup.add(arm);
    const lanternGlassMat = register(
      new THREE.MeshStandardMaterial({
        color: '#fef3c7',
        emissive: '#f59e0b',
        emissiveIntensity: 1.55,
        roughness: 0.3,
      })
    );
    const lanternGlass = new THREE.Mesh(register(new THREE.CylinderGeometry(0.16, 0.14, 0.32, 8)), lanternGlassMat);
    lanternGlass.position.set(0.46, 1.82, 0);
    lanternGroup.add(lanternGlass);
    const lanternLight = new THREE.PointLight('#fbbf24', 3.4, 9.5, 1.8);
    lanternLight.position.set(0.46, 1.82, 0);
    lanternGroup.add(lanternLight);
    scene.add(lanternGroup);
    tagLandmark(lanternGroup, 'notes');

    // (b) Driftwood Keepsake Photo Frame -> Real Archive Photo / Picker
    const frameGroup = new THREE.Group();
    frameGroup.position.set(3.2, 0.32, 3.2);
    frameGroup.rotation.y = -0.34;
    const brassMat = register(
      new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.48, metalness: 0.45 })
    );
    const frameStand = new THREE.Mesh(register(new THREE.CylinderGeometry(0.07, 0.1, 1.45, 8)), woodMat);
    frameStand.position.y = 0.72;
    frameGroup.add(frameStand);
    const frameBoard = new THREE.Mesh(register(new THREE.BoxGeometry(2.1, 1.55, 0.12)), brassMat);
    frameBoard.position.y = 1.38;
    frameGroup.add(frameBoard);

    const emptyPlaque = register(buildEmptyFramePlaqueTexture());
    emptyPlaqueTexRef.current = emptyPlaque;
    const photoMat = register(
      new THREE.MeshStandardMaterial({
        map: emptyPlaque,
        emissiveMap: emptyPlaque,
        roughness: 0.45,
        metalness: 0.05,
        emissive: '#dbeafe',
        emissiveIntensity: 0.32,
      })
    );
    photoMatRef.current = photoMat;
    if (heroPhotoUrl && heroPhotoUrl.trim()) {
      const initLoader = new THREE.TextureLoader();
      initLoader.load(
        heroPhotoUrl.trim(),
        (tex) => {
          tex.colorSpace = THREE.SRGBColorSpace;
          loadedPhotoTexRef.current = tex;
          photoMat.map = tex;
          photoMat.emissiveMap = tex;
          photoMat.needsUpdate = true;
        },
        undefined,
        () => {}
      );
    }
    const photoFace = new THREE.Mesh(register(new THREE.PlaneGeometry(1.9, 1.35)), photoMat);
    photoFace.position.set(0, 1.38, 0.068);
    frameGroup.add(photoFace);
    scene.add(frameGroup);
    tagLandmark(frameGroup, 'memories');

    // (c) Moonlit Message Buoy -> Chapter Note
    const buoyGroup = new THREE.Group();
    buoyGroup.position.set(-1.35, 0.02, -0.45);
    const buoyMat = register(
      new THREE.MeshStandardMaterial({
        color: '#bae6fd',
        emissive: '#38bdf8',
        emissiveIntensity: 0.75,
        roughness: 0.28,
        transparent: true,
        opacity: 0.9,
      })
    );
    const buoyBody = new THREE.Mesh(register(new THREE.CapsuleGeometry(0.18, 0.36, 6, 12)), buoyMat);
    buoyBody.rotation.z = 0.25;
    buoyGroup.add(buoyBody);
    scene.add(buoyGroup);
    tagLandmark(buoyGroup, 'letter');

    // (d) Horizon Sound Shell Marker -> Nighttide Audio
    const shellGroup = new THREE.Group();
    shellGroup.position.set(1.5, 0.16, 1.8);
    const shellMat = register(
      new THREE.MeshStandardMaterial({
        color: '#7dd3fc',
        emissive: '#0ea5e9',
        emissiveIntensity: 0.85,
        roughness: 0.32,
        metalness: 0.2,
      })
    );
    const shellRing = new THREE.Mesh(register(new THREE.TorusGeometry(0.32, 0.06, 10, 24)), shellMat);
    shellRing.position.y = 0.38;
    shellGroup.add(shellRing);
    scene.add(shellGroup);
    tagLandmark(shellGroup, 'sound');

    // 8. Bounded Drag Orbit + Raycast Clicks & Ocean Water Ripples
    let dragOffsetAzimuth = 0;
    let dragOffsetElevation = 0;
    let targetAzimuth = 0;
    let targetElevation = 0;
    let isDragging = false;
    let dragStartX = 0;
    let dragStartY = 0;
    let dragMovedPx = 0;

    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    const currentCamPos = new THREE.Vector3(...CAMERA_PRESETS.overview.pos);
    const currentLookPos = new THREE.Vector3(...CAMERA_PRESETS.overview.look);
    let elapsedClock = 0;

    const updateNdc = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
    };

    const handlePointerDown = (e: PointerEvent) => {
      isDragging = true;
      dragStartX = e.clientX;
      dragStartY = e.clientY;
      dragMovedPx = 0;
    };

    const handlePointerMove = (e: PointerEvent) => {
      updateNdc(e.clientX, e.clientY);
      if (isDragging) {
        const dx = e.clientX - dragStartX;
        const dy = e.clientY - dragStartY;
        dragMovedPx = Math.max(dragMovedPx, Math.hypot(dx, dy));
        dragStartX = e.clientX;
        dragStartY = e.clientY;
        targetAzimuth = THREE.MathUtils.clamp(targetAzimuth - dx * 0.0045, -0.55, 0.55);
        targetElevation = THREE.MathUtils.clamp(targetElevation + dy * 0.0032, -0.18, 0.34);
        return;
      }

      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(interactiveMeshes, true);
      const hitId = (hits[0]?.object?.userData?.landmarkId as ShorelineLandmarkId | undefined) || null;
      setHoveredLandmark((prev) => (prev === hitId ? prev : hitId));
      renderer.domElement.style.cursor = hitId ? 'pointer' : 'grab';
    };

    const handlePointerUp = (e: PointerEvent) => {
      const wasClick = isDragging && dragMovedPx < 7;
      isDragging = false;
      if (!wasClick) return;

      updateNdc(e.clientX, e.clientY);
      raycaster.setFromCamera(pointerNdc, camera);
      const landmarkHits = raycaster.intersectObjects(interactiveMeshes, true);
      const landmarkId = landmarkHits[0]?.object?.userData?.landmarkId as
        | ShorelineLandmarkId
        | undefined;
      if (landmarkId) {
        onInspectRef.current?.(landmarkId);
        return;
      }

      const waterHits = raycaster.intersectObject(oceanMesh, false);
      if (waterHits[0]) {
        const pt = waterHits[0].point;
        rippleUniform[rippleWriteIdx].set(pt.x, pt.z - oceanMesh.position.z, elapsedClock, 1);
        rippleWriteIdx = (rippleWriteIdx + 1) % rippleUniform.length;
      }
    };

    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerup', handlePointerUp, { passive: true });

    const resizeHandler = () => {
      const { w, h, isMobile } = getDimensions();
      camera.aspect = w / Math.max(1, h);
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.35 : 1.75));
      renderer.setSize(w, h);
    };

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(resizeHandler);
      resizeObserver.observe(container);
    }
    window.addEventListener('resize', resizeHandler);

    let rafId = 0;
    let lastTime = performance.now();

    const renderTick = (nowMs: number) => {
      if (document.visibilityState === 'hidden') {
        lastTime = nowMs;
        if (!prefersReducedMotion) {
          rafId = window.requestAnimationFrame(renderTick);
        }
        return;
      }

      const dt = Math.min(0.05, (nowMs - lastTime) / 1000);
      lastTime = nowMs;
      if (!prefersReducedMotion) {
        elapsedClock += dt;
      }

      oceanMat.uniforms.uTime.value = elapsedClock;
      foamMesh.position.z = 16.6 + Math.sin(elapsedClock * 0.72) * 0.45;
      buoyGroup.position.y = 0.04 + Math.sin(elapsedClock * 1.45) * 0.08;
      buoyGroup.rotation.z = Math.sin(elapsedClock * 1.1) * 0.14;
      shellGroup.rotation.y = elapsedClock * 0.45;
      lanternLight.intensity = 3.2 + Math.sin(elapsedClock * 3.1) * 0.25;

      for (const tree of pineTrees) {
        tree.group.rotation.z = Math.sin(elapsedClock * 0.8 + tree.phase) * 0.025;
      }

      dragOffsetAzimuth += (targetAzimuth - dragOffsetAzimuth) * 0.08;
      dragOffsetElevation += (targetElevation - dragOffsetElevation) * 0.08;

      const presetCfg = CAMERA_PRESETS[targetPresetRef.current] || CAMERA_PRESETS.overview;
      const desiredPos = new THREE.Vector3(
        presetCfg.pos[0] + dragOffsetAzimuth * 5.2,
        Math.max(1.0, presetCfg.pos[1] + dragOffsetElevation * 2.2),
        presetCfg.pos[2]
      );
      const desiredLook = new THREE.Vector3(
        presetCfg.look[0] + dragOffsetAzimuth * 4.5,
        presetCfg.look[1] - dragOffsetElevation * 1.6,
        presetCfg.look[2]
      );

      currentCamPos.lerp(desiredPos, 0.075);
      currentLookPos.lerp(desiredLook, 0.075);
      camera.position.copy(currentCamPos);
      camera.lookAt(currentLookPos);

      renderer.render(scene, camera);
      if (!prefersReducedMotion) {
        rafId = window.requestAnimationFrame(renderTick);
      }
    };

    renderTick(performance.now());

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
      window.removeEventListener('resize', resizeHandler);
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      if (loadedPhotoTexRef.current) {
        loadedPhotoTexRef.current.dispose();
        loadedPhotoTexRef.current = null;
      }
      for (const item of disposables) {
        item.dispose();
      }
      renderer.dispose();
      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [webglFailed]);

  const handleSelectPreset = (preset: ShorelineCameraPreset) => {
    setInternalPreset(preset);
    onPresetChange?.(preset);
  };

  if (mode === 'backdrop') {
    if (webglFailed) {
      return <MoonlitShorelineBackdrop />;
    }
    return <div ref={mountRef} className={styles.backdropShell} aria-hidden="true" />;
  }

  return (
    <div className={styles.stageShell}>
      {webglFailed ? (
        <MoonlitShorelineBackdrop contained />
      ) : (
        <div ref={mountRef} style={{ width: '100%', height: '100%' }} />
      )}

      <div className={styles.topBar}>
        <div className={styles.topLeftPill}>
          <Compass className="w-3.5 h-3.5 text-sky-300" />
          <span>{webglFailed ? '2D Coastal Atmosphere' : 'Interactive 3D Moonlit Cove'}</span>
        </div>

        <button
          type="button"
          onClick={() => setShowAttribution((prev) => !prev)}
          className={styles.infoToggleBtn}
          aria-expanded={showAttribution}
        >
          <Info className="w-3.5 h-3.5" />
          <span>Visual Reference</span>
        </button>
      </div>

      {showAttribution && (
        <div className={styles.attributionCard} role="dialog" aria-label="Shoreline visual reference">
          <div className={styles.attributionHeader}>
            <strong style={{ fontSize: '12px', color: '#f0f9ff' }}>
              3D Coastal Artistic Recreation
            </strong>
            <button
              type="button"
              onClick={() => setShowAttribution(false)}
              style={{
                background: 'transparent',
                border: 0,
                color: '#94a3b8',
                cursor: 'pointer',
              }}
              aria-label="Close visual reference notice"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className={styles.attributionThumbRow}>
            <img
              src="/assets/shoreline/shoreline_reference_moonlit.jpg"
              alt="Real moonlit fjord photograph reference"
              className={styles.attributionThumb}
            />
            <p className={styles.attributionCopy}>
              Palette and moonlight reflection geometry inspired by real photo{' '}
              <em>“Waxing half moon over Brofjorden 1”</em> by W.carter (CC0 1.0, Wikimedia Commons).
              Rendered as a 3D artistic coastal recreation, not a claimed memory location.
            </p>
          </div>
        </div>
      )}

      <div className={styles.bottomOverlay}>
        <div className={styles.presetGroup} role="group" aria-label="Camera views">
          {(Object.keys(CAMERA_PRESETS) as ShorelineCameraPreset[]).map((presetKey) => (
            <button
              key={presetKey}
              type="button"
              onClick={() => handleSelectPreset(presetKey)}
              className={`${styles.presetBtn} ${
                activePreset === presetKey ? styles.presetBtnActive : ''
              }`}
            >
              {CAMERA_PRESETS[presetKey].label}
            </button>
          ))}
        </div>

        {hoveredLandmark && (
          <div className={styles.hoverToast}>{LANDMARK_LABELS[hoveredLandmark]}</div>
        )}
      </div>
    </div>
  );
};


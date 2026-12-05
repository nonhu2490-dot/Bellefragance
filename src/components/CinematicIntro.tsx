import gsap from 'gsap';
import { ArrowRight } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

interface CinematicIntroProps {
  onComplete: () => void;
}

const SILK_VERTEX_SHADER = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

// Volumetric dark obsidian-emerald silk veil with liquid champagne-gold caustics
const SILK_FRAGMENT_SHADER = `
  precision highp float;
  varying vec2 vUv;
  uniform float uTime;
  uniform vec2 uMouse;
  uniform vec2 uResolution;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float fbm(vec2 p) {
    float val = 0.0;
    float amp = 0.5;
    mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
    for (int i = 0; i < 4; i++) {
      val += amp * noise(p);
      p = rot * p * 2.02;
      amp *= 0.5;
    }
    return val;
  }

  void main() {
    vec2 uv = vUv;
    float aspect = uResolution.x / max(1.0, uResolution.y);
    vec2 st = (uv - 0.5) * vec2(aspect, 1.0);

    vec2 pointer = (uMouse - 0.5) * 0.35;
    float t = uTime * 0.22;

    float q = fbm(st * 1.45 + vec2(t * 0.6, -t * 0.4) + pointer);
    float r = fbm(st * 2.1 + vec2(q * 1.35, t * 0.35) - pointer * 0.6);
    float fold = sin(st.x * 2.4 + st.y * 1.2 + r * 4.2 + t) * 0.5 + 0.5;

    vec3 obsidian = vec3(0.043, 0.039, 0.036);
    vec3 emerald = vec3(0.055, 0.215, 0.160);
    vec3 champagneGold = vec3(0.84, 0.66, 0.34);

    // Soft radial focus behind the open free-floating title
    float distCenter = length(st * vec2(0.75, 1.1));
    float spotlight = exp(-distCenter * distCenter * 1.6);

    vec3 col = mix(obsidian, emerald * 0.72, smoothstep(0.28, 0.88, r) * 0.68);
    float caustic = pow(fold, 4.2) * spotlight * (0.45 + 0.55 * q);
    col += champagneGold * caustic * 0.36;

    // Subtle specular sheen drift
    float sheen = smoothstep(0.68, 0.96, q * fold) * spotlight;
    col += vec3(0.96, 0.88, 0.72) * sheen * 0.12;

    // Gentle edge vignette so title stays crystal clear
    float vignette = smoothstep(1.38, 0.25, distCenter);
    col *= mix(0.55, 1.0, vignette);

    gl_FragColor = vec4(col, 1.0);
  }
`;

const MIST_VERTEX_SHADER = `
  attribute float aScale;
  attribute float aPhase;
  uniform float uTime;
  uniform float uPixelRatio;
  uniform vec2 uMouse;
  varying float vAlpha;

  void main() {
    vec3 pos = position;
    pos.y += mod(uTime * 0.08 + aPhase, 2.4) - 1.2;
    pos.x += sin(uTime * 0.35 + aPhase * 6.28) * 0.14 + (uMouse.x - 0.5) * 0.22;
    pos.z += cos(uTime * 0.28 + aPhase * 4.0) * 0.1;

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    gl_PointSize = aScale * uPixelRatio * (18.0 / max(1.0, -mvPosition.z));

    float fadeY = 1.0 - smoothstep(0.7, 1.25, abs(pos.y));
    vAlpha = fadeY * (0.28 + 0.45 * (0.5 + 0.5 * sin(uTime * 0.9 + aPhase * 12.0)));
  }
`;

const MIST_FRAGMENT_SHADER = `
  precision mediump float;
  varying float vAlpha;

  void main() {
    float dist = length(gl_PointCoord - vec2(0.5));
    if (dist > 0.5) discard;
    float soft = pow(1.0 - dist * 2.0, 2.2);
    vec3 goldDust = vec3(0.91, 0.76, 0.47);
    gl_FragColor = vec4(goldDust, soft * vAlpha);
  }
`;

const BELLE_LETTERS = ['B', 'E', 'L', 'L', 'E'];

export function CinematicIntro({ onComplete }: CinematicIntroProps) {
  const overlayRef = useRef<HTMLDivElement>(null);
  const webglMountRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const progressBarRef = useRef<HTMLDivElement>(null);

  const [isExiting, setIsExiting] = useState(false);
  const exitingRef = useRef(false);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const triggerExit = useCallback(() => {
    if (exitingRef.current) return;
    exitingRef.current = true;
    setIsExiting(true);

    const overlayEl = overlayRef.current;
    const contentEl = contentRef.current;

    if (!overlayEl || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      onCompleteRef.current();
      return;
    }

    const exitTl = gsap.timeline({
      onComplete: () => onCompleteRef.current(),
    });

    if (contentEl) {
      exitTl.to(contentEl, {
        y: -44,
        opacity: 0,
        filter: 'blur(8px)',
        duration: 0.65,
        ease: 'power3.in',
      });
    }

    exitTl.to(
      overlayEl,
      {
        clipPath: 'inset(0% 0% 100% 0%)',
        duration: 0.95,
        ease: 'power4.inOut',
      },
      '-=0.35',
    );
  }, []);

  // Lock page scroll while intro curtain is active
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  // Three.js Volumetric Silk + Golden Fragrance Mist Backdrop
  useEffect(() => {
    const container = webglMountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    const pixelRatio = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
      alpha: false,
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(width, height);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 20);
    camera.position.z = 2.6;

    // 1. Full-bleed Silk Veil Shader Plane
    const silkGeo = new THREE.PlaneGeometry(2, 2);
    const silkUniforms = {
      uTime: { value: 0 },
      uMouse: { value: new THREE.Vector2(0.5, 0.5) },
      uResolution: { value: new THREE.Vector2(width * pixelRatio, height * pixelRatio) },
    };
    const silkMat = new THREE.ShaderMaterial({
      uniforms: silkUniforms,
      vertexShader: SILK_VERTEX_SHADER,
      fragmentShader: SILK_FRAGMENT_SHADER,
      depthWrite: false,
      depthTest: false,
    });
    const silkMesh = new THREE.Mesh(silkGeo, silkMat);
    silkMesh.renderOrder = 0;
    scene.add(silkMesh);

    // 2. Floating Golden Perfume Mist Particles
    const particleCount = 130;
    const positions = new Float32Array(particleCount * 3);
    const scales = new Float32Array(particleCount);
    const phases = new Float32Array(particleCount);

    for (let i = 0; i < particleCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 4.4;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 2.4;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 1.4;
      scales[i] = 0.8 + Math.random() * 2.4;
      phases[i] = Math.random();
    }

    const mistGeo = new THREE.BufferGeometry();
    mistGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    mistGeo.setAttribute('aScale', new THREE.BufferAttribute(scales, 1));
    mistGeo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

    const mistUniforms = {
      uTime: { value: 0 },
      uPixelRatio: { value: pixelRatio },
      uMouse: { value: new THREE.Vector2(0.5, 0.5) },
    };
    const mistMat = new THREE.ShaderMaterial({
      uniforms: mistUniforms,
      vertexShader: MIST_VERTEX_SHADER,
      fragmentShader: MIST_FRAGMENT_SHADER,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mistPoints = new THREE.Points(mistGeo, mistMat);
    mistPoints.renderOrder = 1;
    scene.add(mistPoints);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const targetMouse = new THREE.Vector2(0.5, 0.5);
    const currentMouse = new THREE.Vector2(0.5, 0.5);

    const onPointerMove = (e: PointerEvent) => {
      targetMouse.set(
        e.clientX / Math.max(1, window.innerWidth),
        1 - e.clientY / Math.max(1, window.innerHeight),
      );
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(1, entry.contentRect.width);
      const h = Math.max(1, entry.contentRect.height);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      silkUniforms.uResolution.value.set(w * pixelRatio, h * pixelRatio);
    });
    resizeObserver.observe(container);

    let disposed = false;
    let frameId = 0;
    const clock = new THREE.Clock();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (status === gl.UNSIGNALED) {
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
      const delta = Math.min(0.05, clock.getDelta());
      const elapsed = clock.elapsedTime;

      const dampFactor = 1 - Math.exp(-3.2 * delta);
      currentMouse.lerp(targetMouse, dampFactor);

      silkUniforms.uTime.value = elapsed;
      silkUniforms.uMouse.value.copy(currentMouse);
      mistUniforms.uTime.value = elapsed;
      mistUniforms.uMouse.value.copy(currentMouse);

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('pointermove', onPointerMove);
      resizeObserver.disconnect();
      silkGeo.dispose();
      silkMat.dispose();
      mistGeo.dispose();
      mistMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  // GSAP Editorial Choreography + Auto Curtain Reveal
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const quickTimer = window.setTimeout(() => triggerExit(), 700);
      return () => window.clearTimeout(quickTimer);
    }

    const ctx = gsap.context(() => {
      const tl = gsap.timeline();

      tl.fromTo(
        '.intro-eyebrow',
        { opacity: 0, y: 14, letterSpacing: '0.52em' },
        { opacity: 1, y: 0, letterSpacing: '0.36em', duration: 0.9, ease: 'power3.out' },
      )
        .fromTo(
          '.intro-letter',
          { yPercent: 115, opacity: 0, filter: 'blur(10px)' },
          {
            yPercent: 0,
            opacity: 1,
            filter: 'blur(0px)',
            duration: 1.05,
            stagger: 0.08,
            ease: 'power4.out',
          },
          '-=0.55',
        )
        .fromTo(
          '.intro-fragrances',
          { opacity: 0, y: 18, letterSpacing: '0.68em' },
          {
            opacity: 1,
            y: 0,
            letterSpacing: '0.42em',
            duration: 1.05,
            ease: 'power3.out',
          },
          '-=0.65',
        )
        .fromTo(
          '.intro-filament',
          { scaleX: 0, opacity: 0 },
          { scaleX: 1, opacity: 1, duration: 0.8, ease: 'power3.inOut' },
          '-=0.55',
        )
        .fromTo(
          '.intro-slogan',
          { opacity: 0, y: 10 },
          { opacity: 1, y: 0, duration: 0.75, ease: 'power2.out' },
          '-=0.45',
        );

      if (progressBarRef.current) {
        gsap.fromTo(
          progressBarRef.current,
          { scaleX: 0 },
          { scaleX: 1, duration: 3.1, ease: 'none' },
        );
      }
    }, overlayRef);

    const autoRevealTimer = window.setTimeout(() => {
      triggerExit();
    }, 3150);

    return () => {
      ctx.revert();
      window.clearTimeout(autoRevealTimer);
    };
  }, [triggerExit]);

  // Allow keyboard Escape / Enter to reveal immediately
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
        triggerExit();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [triggerExit]);

  return (
    <div
      ref={overlayRef}
      style={{ clipPath: 'inset(0% 0% 0% 0%)' }}
      className="fixed inset-0 z-50 bg-[#0D0B0A] text-[#FAF8F4] flex flex-col justify-between overflow-hidden select-none"
      aria-label="Introdução Belle Fragrances"
    >
      {/* Dedicated WebGL Three.js Canvas Mount */}
      <div
        ref={webglMountRef}
        aria-hidden="true"
        className="absolute inset-0 z-0 pointer-events-none"
      />

      {/* Top Subtle Maison Coordinate */}
      <div className="relative z-10 max-w-[1280px] w-full mx-auto px-6 pt-8 flex items-center justify-between text-[10px] sm:text-[11px] uppercase tracking-[0.28em] text-[#E5DEC9]/65">
        <span>Maison de Haute Parfumerie</span>
        <span className="font-mono-num hidden sm:inline">Salvador · Brasil</span>
      </div>

      {/* Center Stage: Open, Unframed, Monumental Typography (Zero boxes, circles, or borders) */}
      <div
        ref={contentRef}
        className="relative z-10 w-full px-4 sm:px-8 flex flex-col items-center justify-center text-center"
      >
        <p className="intro-eyebrow text-[10px] sm:text-xs uppercase tracking-[0.36em] text-[#E3BC73] font-medium mb-4 sm:mb-6">
          Haute Parfumerie Artesanal
        </p>

        {/* BELLE Monumental Staggered Serif Display */}
        <div className="overflow-hidden py-1">
          <h1
            className="font-serif-display font-medium uppercase leading-[0.88] tracking-[0.14em] sm:tracking-[0.18em] flex items-center justify-center flex-nowrap"
            style={{ fontSize: 'clamp(3.6rem, 12.5vw, 9.75rem)' }}
          >
            {BELLE_LETTERS.map((letter, idx) => (
              <span
                key={`${letter}-${idx}`}
                className="intro-letter inline-block bg-gradient-to-b from-[#FFF9EE] via-[#F2D9A2] to-[#C4943F] bg-clip-text text-transparent drop-shadow-[0_12px_36px_rgba(0,0,0,0.65)]"
              >
                {letter}
              </span>
            ))}
          </h1>
        </div>

        {/* FRAGRANCES Wide Editorial Subtitle */}
        <div
          className="intro-fragrances font-serif-display uppercase text-[#F2ECE1]/92 mt-2 sm:mt-4 tracking-[0.42em]"
          style={{ fontSize: 'clamp(0.95rem, 2.5vw, 1.95rem)' }}
        >
          Fragrances
        </div>

        {/* Free Horizon Gold Filament (not a box or frame) */}
        <div
          aria-hidden="true"
          className="intro-filament w-28 sm:w-44 h-[1px] bg-gradient-to-r from-transparent via-[#E3BC73] to-transparent my-6 sm:my-7 origin-center"
        />

        <p className="intro-slogan font-editorial-italic text-lg sm:text-2xl text-[#E5DEC9]/88 max-w-lg">
          Sua essência, sua beleza, sua marca.
        </p>
      </div>

      {/* Bottom Discreet Transition Action & Hairline Progress */}
      <div className="relative z-10 max-w-[1280px] w-full mx-auto px-6 pb-8 space-y-5">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
          <span className="text-[11px] uppercase tracking-[0.22em] text-[#E5DEC9]/55">
            Coleção Parfum 50ml
          </span>

          <button
            type="button"
            disabled={isExiting}
            onClick={triggerExit}
            className="inline-flex items-center gap-2.5 px-6 py-2.5 rounded-full border border-[#E3BC73]/45 bg-[#161412]/50 hover:bg-[#E3BC73] text-xs font-medium tracking-[0.14em] uppercase text-[#FAF8F4] hover:text-[#11100E] transition-colors cursor-pointer"
          >
            <span>Entrar na Boutique</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="w-full h-[1px] bg-[#FAF8F4]/12 overflow-hidden">
          <div
            ref={progressBarRef}
            className="w-full h-full bg-gradient-to-r from-[#0E3B2C] via-[#E3BC73] to-[#FAF8F4] origin-left"
          />
        </div>
      </div>
    </div>
  );
}

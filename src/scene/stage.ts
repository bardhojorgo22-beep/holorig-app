/**
 * Stage: renderer, camera, orbit controls, studio lighting (Poly Haven CC0 HDRI + key / rim lights),
 * the dark grid floor, the glowing stand (Lens HoloBase) and post-processing:
 *   - selective bloom: a half-resolution pass where every surface outputs only its emitted light (ARGB strips,
 *     fan rings, the stand, red/amber issue tints), so lit white panels never glow;
 *   - subtle GTAO ambient occlusion, SMAA anti-aliasing, a soft contact shadow under the PC.
 * Ported from the AR Lens web port and adapted to live in any container (home hero / builder pane).
 * ?low=1 (opts.low): no post-processing, no shadows, pixel ratio 1. Quality also steps down by itself
 * (AO off, then pixel ratio 1) if the frame rate stays low.
 */
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { HDRLoader } from "three/examples/jsm/loaders/HDRLoader.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { GTAOPass } from "three/examples/jsm/postprocessing/GTAOPass.js";
import { SMAAPass } from "three/examples/jsm/postprocessing/SMAAPass.js";
import { globalUniforms } from "./materials";

export const PC_HALF_HEIGHT_CM = 10;
export const FLOOR_Y = -PC_HALF_HEIGHT_CM - 0.2;
const BG = 0x07090e;
const BASE_RGB = new THREE.Color(0.37, 0.92, 0.83);
const BASE_RGB_SOFT = new THREE.Color(0.55, 0.75, 1.0);

export interface StageOptions {
  low: boolean;
  /** Home hero: slower camera, no zoom. */
  hero?: boolean;
  hdrUrl?: string;
}

export class Stage {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  readonly controls: OrbitControls;
  readonly pcRoot = new THREE.Group();
  readonly base = new THREE.Group();
  readonly low: boolean;
  private baseSpin: THREE.Object3D;
  private baseMats: THREE.ShaderMaterial[] = [];
  private composer: EffectComposer | null = null;
  private bloom: UnrealBloomPass | null = null;
  private bloomComposer: EffectComposer | null = null;
  private gtao: GTAOPass | null = null;
  private floorMat!: THREE.ShaderMaterial;
  private contact!: THREE.Mesh;
  /** "high" = AO + bloom + SMAA at device pixel ratio; "medium" = no AO; "low" = also pixel ratio 1. */
  quality: "high" | "medium" | "low" = "high";
  /** Resolves when the environment lighting is ready. */
  envReady!: Promise<void>;
  private host: HTMLElement;
  private ro: ResizeObserver;

  constructor(host: HTMLElement, opts: StageOptions) {
    this.host = host;
    this.low = opts.low;
    const r = new THREE.WebGLRenderer({ antialias: opts.low, powerPreference: "high-performance", alpha: false });
    // 1.5 is the sweet spot with SMAA: 2x costs ~1.8x the GPU time for edges SMAA already cleans up (measured, DEVLOG)
    r.setPixelRatio(opts.low ? 1 : Math.min(window.devicePixelRatio, 1.5));
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.0;
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.shadowMap.enabled = !opts.low;
    r.shadowMap.type = THREE.PCFShadowMap;
    r.domElement.setAttribute("aria-label", "3D view of the PC build");
    r.domElement.setAttribute("role", "img");
    host.appendChild(r.domElement);
    this.renderer = r;

    this.scene.background = new THREE.Color(BG);
    this.scene.fog = new THREE.Fog(BG, 220, 520);
    // Studio lighting from the CC0 HDRI. View3D.load awaits it before the first frame (the PC is revealed lit),
    // so there's no placeholder environment to build and throw away (one less blocking PMREM pass at startup).
    this.envReady = new Promise<void>((done) => {
      const fallback = () => {
        const pmrem = new THREE.PMREMGenerator(r);
        this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
        this.scene.environmentIntensity = 0.8;
        pmrem.dispose();
        done();
      };
      if (!opts.hdrUrl) return fallback();
      new HDRLoader().load(
        opts.hdrUrl,
        (tex) => {
          tex.mapping = THREE.EquirectangularReflectionMapping;
          const pmrem = new THREE.PMREMGenerator(r);
          this.scene.environment = pmrem.fromEquirectangular(tex).texture;
          pmrem.dispose();
          tex.dispose();
          this.scene.environmentIntensity = 0.9;
          this.scene.environmentRotation.set(0, Math.PI * 0.35, 0);
          done();
        },
        undefined,
        fallback
      );
    });

    this.camera = new THREE.PerspectiveCamera(32, 1, 1, 2000);
    this.camera.position.set(34, 12, 70);
    this.controls = new OrbitControls(this.camera, r.domElement);
    this.controls.target.set(0, -0.5, 0);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.minDistance = 30;
    this.controls.maxDistance = 150;
    this.controls.maxPolarAngle = Math.PI * 0.53;
    this.controls.minPolarAngle = Math.PI * 0.12;
    this.controls.enablePan = false;
    this.controls.zoomSpeed = 0.8;
    this.controls.rotateSpeed = 0.7;
    if (opts.hero) {
      this.controls.enableZoom = false;
      this.controls.autoRotate = true;
      this.controls.autoRotateSpeed = 0.9;
    }
    this.controls.update();

    // soft studio key light (casts the contact shadows), a cool rim and a warm fill
    const key = new THREE.DirectionalLight(0xffffff, 1.5);
    key.position.set(18, 42, 30);
    key.castShadow = !opts.low;
    key.shadow.mapSize.set(2048, 2048);
    const sc = key.shadow.camera;
    sc.left = -40; sc.right = 40; sc.top = 40; sc.bottom = -40; sc.near = 5; sc.far = 120;
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.04;
    key.shadow.radius = 4;
    this.scene.add(key);
    const rim = new THREE.DirectionalLight(0x8fd8ff, 0.7);
    rim.position.set(-30, 20, -30);
    this.scene.add(rim);
    const fill = new THREE.DirectionalLight(0xffe6cc, 0.25);
    fill.position.set(30, 5, -10);
    this.scene.add(fill);

    this.makeFloor();
    this.scene.add(this.pcRoot);
    this.base.position.y = FLOOR_Y + 0.06;
    this.scene.add(this.base);
    this.baseSpin = this.makeBase();

    if (!opts.low) {
      // emitted light only, half resolution: the bloom source
      this.bloomComposer = new EffectComposer(r, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType }));
      this.bloomComposer.renderToScreen = false;
      this.bloomComposer.addPass(new RenderPass(this.scene, this.camera));
      this.bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.75, 0.5, 0.0);
      this.bloomComposer.addPass(this.bloom);

      this.composer = new EffectComposer(r, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType }));
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      if (!opts.hero) {
        this.gtao = new GTAOPass(this.scene, this.camera, 1, 1);
        this.gtao.blendIntensity = 0.55;
        this.gtao.updateGtaoMaterial({ radius: 1.4, distanceExponent: 1.5, thickness: 1, scale: 1, samples: 12 });
        this.gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, rings: 2, samples: 8 });
        this.composer.addPass(this.gtao);
      }
      const mix = new ShaderPass(
        new THREE.ShaderMaterial({
          uniforms: { baseTexture: { value: null }, bloomTexture: { value: this.bloomComposer.renderTarget2.texture } },
          vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
          fragmentShader: `uniform sampler2D baseTexture; uniform sampler2D bloomTexture; varying vec2 vUv;
            void main(){ gl_FragColor = texture2D(baseTexture, vUv) + vec4(texture2D(bloomTexture, vUv).rgb, 0.0); }`,
        }),
        "baseTexture"
      );
      this.composer.addPass(mix);
      this.composer.addPass(new OutputPass());
      this.composer.addPass(new SMAAPass());
    }
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(host);
    this.resize();
  }

  private makeFloor(): void {
    const geo = new THREE.PlaneGeometry(1200, 1200);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.ShaderMaterial({
      uniforms: { uBase: { value: new THREE.Color(0x14171d) }, uLine: { value: new THREE.Color(0x2a2f38) }, uFog: { value: new THREE.Color(BG) }, uEmissiveOnly: globalUniforms.uEmissiveOnly },
      vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
      fragmentShader: `varying vec3 vW; uniform vec3 uBase; uniform vec3 uLine; uniform vec3 uFog; uniform float uEmissiveOnly;
        float grid(vec2 p, float s, float w){ vec2 g = abs(fract(p/s - 0.5) - 0.5) * s; vec2 fw = fwidth(p) * 1.2; vec2 l = 1.0 - smoothstep(vec2(w), vec2(w) + fw, g); return max(l.x, l.y); }
        void main(){
          float d = length(vW.xz);
          float major = grid(vW.xz, 25.0, 0.16);
          float minor = grid(vW.xz, 5.0, 0.05) * 0.4;
          vec3 c = mix(uBase, uLine, max(major, minor));
          c *= mix(1.0, 0.5, smoothstep(50.0, 320.0, d));
          c += vec3(0.02, 0.05, 0.05) * (1.0 - smoothstep(0.0, 34.0, d));
          c = mix(c, uFog, smoothstep(180.0, 480.0, d));
          gl_FragColor = vec4(c * (1.0 - uEmissiveOnly), 1.0);
          #include <colorspace_fragment>
        }`,
    });
    const floor = new THREE.Mesh(geo, mat);
    floor.position.y = FLOOR_Y;
    floor.userData.noPick = true;
    this.scene.add(floor);
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(140, 140).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: 0.5 }));
    sh.position.y = FLOOR_Y + 0.01;
    sh.receiveShadow = true;
    sh.userData.noPick = true;
    this.scene.add(sh);
    // soft contact shadow: a blurred dark footprint right under the PC (sized by setContactShadow)
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const g = c.getContext("2d")!;
    const grad = g.createRadialGradient(64, 64, 8, 64, 64, 64);
    grad.addColorStop(0, "rgba(0,0,0,0.75)");
    grad.addColorStop(0.55, "rgba(0,0,0,0.35)");
    grad.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(c);
    this.contact = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false, color: 0xffffff })
    );
    this.contact.position.y = FLOOR_Y + 0.03;
    this.contact.scale.set(26, 1, 14);
    this.contact.renderOrder = 1;
    this.contact.userData.noPick = true;
    this.scene.add(this.contact);
  }

  /** Size the contact shadow to the PC's footprint (cm). */
  setContactShadow(width: number, depth: number, visible = true): void {
    this.contact.scale.set(width * 1.35, 1, depth * 1.6);
    this.contact.visible = visible;
  }

  /** HoloBase: faint light pool, three thin rings, a slow dashed ring. */
  private makeBase(): THREE.Object3D {
    const ringMat = (col: THREE.Color, alpha: number, dashes = 0) => {
      const m = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { uCol: { value: col }, uA: { value: alpha }, uLevel: { value: 1 }, uDash: { value: dashes } },
        vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
        fragmentShader: `varying vec2 vUv; uniform vec3 uCol; uniform float uA; uniform float uLevel; uniform float uDash;
          void main(){ float edge = sin(vUv.y * 3.14159); float a = uA * uLevel * (0.35 + 0.65 * edge);
            if (uDash > 0.0) { float f = fract(vUv.x * uDash); a *= step(0.45, f); }
            gl_FragColor = vec4(uCol * a * 2.4, 1.0); }`,
      });
      this.baseMats.push(m);
      return m;
    };
    const ring = (r: number, w: number, col: THREE.Color, a: number, dashes = 0) => {
      const g = new THREE.RingGeometry(r - w / 2, r + w / 2, 128, 1);
      const pos = g.attributes.position;
      const uv = g.attributes.uv;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i), y = pos.getY(i);
        uv.setXY(i, Math.atan2(y, x) / (Math.PI * 2) + 0.5, (Math.sqrt(x * x + y * y) - (r - w / 2)) / w);
      }
      g.rotateX(-Math.PI / 2);
      const m = new THREE.Mesh(g, ringMat(col, a, dashes));
      m.userData.noPick = true;
      m.renderOrder = 1;
      return m;
    };
    const pool = new THREE.Mesh(
      new THREE.CircleGeometry(15, 64).rotateX(-Math.PI / 2),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { uLevel: { value: 1 } },
        vertexShader: `varying vec2 vP; void main(){ vP = position.xz; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
        fragmentShader: `varying vec2 vP; uniform float uLevel; void main(){ float d = length(vP)/15.0; float a = (1.0 - smoothstep(0.5, 1.0, d)) * 0.09 * uLevel; gl_FragColor = vec4(vec3(0.45,0.95,0.9)*a, 1.0); }`,
      })
    );
    this.baseMats.push(pool.material as THREE.ShaderMaterial);
    pool.userData.noPick = true;
    this.base.add(pool);
    this.base.add(ring(14.2, 0.45, BASE_RGB, 0.8));
    this.base.add(ring(15.6, 0.26, BASE_RGB_SOFT, 0.42));
    this.base.add(ring(12.4, 0.2, BASE_RGB_SOFT, 0.32));
    const spin = new THREE.Group();
    spin.add(ring(17, 0.3, BASE_RGB_SOFT, 0.5, 48));
    this.base.add(spin);
    return spin;
  }

  setBaseLevel(level: number): void {
    for (const m of this.baseMats) m.uniforms.uLevel.value = level;
  }

  setBloomStrength(s: number): void {
    if (this.bloom) this.bloom.strength = s;
  }

  update(dt: number): void {
    this.baseSpin.rotation.y += dt * ((Math.PI * 2) / 40);
    this.controls.update(dt);
  }

  private black = new THREE.Color(0);
  render(): void {
    if (!this.composer) {
      this.renderer.render(this.scene, this.camera);
      return;
    }
    if (this.bloomComposer) {
      const bg = this.scene.background, fog = this.scene.fog;
      this.scene.background = this.black;
      this.scene.fog = null;
      globalUniforms.uEmissiveOnly.value = 1;
      this.bloomComposer.render();
      globalUniforms.uEmissiveOnly.value = 0;
      this.scene.background = bg;
      this.scene.fog = fog;
    }
    this.composer.render();
  }

  /**
   * Compile every shader without blocking the main thread (KHR_parallel_shader_compile through compileAsync):
   * the scene's materials and the post-processing passes' full-screen materials. Compiling them on the first frame
   * instead froze the page for 0.4-1.5 s on an Iris Xe (DEVLOG).
   */
  async warmUp(): Promise<void> {
    const r = this.renderer;
    // upload textures one at a time between tasks instead of all inside the first frame
    const texs = new Set<THREE.Texture>();
    this.scene.traverse((o) => {
      const m = (o as THREE.Mesh).material;
      for (const mat of Array.isArray(m) ? m : m ? [m] : [])
        for (const v of Object.values(mat)) if (v instanceof THREE.Texture) texs.add(v);
    });
    for (const t of texs) {
      r.initTexture(t);
      await new Promise((d) => setTimeout(d, 0));
    }
    if (!this.composer) {
      await r.compileAsync(this.scene, this.camera);
      return;
    }
    // with post-processing the scene is drawn into half-float targets (a different program variant than the screen),
    // once with fog (main pass) and once without (emissive-only bloom pass): warm both
    const sceneRt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });
    r.setRenderTarget(sceneRt);
    await r.compileAsync(this.scene, this.camera);
    const fog = this.scene.fog;
    this.scene.fog = null;
    globalUniforms.uEmissiveOnly.value = 1;
    await r.compileAsync(this.scene, this.camera);
    globalUniforms.uEmissiveOnly.value = 0;
    this.scene.fog = fog;
    r.setRenderTarget(null);
    sceneRt.dispose();
    const mats = new Set<THREE.Material>();
    const seen = new Set<unknown>();
    const collect = (o: unknown, depth: number): void => {
      if (!o || typeof o !== "object" || seen.has(o) || depth > 3) return;
      seen.add(o);
      if (o instanceof THREE.Material) { mats.add(o); return; }
      if (o instanceof THREE.Object3D || o instanceof THREE.Texture || o instanceof THREE.WebGLRenderTarget || o instanceof THREE.BufferGeometry || o === this.scene || o === this.camera) return;
      for (const v of Array.isArray(o) ? o : Object.values(o)) collect(v, depth + 1);
    };
    for (const p of [...this.composer.passes, ...(this.bloomComposer?.passes ?? [])]) collect(p, 0);
    // FullScreenQuad keeps its material on a private mesh
    for (const p of [...this.composer.passes, ...(this.bloomComposer?.passes ?? [])]) {
      const q = (p as unknown as { fsQuad?: { material?: THREE.Material } }).fsQuad;
      if (q?.material) mats.add(q.material);
    }
    const tmp = new THREE.Scene();
    const geo = new THREE.PlaneGeometry(1, 1);
    for (const m of mats) {
      const mesh = new THREE.Mesh(geo, m);
      mesh.frustumCulled = false;
      tmp.add(mesh);
    }
    // passes render into half-float targets (linear, no tone mapping) and the last ones to the screen: both variants
    const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });
    const prev = r.getRenderTarget();
    r.setRenderTarget(rt);
    await r.compileAsync(tmp, this.camera);
    r.setRenderTarget(null);
    await r.compileAsync(tmp, this.camera);
    r.setRenderTarget(prev);
    rt.dispose();
    geo.dispose();
  }

  /** Step quality down (called by the frame-rate watchdog). Returns false when already at the lowest step. */
  stepDown(): boolean {
    if (this.quality === "high" && this.gtao) {
      this.gtao.enabled = false;
      this.quality = "medium";
      return true;
    }
    if (this.quality !== "low" && this.renderer.getPixelRatio() > 1) {
      this.renderer.setPixelRatio(1);
      this.quality = "low";
      this.resize();
      return true;
    }
    return false;
  }

  /** Fit the camera distance so a sphere of `radius` cm fills the view (portrait screens zoom out). */
  frame(radius: number): void {
    const v = (this.camera.fov * Math.PI) / 180;
    const h = 2 * Math.atan(Math.tan(v / 2) * this.camera.aspect);
    const dist = radius / Math.sin(Math.min(v, h) / 2);
    const dir = this.camera.position.clone().sub(this.controls.target).normalize();
    this.camera.position.copy(this.controls.target).addScaledVector(dir, Math.min(this.controls.maxDistance, Math.max(this.controls.minDistance, dist)));
  }

  /** Horizontal frame shift as a fraction of the width (negative moves the subject right). Used for the share image. */
  viewShift = 0;

  resize(): void {
    const w = Math.max(1, this.host.clientWidth), h = Math.max(1, this.host.clientHeight);
    this.camera.aspect = w / h;
    if (this.viewShift) this.camera.setViewOffset(w, h, this.viewShift * w, 0, w, h);
    else this.camera.clearViewOffset();
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    this.renderer.domElement.style.width = "100%";
    this.renderer.domElement.style.height = "100%";
    if (this.composer) {
      const pr = this.renderer.getPixelRatio();
      this.composer.setPixelRatio(pr);
      this.composer.setSize(w, h);
    }
    if (this.bloomComposer) {
      // half resolution is plenty for a blur
      this.bloomComposer.setPixelRatio(this.renderer.getPixelRatio() * 0.5);
      this.bloomComposer.setSize(w, h);
    }
  }

  dispose(): void {
    this.ro.disconnect();
    this.renderer.dispose();
  }
}

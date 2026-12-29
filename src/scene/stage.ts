/**
 * Stage: renderer, camera, orbit controls, product-shot studio lighting (key / fill / rim lights with soft shadows,
 * plus the Poly Haven CC0 HDRI for reflections, AgX tone mapping), a studio-paper backdrop, a polished floor that
 * mirrors the PC (drawn from a mirrored camera at half resolution), one thin ring under the PC, and post-processing:
 *   - selective bloom: a half-resolution pass where every surface outputs only its emitted light, thresholded so
 *     only real LEDs glow (no halos on lit surfaces);
 *   - post.ts: corner shading, the red line around a problem part, tone mapping and smooth edges;
 *   - a soft contact shadow under the PC.
 * The shadow map is only re-rendered while something moves (requestShadow), not every frame.
 * Ported from the AR Lens web port and adapted to live in any container (home hero / builder pane).
 * ?low=1 (opts.low): no post-processing, no shadows, pixel ratio 1. Quality also steps down by itself
 * (fewer pixels while moving, AO off, then no mirror) if the frame rate stays low.
 */
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { HDRLoader } from "three/examples/jsm/loaders/HDRLoader.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { Post } from "./post";
import { globalUniforms, type RgbMode } from "./materials";
import { moodOf, type Mood } from "./moods";

export const PC_HALF_HEIGHT_CM = 10;
/** Default view: mostly from the glass side, so you look into the PC rather than at its front panel. */
/** Closest the camera gets (the drive step goes closer). */
export const MIN_DISTANCE = 30;
export const HOME_DIR = new THREE.Vector3(24, 11, 70);
export const FLOOR_Y = -PC_HALF_HEIGHT_CM - 0.2;
/** Pixels per CSS pixel for the floor's reflection and the glow of the lights. */
const SOFT_RATIO = 0.7;
const BASE_RING = new THREE.Color(0.7, 0.8, 0.9);
/** Bloom in Full RGB mode (setRgbFull). */
const FULL_BLOOM = { strength: 0.7, threshold: 0.35, factors: [1.0, 0.25, 0.0, 0.0, 0.0] };
// sRGB values, converted: the post-processing buffers are linear (a linear 1.0/0.22/0.25 displays as pink)
export const ISSUE_RED = new THREE.Color().setRGB(0.94, 0.2, 0.24, THREE.SRGBColorSpace);
export const ISSUE_AMBER = new THREE.Color().setRGB(0.98, 0.64, 0.16, THREE.SRGBColorSpace);

export interface StageOptions {
  /** No graphics chip: fewer pixels still. */
  soft?: boolean;
  low: boolean;
  /** Home hero: slower camera, no zoom. */
  hero?: boolean;
  /** Address of the picture of the room the PC is lit by. */
  hdr?: Promise<string>;
}

/** How quickly the view stops after you let go of it: the part of its speed lost in a sixtieth of a second. */
const GLIDE = 0.08;

/**
 * Have the graphics driver make the shaders that turn the picture of the room into reflections before that picture is here:
 * it does so in the background, while making them at first use holds up the page for a third of a second. three.js keeps
 * two of the three to itself, hence the look inside; if that ever changes, they are made at first use again.
 */
function warmReflections(pmrem: THREE.PMREMGenerator, r: THREE.WebGLRenderer): void {
  type Inside = { _renderCube(t: unknown, lod: number, m: THREE.Material): void; _setSize(n: number): void; _allocateTarget(): THREE.WebGLRenderTarget; _getSourceTarget(): THREE.WebGLRenderTarget; _applyPMREM(t: unknown): void; _compileMaterial(m: THREE.Material): void };
  const p = pmrem as unknown as Inside, was = r.getRenderTarget();
  try {
    const mats = new Set<THREE.Material>();
    p._setSize(256);
    const out = p._allocateTarget();
    r.setRenderTarget(p._getSourceTarget()); // shaders for a picture off screen, not for the screen
    pmrem.compileEquirectangularShader();
    p._renderCube = (_t, _lod, m) => void mats.add(m); // asks which materials it would draw with, draws nothing
    p._applyPMREM(out);
    delete (p as Partial<Inside>)._renderCube;
    for (const m of mats) p._compileMaterial(m);
    out.dispose();
  } catch (e) {
    delete (p as Partial<Inside>)._renderCube;
    console.warn("reflections:", e);
  }
  r.setRenderTarget(was);
}

export class Stage {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  readonly controls: OrbitControls;
  readonly pcRoot = new THREE.Group();
  readonly base = new THREE.Group();
  readonly low: boolean;
  private readonly soft: boolean;
  private baseMats: THREE.ShaderMaterial[] = [];
  /** Objects left out of the bloom source, AO and outline passes (the glass side panel). */
  readonly passHidden = new Set<THREE.Object3D>();
  /** The sheet of light under the case (it's rebuilt with the case). */
  floorLight: THREE.Object3D | null = null;
  private key!: THREE.DirectionalLight;
  private post: Post | null = null;
  private bloom: UnrealBloomPass | null = null;
  private bloomComposer: EffectComposer | null = null;
  private floorMat!: THREE.ShaderMaterial;
  private contact!: THREE.Mesh;
  private floorShadow!: THREE.Mesh;
  private ring!: THREE.Mesh;
  private lamps!: Lamps;
  private wall = wallTexture();
  private mirror: THREE.WebGLRenderTarget | null = null;
  private mirrorCam = new THREE.PerspectiveCamera();
  /** The floor and what lies on it: never in its own reflection. */
  private floorParts: THREE.Object3D[] = [];
  /** "high" = AO + bloom + SMAA at device pixel ratio; "medium" = no AO; "low" = also pixel ratio 1. */
  quality: "high" | "medium" | "low" = "high";
  /** Resolves when the environment lighting is ready. */
  envReady!: Promise<void>;
  /** Where the studio reflections come from (photo mode uses the same file). */
  hdrUrl: string | undefined;
  private host: HTMLElement;
  private ro: ResizeObserver;

  constructor(host: HTMLElement, opts: StageOptions) {
    this.host = host;
    this.low = opts.low;
    this.soft = !!opts.soft;
    const r = new THREE.WebGLRenderer({ antialias: opts.low, powerPreference: "high-performance", alpha: false });
    r.setPixelRatio(1); // resize() sets the real one (ratioFor)
    r.toneMapping = THREE.AgXToneMapping;
    r.toneMappingExposure = 1.45;
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.shadowMap.enabled = !opts.low;
    r.shadowMap.type = THREE.PCFShadowMap; // not PCFSoft: three.js turns that into this one at the first picture, after the shaders were made for the other
    // the shadow map only changes when parts move: re-rendered on request (requestShadow), not every frame
    r.shadowMap.autoUpdate = false;
    r.shadowMap.needsUpdate = true;
    r.domElement.setAttribute("aria-label", "3D view of the PC build");
    r.domElement.setAttribute("role", "img");
    host.appendChild(r.domElement);
    this.renderer = r;

    this.scene.background = this.wall.tex;
    this.envReady = this.lightRoom(opts.hdr);
    // The graphics driver can take the 3D away (it crashed, or another program needed everything). three.js starts over
    // when it comes back; what was drawn into textures, such as the room's reflections, has to be drawn again.
    r.domElement.addEventListener("webglcontextlost", (e) => { e.preventDefault(); this.lost = true; });
    r.domElement.addEventListener("webglcontextrestored", () => {
      void this.lightRoom(opts.hdr).then(() => { this.lost = false; this.requestShadow(); this.resize(); });
    });

    this.camera = new THREE.PerspectiveCamera(32, 1, 1, 2000);
    this.camera.position.copy(HOME_DIR);
    this.controls = new OrbitControls(this.camera, r.domElement);
    this.controls.target.set(0, -0.5, 0);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = GLIDE;
    this.controls.minDistance = MIN_DISTANCE;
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

    // product-shot studio lighting: a warm-white key from high front-left (the only shadow caster, soft; the shadow
    // falls to the right on the floor), a weak cool fill from the right so that side falls off and shows the form,
    // and two rim lights from behind that draw the edges against the dark backdrop
    // (colours and strengths come from the mood, moods.ts)
    const sun = (x: number, y: number, z: number) => {
      const l = new THREE.DirectionalLight();
      l.position.set(x, y, z);
      this.scene.add(l);
      return l;
    };
    const key = sun(-30, 44, 30);
    key.castShadow = !opts.low;
    key.shadow.mapSize.set(2048, 2048);
    const sc = key.shadow.camera;
    sc.left = -23; sc.right = 23; sc.top = 23; sc.bottom = -23; sc.near = 5; sc.far = 120;
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.04;
    this.key = key;
    // two lamps inside the case, up by the front and low at the back: the PC glows from within (no shadows: tried,
    // barely visible, 4 fps)
    const bulb = (x: number, y: number, z: number) => {
      const l = new THREE.PointLight(0xffffff, 0, 34, 1.5);
      l.position.set(x, y, z);
      this.pcRoot.add(l);
      return l;
    };
    this.lamps = { key, fill: sun(40, 8, 22), rim: sun(-14, 28, -44), rim2: sun(40, 22, -26), lamp: bulb(5, 6.5, 3.5), glow: bulb(-5.5, -3, 3.2) };

    this.makeFloor();
    this.scene.add(this.pcRoot);
    this.base.position.y = FLOOR_Y + 0.06;
    this.scene.add(this.base);
    this.makeBase();
    this.setMood(moodOf(null), true);

    if (!opts.low) {
      // emitted light only, half resolution: the bloom source
      this.bloomComposer = new EffectComposer(r, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType }));
      this.bloomComposer.renderToScreen = false;
      this.bloomComposer.addPass(new RenderPass(this.scene, this.camera));
      // half the old strength, a tighter radius and a threshold: only real LEDs glow, nothing haloes
      this.bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.38, 0.28, 0.6);
      this.bloomComposer.addPass(this.bloom);
      globalUniforms.uLitBoost.value = 1;

      this.mirror = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
      this.floorMat.uniforms.uMirror.value = this.mirror.texture;
      this.floorMat.uniforms.uMirrorOn.value = 1;
      this.ring.visible = false;
      this.floorShadow.visible = false; // a polished floor shows the reflection, not a hard-edged shadow
      this.post = new Post(r, this.scene, this.camera, { glow: this.bloom.renderTargetsHorizontal[0].texture, shade: !opts.hero, line: ISSUE_RED });
      if (this.post.gtao) this.hideDuring(this.post.gtao);
    }
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(host);
    this.resize();
  }

  /** The 3D is gone for now; nothing can be drawn. */
  lost = false;

  /**
   * Studio lighting from the CC0 HDRI. View3D.load awaits it before the first frame (the PC is revealed lit), so
   * there's no placeholder environment to build and throw away (one less blocking PMREM pass at startup).
   */
  private lightRoom(hdr: Promise<string> | undefined): Promise<void> {
    const r = this.renderer;
    return new Promise<void>((done) => {
      const fallback = () => {
        const pmrem = new THREE.PMREMGenerator(r);
        this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
        pmrem.dispose();
        done();
      };
      if (!hdr) return fallback();
      const pmrem = new THREE.PMREMGenerator(r);
      warmReflections(pmrem, r); // while the picture of the room is still on its way
      void hdr.then((url) => new HDRLoader().load(
        (this.hdrUrl = url),
        (tex) => {
          tex.mapping = THREE.EquirectangularReflectionMapping;
          this.scene.environment = pmrem.fromEquirectangular(tex).texture;
          pmrem.dispose();
          tex.dispose();
          // reflections and soft ambient only; the studio lights below do the shaping
          this.scene.environmentRotation.set(0, Math.PI * 0.35, 0);
          done();
        },
        undefined,
        fallback
      ));
    });
  }

  private makeFloor(): void {
    const geo = new THREE.PlaneGeometry(600, 600);
    geo.rotateX(-Math.PI / 2);
    // polished dark floor: mirrors the PC, sharp where it touches and softer further out, and fades into the backdrop
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uBase: { value: new THREE.Color(0x12151b) }, uSheen: { value: new THREE.Color(0) }, uMirror: { value: null }, uMirrorM: { value: new THREE.Matrix4() }, uMirrorOn: { value: 0 }, uFoot: { value: new THREE.Vector2(11, 6) }, uEmissiveOnly: globalUniforms.uEmissiveOnly },
      vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
      fragmentShader: `varying vec3 vW; uniform vec3 uBase; uniform vec3 uSheen; uniform sampler2D uMirror; uniform mat4 uMirrorM; uniform float uMirrorOn; uniform vec2 uFoot; uniform float uEmissiveOnly;
        void main(){
          float d = length(vW.xz);
          // the far floor catches the light of the wall
          vec3 c = uBase + uSheen * (1.0 - smoothstep(-90.0, 30.0, dot(vW.xz, normalize(cameraPosition.xz)))) * 0.3;
          float a = 1.0 - smoothstep(60.0, 190.0, d);
          if (uEmissiveOnly > 0.5) { gl_FragColor = vec4(0.0, 0.0, 0.0, a); return; }
          if (uMirrorOn > 0.5) {
            vec4 p = uMirrorM * vec4(vW, 1.0);
            vec2 uv = p.xy / p.w;
            // the further from the PC's edge, the higher up the reflected point: blurrier and weaker
            float away = length(max(abs(vW.xz) - uFoot, 0.0));
            float spread = 0.0008 + 0.0011 * away, lod = clamp(log2(1.0 + away * 0.55), 0.0, 4.0);
            vec3 m = vec3(0.0);
            for (int i = 0; i < 8; i++) {
              float t = float(i) * 2.39996;
              m += min(textureLod(uMirror, uv + vec2(cos(t), sin(t)) * sqrt((float(i) + 0.5) / 8.0) * spread, lod).rgb, vec3(4.0));
            }
            float facing = normalize(cameraPosition - vW).y;
            c += m / 8.0 * mix(0.55, 0.16, clamp(facing * 1.6, 0.0, 1.0)) * exp(-away / 20.0);
          }
          gl_FragColor = vec4(c, a);
          #include <colorspace_fragment>
        }`,
    });
    const floor = new THREE.Mesh(geo, mat);
    floor.position.y = FLOOR_Y;
    floor.userData.noPick = true;
    this.floorMat = mat;
    this.scene.add(floor);
    floor.renderOrder = -1;
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(140, 140).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: 0.42 }));
    sh.position.y = FLOOR_Y + 0.01;
    sh.receiveShadow = true;
    this.floorShadow = sh;
    sh.userData.noPick = true;
    this.scene.add(sh);
    // soft contact shadow: a blurred dark footprint right under the PC (sized by setContactShadow)
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const g = c.getContext("2d")!;
    const grad = g.createRadialGradient(64, 64, 8, 64, 64, 64);
    grad.addColorStop(0, "rgba(0,0,0,0.6)");
    grad.addColorStop(0.5, "rgba(0,0,0,0.28)");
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
    this.floorParts = [floor, sh, this.contact, this.base];
  }

  /** Size the contact shadow to the PC's footprint (cm). */
  setContactShadow(width: number, depth: number, visible = true): void {
    this.contact.scale.set(width * 1.35, 1, depth * 1.6);
    this.contact.visible = visible;
    this.floorMat.uniforms.uFoot.value.set(width / 2, depth / 2);
  }

  /** The stand: one thin, dim ring under the PC (no pool, no spinning dashes, no pulse; never blooms). */
  private makeBase(): void {
    // a band of geometry with the line drawn in the shader, anti-aliased to ~1.2 px at any distance
    const r = 14.6, w = 1.2;
    const g = new THREE.RingGeometry(r - w / 2, r + w / 2, 192, 1);
    g.rotateX(-Math.PI / 2);
    const m = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uCol: { value: BASE_RING }, uLevel: { value: 1 }, uEmissiveOnly: globalUniforms.uEmissiveOnly, uR: { value: r } },
      vertexShader: `varying vec2 vP; void main(){ vP = position.xz; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: `varying vec2 vP; uniform vec3 uCol; uniform float uLevel; uniform float uEmissiveOnly; uniform float uR;
        void main(){ if (uEmissiveOnly > 0.5) discard;
          float d = abs(length(vP) - uR); float px = fwidth(length(vP));
          float a = 1.0 - smoothstep(px * 0.6, px * 1.8, d);
          gl_FragColor = vec4(uCol, a * 0.02 * uLevel); }`,
    });
    this.baseMats.push(m);
    const ring = new THREE.Mesh(g, m);
    ring.userData.noPick = true;
    ring.renderOrder = 1;
    this.base.add(ring);
    this.ring = ring;
    // Full RGB only: a soft, dim coloured pool on the floor under the PC, turning with the strips' rainbow. Faint
    // and additive, never in the bloom pass; discarded in Subtle/Off (uRgbRainbow is 1 only in Full).
    const pg = new THREE.CircleGeometry(20, 96);
    pg.rotateX(-Math.PI / 2);
    const pm = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uLevel: { value: 1 }, uTime: globalUniforms.uTime, uRgbRainbow: globalUniforms.uRgbRainbow, uEmissiveOnly: globalUniforms.uEmissiveOnly },
      vertexShader: `varying vec2 vP; void main(){ vP = position.xz; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: `varying vec2 vP; uniform float uLevel; uniform float uTime; uniform float uRgbRainbow; uniform float uEmissiveOnly;
        vec3 hue(float h){ vec3 k = clamp(abs(fract(h+vec3(0.0,2.0/3.0,1.0/3.0))*6.0-3.0)-1.0,0.0,1.0); return k*k*(3.0-2.0*k); }
        void main(){ if (uEmissiveOnly > 0.5 || uRgbRainbow < 0.5) discard;
          float d = length(vP) / 20.0;
          float a = pow(1.0 - smoothstep(0.2, 1.0, d), 1.5) * 0.09 * uLevel;
          float h = atan(vP.y, vP.x) / 6.2832 + uTime * 0.05;
          gl_FragColor = vec4(pow(hue(h), vec3(1.5)) * a, 1.0); }`,
    });
    this.baseMats.push(pm);
    const pool = new THREE.Mesh(pg, pm);
    pool.userData.noPick = true;
    pool.renderOrder = 0;
    pool.position.y = -0.02;
    this.base.add(pool);
  }

  setBaseLevel(level: number): void {
    for (const m of this.baseMats) m.uniforms.uLevel.value = level;
  }

  setBloomStrength(s: number): void {
    if (this.bloom) this.bloom.strength = s;
  }

  /**
   * Full RGB: the old look's energy without its shine. The bloom only ever sees emitted light (LED pixels); in
   * Full it gets a lower threshold so the saturated strips glow, but only its two finest mip levels count, so the
   * glow hugs the LEDs instead of spreading over the white case and the floor. Subtle and Off keep the defaults.
   */
  setRgbFull(full: boolean): void {
    if (!this.bloom) return;
    this.bloom.strength = full ? FULL_BLOOM.strength : 0.38;
    this.bloom.radius = full ? 0 : 0.28;
    this.bloom.threshold = full ? FULL_BLOOM.threshold : 0.6;
    this.bloom.compositeMaterial.uniforms.bloomFactors.value = full ? FULL_BLOOM.factors : [1.0, 0.8, 0.6, 0.4, 0.2];
  }

  private look: Look | null = null;
  private fade: { from: Look; to: Look; t: number } | null = null;
  private mode: RgbMode = "subtle";
  private gain = 1;

  /** Strength of the two lamps in the case; 1 = normal (they dip and come back when the PC is switched on). */
  setLampGain(g: number): void {
    if (g === this.gain) return;
    this.gain = g;
    if (this.look) this.applyLook(this.look);
  }

  /** Change the light. Fades over unless `instant`. */
  setMood(m: Mood, instant = false): void {
    const to = lookOf(m);
    if (instant || !this.look) { this.fade = null; this.look = to; this.applyLook(to); } else this.fade = { from: this.look, to, t: 0 };
  }

  /** The lamps in the case belong to the RGB lighting: plain light when it's off, the rainbow in Full. */
  setLampMode(mode: RgbMode): void {
    this.mode = mode;
    if (this.look) this.applyLook(this.look);
  }

  /** What the lamps are doing right now (photo mode lights its set with it). */
  lightNow(): { [k in keyof Lamps]: { color: THREE.Color; power: number } } & { wall: THREE.Color[]; floor: THREE.Color } {
    const l = this.lamps, of = (x: THREE.Light) => ({ color: x.color.clone(), power: x.intensity });
    return { key: of(l.key), fill: of(l.fill), rim: of(l.rim), rim2: of(l.rim2), lamp: of(l.lamp), glow: of(l.glow), wall: this.look!.wall.map((c) => c.clone()), floor: this.look!.floor.clone() };
  }

  private applyLook(k: Look): void {
    for (const n of LAMP_KEYS) { this.lamps[n].color.copy(k.lamps[n].color); this.lamps[n].intensity = k.lamps[n].power; }
    if (this.mode === "off") { this.lamps.lamp.color.set(0xfff1e0); this.lamps.lamp.intensity = 60; this.lamps.glow.intensity = 0; }
    this.lamps.lamp.intensity *= this.gain;
    this.lamps.glow.intensity *= this.gain;
    globalUniforms.uRgbColor.value.copy(k.leds[0]);
    globalUniforms.uRgbColor2.value.copy(k.leds[1]);
    this.floorMat.uniforms.uBase.value.copy(k.floor);
    this.floorMat.uniforms.uSheen.value.copy(k.wall[1]);
    this.scene.environmentIntensity = k.env;
    this.wall.draw(k);
  }

  update(dt: number): void {
    const f = this.fade;
    if (f) {
      f.t = Math.min(1, f.t + dt / 0.7);
      this.look = mixLook(f.from, f.to, f.t * f.t * (3 - 2 * f.t));
      this.applyLook(this.look);
      if (f.t >= 1) this.fade = null;
    }
    if (this.mode === "full") {
      const h = globalUniforms.uTime.value * 0.05;
      this.lamps.lamp.color.setHSL((h + 0.55) % 1, 1, 0.5);
      this.lamps.glow.color.setHSL((h + 0.85) % 1, 1, 0.5);
      this.lamps.lamp.intensity = 120 * this.gain;
      this.lamps.glow.intensity = 100 * this.gain;
    }
    // let go, and the view glides on for the same time everywhere: three.js counts in pictures, so a slow laptop kept turning for many seconds
    this.controls.dampingFactor = 1 - Math.pow(1 - GLIDE, dt * 60);
    this.controls.update(dt);
  }

  /** Re-render the shadow map on the next frame (call while parts move). */
  requestShadow(): void {
    this.renderer.shadowMap.needsUpdate = true;
    if (this.post) this.post.stale = true;
  }

  /** True when error outlines are drawn (post-processing on); otherwise the rig gives error parts a red rim instead. */
  get hasOutlines(): boolean {
    return !!this.post?.outline;
  }

  /** Parts currently outlined (tests). */
  get outlinedCount(): number {
    return this.post?.outline?.count ?? 0;
  }

  /** A thin red outline around the parts with an error. An empty list costs nothing. */
  setOutlined(errors: THREE.Object3D[]): void {
    this.post?.outline?.setSelected(errors);
  }

  /** The part you point at or picked: a soft light line around what you can see of it. */
  setLit(parts: THREE.Object3D[]): void {
    this.post?.outline?.setLit(parts);
  }

  /** Parts with the soft line (tests). */
  get litCount(): number {
    return this.post?.outline?.litCount ?? 0;
  }

  /** Rebuilt parts have new meshes: put them on the outline layer too. */
  refreshOutline(): void {
    this.post?.outline?.refresh();
  }

  /** Leave passHidden objects, and the sheets lying on the floor (their edges showed as thin dark lines), out of the corner shading. */
  private hideDuring(pass: { render: (...a: never[]) => void }): void {
    const orig = pass.render.bind(pass) as (...a: unknown[]) => void;
    (pass as unknown as { render: (...a: unknown[]) => void }).render = (...a: unknown[]) => {
      const shown = [...this.passHidden, this.contact, this.floorShadow, this.base, ...(this.floorLight ? [this.floorLight] : [])].filter((o) => o.visible);
      for (const o of shown) o.visible = false;
      orig(...a);
      for (const o of shown) o.visible = true;
    };
  }

  /** Desktop with a capable GPU: sharper shadows and texture filtering (the HQ texture set is applied by the rig). */
  upgradeQuality(): void {
    if (this.low) return;
    this.key.shadow.mapSize.set(4096, 4096);
    this.key.shadow.map?.dispose();
    this.key.shadow.map = null;
    this.requestShadow();
  }

  /** Draw the PC as the floor sees it (a camera mirrored below the floor), for the floor's shader. */
  private drawMirror(): void {
    if (!this.mirror || !this.floorMat.uniforms.uMirrorOn.value) return;
    const cam = this.camera, m = this.mirrorCam, r = this.renderer;
    cam.updateMatrixWorld();
    const eye = new THREE.Vector3().setFromMatrixPosition(cam.matrixWorld);
    const ahead = new THREE.Vector3(0, 0, -1).transformDirection(cam.matrixWorld).add(eye);
    const up = new THREE.Vector3(0, 1, 0).transformDirection(cam.matrixWorld);
    const flip = (v: THREE.Vector3) => ((v.y = 2 * FLOOR_Y - v.y), v);
    m.up.set(up.x, -up.y, up.z);
    m.position.copy(flip(eye));
    m.lookAt(flip(ahead));
    m.up.set(0, 1, 0);
    m.updateMatrixWorld();
    m.projectionMatrix.copy(cam.projectionMatrix);
    m.projectionMatrixInverse.copy(cam.projectionMatrixInverse);
    (this.floorMat.uniforms.uMirrorM.value as THREE.Matrix4)
      .set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
      .multiply(m.projectionMatrix)
      .multiply(m.matrixWorldInverse);
    const hidden = [...this.floorParts, ...this.passHidden].filter((o) => o.visible), bg = this.scene.background;
    for (const o of hidden) o.visible = false;
    this.scene.background = this.black;
    r.setRenderTarget(this.mirror);
    r.clear();
    r.render(this.scene, m);
    r.setRenderTarget(null);
    this.scene.background = bg;
    for (const o of hidden) o.visible = true;
  }

  private black = new THREE.Color(0);
  render(): void {
    if (!this.post) {
      this.renderer.render(this.scene, this.camera);
      return;
    }
    if (this.bloomComposer) {
      const bg = this.scene.background;
      const shown = [...this.passHidden].filter((o) => o.visible);
      for (const o of shown) o.visible = false;
      this.scene.background = this.black;
      globalUniforms.uEmissiveOnly.value = 1;
      this.bloomComposer.render();
      globalUniforms.uEmissiveOnly.value = 0;
      this.scene.background = bg;
      for (const o of shown) o.visible = true;
    }
    this.drawMirror();
    if (this.moving) this.post.stale = true;
    this.post.render();
  }

  /**
   * Compile every shader without blocking the main thread (KHR_parallel_shader_compile through compileAsync):
   * the scene's materials and the post-processing passes' full-screen materials. Compiling them on the first frame
   * instead froze the page for 0.4-1.5 s on an Iris Xe (DEVLOG).
   */
  async warmUp(): Promise<void> {
    const r = this.renderer;
    // When another tab keeps the graphics chip busy, "ready" may not come for a very long time (seen: over 25 s with
    // everything downloaded). After 3 s in total, draw anyway: a hitch is better than a loading screen that stays.
    const late = new Promise((d) => setTimeout(d, 3000));
    // Each material must be compiled for the target it's really drawn to, on a shape with the same attributes:
    // three.js makes another program for any difference, and then the first picture stops to compile the right ones.
    const jobs: Promise<unknown>[] = [];
    const compile = (what: THREE.Scene, to: THREE.WebGLRenderTarget | null) => {
      r.setRenderTarget(to);
      jobs.push(r.compileAsync(what, this.camera));
      r.setRenderTarget(null);
    };
    const rt = this.post ? new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }) : null;
    compile(this.scene, rt); // with post-processing the scene is drawn into half-float targets
    if (this.post && rt) {
      const { inner, screen } = this.post.materials();
      const materials = (list: unknown[]) => {
        const mats = new Set<THREE.Material>(), seen = new Set<unknown>();
        const collect = (o: unknown, depth: number): void => {
          if (!o || typeof o !== "object" || seen.has(o) || depth > 3) return;
          seen.add(o);
          if (o instanceof THREE.Material) { mats.add(o); return; }
          if (o instanceof THREE.Object3D || o instanceof THREE.Texture || o instanceof THREE.WebGLRenderTarget || o instanceof THREE.BufferGeometry || o === this.scene || o === this.camera) return;
          for (const v of Array.isArray(o) ? o : Object.values(o)) collect(v, depth + 1);
        };
        for (const p of list) {
          collect(p, 0);
          // FullScreenQuad keeps its material on a private mesh
          const q = (p as { fsQuad?: { material?: THREE.Material } }).fsQuad;
          if (q?.material) mats.add(q.material);
          if (p instanceof THREE.Material) mats.add(p);
        }
        return mats;
      };
      const geo = new THREE.PlaneGeometry(1, 1).deleteAttribute("normal"); // the passes draw a bare triangle
      const set = (mats: Iterable<THREE.Material>) => {
        const tmp = new THREE.Scene();
        for (const m of mats) tmp.add(new THREE.Mesh(geo, m));
        return tmp;
      };
      const mats = materials([...inner, ...(this.bloomComposer?.passes ?? [])]);
      if (screen) mats.delete(screen); // the one step drawn to the screen itself
      compile(set(mats), rt);
      if (screen) compile(set([screen]), null);
      geo.dispose();
    }
    // meanwhile, upload the textures in short turns instead of all inside the first frame
    const texs = new Set<THREE.Texture>();
    this.scene.traverse((o) => {
      const m = (o as THREE.Mesh).material;
      for (const mat of Array.isArray(m) ? m : m ? [m] : [])
        for (const v of Object.values(mat)) if (v instanceof THREE.Texture) texs.add(v);
    });
    let turn = performance.now();
    for (const t of texs) {
      r.initTexture(t);
      if (performance.now() - turn < 8) continue;
      await new Promise((d) => setTimeout(d, 0));
      turn = performance.now();
    }
    await Promise.race([Promise.all(jobs), late]);
    rt?.dispose();
  }

  /** Pixels drawn while the picture moves; the watchdog lowers it on slow devices. */
  private moveBudget = 1.6e6;
  private moving = true;
  /** Off when even the still picture is too slow at full sharpness. */
  private sharpStill = true;

  /**
   * How many pixels to draw per CSS pixel. Standing still: every pixel the screen has (at least 2 per CSS pixel, up to
   * about 4K in all). Moving: as many as stay smooth, which on phones is normally the same.
   */
  private ratioFor(w: number, h: number): number {
    if (this.low) return this.soft ? Math.min(1, Math.sqrt(2.5e5 / (w * h))) : 1;
    const full = Math.min(Math.max(window.devicePixelRatio, 2), 3.5, Math.sqrt(8.3e6 / (w * h)));
    return this.moving || !this.sharpStill ? Math.max(1, Math.min(full, Math.sqrt(this.moveBudget / (w * h)))) : full;
  }

  /** Tell the stage whether anything big is moving; the picture sharpens when it stops. */
  setMoving(moving: boolean): void {
    if (moving === this.moving) return;
    this.moving = moving;
    const w = Math.max(1, this.host.clientWidth), h = Math.max(1, this.host.clientHeight);
    // standing still there's time for 4 samples per pixel: without them thin light strips break into dashes
    const samples = moving || !this.sharpStill || w * h * this.ratioFor(w, h) ** 2 > 2e6 ? 0 : 4; // too heavy for big views
    if (this.post?.setSamples(samples) || Math.abs(this.ratioFor(w, h) - this.renderer.getPixelRatio()) > 0.01) this.resize();
  }

  /** The still picture is too slow at full sharpness: keep it at the moving one. */
  dropStill(): void {
    if (!this.sharpStill) return;
    this.sharpStill = false;
    this.moving = true; // so the next setMoving(false) drops the extra samples too
    this.setMoving(false);
    this.resize();
  }

  /** Step quality down (called by the frame-rate watchdog). Returns false when already at the lowest step. */
  stepDown(): boolean {
    if (this.moveBudget > 0.8e6 && this.quality === "high") {
      this.moveBudget = 0.8e6; // fewer pixels while moving is the least visible saving
      this.resize();
      return true;
    }
    if (this.quality === "high" && this.post?.gtao) {
      this.post.shade = false;
      this.quality = "medium";
      return true;
    }
    if (this.quality !== "low" && !this.low) {
      this.moveBudget = 0.4e6;
      this.quality = "low";
      this.floorMat.uniforms.uMirrorOn.value = 0;
      this.floorShadow.visible = true;
      this.resize();
      return true;
    }
    return false;
  }

  /** Fit the camera distance so a sphere of `radius` cm fills the view (portrait screens zoom out). */
  frame(radius: number): void {
    const dir = this.camera.position.clone().sub(this.controls.target).normalize();
    this.camera.position.copy(this.controls.target).addScaledVector(dir, this.distanceFor(radius));
  }

  /** Camera distance at which a sphere of `radius` cm fills the view. */
  distanceFor(radius: number): number {
    const v = (this.camera.fov * Math.PI) / 180;
    const h = 2 * Math.atan(Math.tan(v / 2) * this.camera.aspect);
    const dist = radius / Math.sin(Math.min(v, h) / 2);
    return Math.min(this.controls.maxDistance, Math.max(this.controls.minDistance, dist));
  }

  /** Horizontal frame shift as a fraction of the width (negative moves the subject right). Used for the share image. */
  viewShift = 0;
  /** Vertical frame shift as a fraction of the height (positive moves the PC up, clear of buttons below it). */
  viewLift = 0;

  resize(): void {
    const w = Math.max(1, this.host.clientWidth), h = Math.max(1, this.host.clientHeight);
    this.camera.aspect = w / h;
    if (this.viewShift || this.viewLift) this.camera.setViewOffset(w, h, this.viewShift * w, this.viewLift * h, w, h);
    else this.camera.clearViewOffset();
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(this.ratioFor(w, h));
    this.renderer.setSize(w, h, false);
    this.renderer.domElement.style.width = "100%";
    this.renderer.domElement.style.height = "100%";
    this.post?.setSize(this.renderer.domElement.width, this.renderer.domElement.height, this.renderer.getPixelRatio());
    // blurred things keep one resolution, so the reflection and the glow look the same moving and still
    this.mirror?.setSize(Math.ceil(w * SOFT_RATIO), Math.ceil(h * SOFT_RATIO));
    if (this.bloomComposer) {
      this.bloomComposer.setPixelRatio(SOFT_RATIO);
      this.bloomComposer.setSize(w, h);
    }
  }

  dispose(): void {
    this.ro.disconnect();
    this.post?.dispose();
    this.bloomComposer?.dispose();
    this.mirror?.dispose();
    this.renderer.dispose();
  }
}

interface Lamps { key: THREE.DirectionalLight; fill: THREE.DirectionalLight; rim: THREE.DirectionalLight; rim2: THREE.DirectionalLight; lamp: THREE.PointLight; glow: THREE.PointLight }
const LAMP_KEYS = ["key", "fill", "rim", "rim2", "lamp", "glow"] as const;

/** A mood with its colours unpacked, so two of them can be mixed. */
interface Look { lamps: { [k in keyof Lamps]: { color: THREE.Color; power: number } }; wall: THREE.Color[]; at: [number, number]; leds: THREE.Color[]; floor: THREE.Color; env: number }
function lookOf(m: Mood): Look {
  const lamps = Object.fromEntries(LAMP_KEYS.map((k) => [k, { color: new THREE.Color(m[k][0]), power: m[k][1] }])) as Look["lamps"];
  return { lamps, wall: m.wall.map((c) => new THREE.Color(c)), at: [...m.at], leds: m.leds.map((c) => new THREE.Color(c)), floor: new THREE.Color(m.floor), env: m.env };
}
function mixLook(a: Look, b: Look, t: number): Look {
  const c = (x: THREE.Color, y: THREE.Color) => x.clone().lerp(y, t), n = (x: number, y: number) => x + (y - x) * t;
  const lamps = Object.fromEntries(LAMP_KEYS.map((k) => [k, { color: c(a.lamps[k].color, b.lamps[k].color), power: n(a.lamps[k].power, b.lamps[k].power) }])) as Look["lamps"];
  return { lamps, wall: a.wall.map((x, i) => c(x, b.wall[i])), at: [n(a.at[0], b.at[0]), n(a.at[1], b.at[1])], leds: a.leds.map((x, i) => c(x, b.leds[i])), floor: c(a.floor, b.floor), env: n(a.env, b.env) };
}

/** The wall behind the PC: a soft pool of light that falls off to near-black corners. */
function wallTexture(): { tex: THREE.CanvasTexture; draw: (k: Look) => void } {
  const c = document.createElement("canvas"), S = 512;
  c.width = c.height = S;
  const g = c.getContext("2d")!;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return { tex, draw: (k) => {
    const x = k.at[0] * S, y = k.at[1] * S, grad = g.createRadialGradient(x, y, 0, x - S * 0.06, y + S * 0.04, S * 0.82);
    // many small steps along a smooth curve: four plain stops show as rings
    for (let i = 0; i <= 24; i++) {
      const f = (i / 24) * 3, a = Math.min(2, Math.floor(f)), u = f - a;
      grad.addColorStop(i / 24, `#${k.wall[a].clone().lerp(k.wall[a + 1], u * u * (3 - 2 * u)).getHexString()}`);
    }
    g.fillStyle = grad;
    g.fillRect(0, 0, S, S);
    tex.needsUpdate = true;
  } };
}

/**
 * The last steps of a picture, in as few full-screen passes as possible (on a laptop chip each one costs 2 to 5 ms):
 *   1. the scene, into a high-range buffer;
 *   2. corner shading (GTAO) at half resolution, only when something moved;
 *   3. one "develop" pass: shading, the red error line, the glow of the lights, saturation, AgX tone mapping, and a
 *      grain of less than one colour step so the dark backdrop has no bands;
 *   4. SMAA, to the screen.
 * three.js' EffectComposer did the same with a copy for every step: 7 passes in half-float instead of 2.
 */
import * as THREE from "three";
import { FullScreenQuad } from "three/examples/jsm/postprocessing/Pass.js";
import { GTAOPass } from "three/examples/jsm/postprocessing/GTAOPass.js";
import { SMAAPass } from "three/examples/jsm/postprocessing/SMAAPass.js";
import { SilhouetteMask } from "./outline";

/** How dark corners get: 0 = no shading, 1 = all of it. */
const SHADE = 0.75;

export interface PostOptions { glow: THREE.Texture; shade: boolean; line: THREE.Color }

export class Post {
  readonly target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
  /** Finished colours (8 bit), before the edges are smoothed. */
  private flat = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false });
  readonly outline: SilhouetteMask | null;
  readonly gtao: GTAOPass | null = null;
  /** Corner shading on; off when the frame-rate watchdog says so. */
  shade: boolean;
  /** Something moved since the shading was last worked out. */
  stale = true;
  private smaa = new SMAAPass();
  private mat: THREE.ShaderMaterial;
  private quad: FullScreenQuad;

  constructor(private r: THREE.WebGLRenderer, private scene: THREE.Scene, private camera: THREE.PerspectiveCamera, o: PostOptions) {
    this.shade = o.shade;
    if (o.shade) {
      this.gtao = new GTAOPass(scene, camera, 1, 1);
      this.gtao.output = GTAOPass.OUTPUT.Off; // only work the shading out; step 3 puts it in the picture
      this.gtao.updateGtaoMaterial({ radius: 1.8, distanceExponent: 1.6, thickness: 1, scale: 1, samples: 12 });
      this.gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 8 });
    }
    // thin steady red line around the problem part, only while there is one. Warnings get a thin amber rim from the
    // material shader instead (rig.ts).
    this.outline = o.shade ? new SilhouetteMask(scene, camera) : null;
    this.mat = new THREE.ShaderMaterial({
      name: "Develop",
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
      uniforms: {
        tScene: { value: this.target.texture }, tGlow: { value: o.glow }, tShade: { value: this.gtao?.gtaoMap ?? null }, uShade: { value: 0 },
        tMask: { value: this.outline?.texture ?? null }, uLine: { value: 0 }, uTexel: { value: new THREE.Vector2(1, 1) }, uLineColor: { value: o.line }, uLit: { value: 0 },
        toneMappingExposure: { value: r.toneMappingExposure },
      },
      vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
      fragmentShader: `
        varying vec2 vUv;
        uniform sampler2D tScene; uniform sampler2D tGlow; uniform sampler2D tShade; uniform sampler2D tMask;
        uniform float uShade; uniform float uLine; uniform float uLit; uniform vec2 uTexel; uniform vec3 uLineColor;
        #include <tonemapping_pars_fragment>
        void main(){
          vec3 c = texture2D(tScene, vUv).rgb;
          if (uShade > 0.0) c *= mix(vec3(1.0), texture2D(tShade, vUv).rgb, uShade);
          if (uLine > 0.0) {
            // the pixels just outside the part's silhouette
            vec2 o = uTexel * uLine;
            vec2 near = vec2(0.0); // x: a part with an error, y: the part pointed at
            near = max(near, texture2D(tMask, vUv + vec2(o.x, 0.0)).rg);
            near = max(near, texture2D(tMask, vUv - vec2(o.x, 0.0)).rg);
            near = max(near, texture2D(tMask, vUv + vec2(0.0, o.y)).rg);
            near = max(near, texture2D(tMask, vUv - vec2(0.0, o.y)).rg);
            near = max(near, texture2D(tMask, vUv + o * 0.7071).rg);
            near = max(near, texture2D(tMask, vUv - o * 0.7071).rg);
            near = max(near, texture2D(tMask, vUv + vec2(o.x, -o.y) * 0.7071).rg);
            near = max(near, texture2D(tMask, vUv + vec2(-o.x, o.y) * 0.7071).rg);
            near *= 1.0 - texture2D(tMask, vUv).rg;
            c = mix(c, vec3(0.8, 0.93, 1.0), near.y * uLit);
            c = mix(c, uLineColor, near.x);
          }
          // the blurred glow only: the bloom pass's own output also holds its low-resolution input, which drew every
          // light a second time in coarse steps
          c += texture2D(tGlow, vUv).rgb;
          // tone mapping washes colour out; put some back
          c = max(mix(vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), c, 1.28), 0.0);
          c = sRGBTransferOETF(vec4(AgXToneMapping(c), 1.0)).rgb;
          c += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0;
          gl_FragColor = vec4(c, 1.0);
        }`,
    });
    this.quad = new FullScreenQuad(this.mat);
    // edges and weights are fractions between 0 and 1: 8 bits hold them (three.js uses half-float, twice the memory traffic)
    for (const t of this.smaaTargets()) t.texture.type = THREE.UnsignedByteType;
    this.smaa.renderToScreen = true;
  }

  private smaaTargets(): THREE.WebGLRenderTarget[] {
    const s = this.smaa as unknown as { _edgesRT?: THREE.WebGLRenderTarget; _weightsRT?: THREE.WebGLRenderTarget };
    return [s._edgesRT, s._weightsRT].filter((t) => !!t);
  }

  /** Everything with shaders of its own (compiled ahead by Stage.warmUp); the screen is only drawn to by the last step. */
  materials(): { inner: unknown[]; screen: THREE.Material | undefined } {
    return { inner: [this.gtao, this.smaa, this.mat, this.outline].filter((x) => !!x), screen: (this.smaa as unknown as { _materialBlend?: THREE.Material })._materialBlend };
  }

  /** `w`, `h` in drawn pixels; `pr` = drawn pixels per CSS pixel. */
  setSize(w: number, h: number, pr: number): void {
    this.target.setSize(w, h);
    this.flat.setSize(w, h);
    this.smaa.setSize(w, h);
    this.outline?.setSize(w, h);
    this.mat.uniforms.uTexel.value.set(1 / w, 1 / h);
    this.lineWidth = 1.1 * pr;
    // corner shading is soft anyway: half resolution looks the same and gives back most of its cost (DEVLOG)
    const ao = Math.min(0.5, 1 / pr);
    this.gtao?.setSize(Math.ceil(w * ao), Math.ceil(h * ao));
    this.stale = true;
  }
  private lineWidth = 1;
  private lit = 0;

  /** Samples per pixel in the scene buffer. Returns true if that changed. */
  setSamples(n: number): boolean {
    if (this.target.samples === n) return false;
    this.target.samples = n;
    this.target.dispose();
    return true;
  }

  render(): void {
    const { r, mat } = this, u = mat.uniforms;
    r.setRenderTarget(this.target);
    r.render(this.scene, this.camera);
    if (this.gtao && this.shade && this.stale) {
      this.gtao.render(r, this.target, this.target, 0, false);
      this.stale = false;
    }
    u.uShade.value = this.gtao && this.shade ? SHADE : 0;
    // the soft line needs to know what is in front: the corner shading's buffer has that
    const mask = this.outline, depth = this.gtao && this.shade ? (this.gtao as unknown as { depthTexture?: THREE.Texture }).depthTexture ?? null : null;
    const soft = !!mask?.litCount && !!depth;
    this.lit = soft ? Math.min(0.75, this.lit + 0.12) : 0;
    u.uLit.value = this.lit;
    u.uLine.value = mask?.count || soft ? this.lineWidth : 0;
    if (mask && (mask.count || soft)) mask.render(r, depth);
    r.setRenderTarget(this.flat);
    this.quad.render(r);
    this.smaa.render(r, this.flat, this.flat, 0, false);
  }

  dispose(): void {
    this.target.dispose();
    this.flat.dispose();
    this.smaa.dispose();
    this.gtao?.dispose();
    this.outline?.dispose();
    this.mat.dispose();
    this.quad.dispose();
  }
}

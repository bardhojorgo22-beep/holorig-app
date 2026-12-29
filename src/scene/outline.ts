/**
 * Which pixels belong to a few chosen parts: only their meshes are drawn, flat, into a mask. The last step of the
 * picture (post.ts) draws a line on the pixels just outside it. Two kinds of line, in two colours of the mask:
 *   - red: parts with an error (camera layer OUTLINE_LAYER). Drawn whether or not the part is in front, so a problem
 *     part behind another one still shows where it is;
 *   - green: the part you point at or picked (LIT_LAYER). Only where you can see the part itself.
 * three's OutlinePass re-renders the whole scene twice and blurs at full resolution (~10 fps on an Iris Xe); this
 * costs a handful of draw calls.
 */
import * as THREE from "three";

export const OUTLINE_LAYER = 5;
export const LIT_LAYER = 6;

export class SilhouetteMask {
  private mask = new THREE.WebGLRenderTarget(1, 1);
  private red = new THREE.MeshBasicMaterial({ color: 0xff0000, side: THREE.DoubleSide, depthTest: false, depthWrite: false });
  /** Leaves out what something else covers, by looking up how far away the picture is there. */
  private green = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.MaxEquation,
    uniforms: { tDepth: { value: null as THREE.Texture | null }, uSize: { value: new THREE.Vector2(1, 1) }, uNear: { value: 1 }, uFar: { value: 2 } },
    vertexShader: "varying float vZ; void main(){ vec4 p = modelViewMatrix * vec4(position, 1.0); vZ = -p.z; gl_Position = projectionMatrix * p; }",
    fragmentShader: `varying float vZ; uniform highp sampler2D tDepth; uniform vec2 uSize; uniform float uNear; uniform float uFar;
      void main(){
        float d = texture2D(tDepth, gl_FragCoord.xy / uSize).r;
        // 1.3 cm to spare: fans keep turning while that picture of the distances stands still
        if (vZ > uNear * uFar / (uFar - d * (uFar - uNear)) + 1.3) discard;
        gl_FragColor = vec4(0.0, 1.0, 0.0, 1.0); }`,
  });
  private selected: THREE.Object3D[] = [];
  private lit: THREE.Object3D[] = [];

  constructor(private scene: THREE.Scene, private camera: THREE.PerspectiveCamera) {}

  get texture(): THREE.Texture { return this.mask.texture; }

  private mark(was: THREE.Object3D[], now: THREE.Object3D[], layer: number): THREE.Object3D[] {
    for (const o of was) o.traverse((c) => c.layers.disable(layer));
    for (const o of now) o.traverse((c) => { if ((c as THREE.Mesh).isMesh && !c.userData.noPick) c.layers.enable(layer); });
    return now;
  }

  /** Parts with an error; an empty list draws nothing. */
  setSelected(objs: THREE.Object3D[]): void {
    this.selected = this.mark(this.selected, objs, OUTLINE_LAYER);
  }

  /** The parts pointed at or picked. */
  setLit(objs: THREE.Object3D[]): void {
    this.lit = this.mark(this.lit, objs, LIT_LAYER);
  }

  /** Parts rebuilt on a swap get new meshes: call after the scene changes while something is selected. */
  refresh(): void {
    if (this.selected.length) this.setSelected(this.selected);
    if (this.lit.length) this.setLit(this.lit);
  }

  get count(): number {
    return this.selected.length;
  }

  get litCount(): number {
    return this.lit.length;
  }

  setSize(w: number, h: number): void {
    this.mask.setSize(w, h);
    this.green.uniforms.uSize.value.set(w, h);
  }

  /** `depth`: how far away everything in the picture is (the corner shading's buffer). */
  render(renderer: THREE.WebGLRenderer, depth: THREE.Texture | null): void {
    const cam = this.camera, layers = cam.layers.mask, bg = this.scene.background, ov = this.scene.overrideMaterial;
    const clear = renderer.getClearColor(new THREE.Color()), alpha = renderer.getClearAlpha(), auto = renderer.autoClear;
    this.scene.background = null;
    renderer.setRenderTarget(this.mask);
    renderer.setClearColor(0x000000, 1);
    renderer.clear();
    renderer.autoClear = false;
    const u = this.green.uniforms;
    u.tDepth.value = depth;
    u.uNear.value = cam.near;
    u.uFar.value = cam.far;
    for (const [list, layer, m] of [[this.selected, OUTLINE_LAYER, this.red], [depth ? this.lit : [], LIT_LAYER, this.green]] as const) {
      if (!list.length) continue;
      cam.layers.set(layer);
      this.scene.overrideMaterial = m;
      renderer.render(this.scene, cam);
    }
    renderer.autoClear = auto;
    this.scene.overrideMaterial = ov;
    this.scene.background = bg;
    cam.layers.mask = layers;
    renderer.setClearColor(clear, alpha);
  }

  dispose(): void {
    this.mask.dispose();
    this.red.dispose();
    this.green.dispose();
  }
}

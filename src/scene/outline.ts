/**
 * A thin, steady outline around a few selected parts (the parts with an error), built for an integrated GPU:
 *   1. only the selected meshes are drawn, flat white, into a mask (camera layer OUTLINE_LAYER, no other mesh);
 *   2. one full-screen pass draws `color` on the pixels just outside the mask's edge, over the image.
 * three's OutlinePass re-renders the whole scene twice and blurs at full resolution (~10 fps on an Iris Xe);
 * this costs a handful of draw calls and one 9-tap pass. The line is drawn whether or not the part is in front,
 * so a problem part behind another one still shows where it is.
 */
import * as THREE from "three";
import { Pass, FullScreenQuad } from "three/examples/jsm/postprocessing/Pass.js";

export const OUTLINE_LAYER = 5;

export class SilhouetteOutlinePass extends Pass {
  private scene: THREE.Scene;
  private camera: THREE.Camera;
  private mask = new THREE.WebGLRenderTarget(1, 1);
  private flat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });
  private quad: FullScreenQuad;
  private selected: THREE.Object3D[] = [];
  private mat: THREE.ShaderMaterial;

  constructor(scene: THREE.Scene, camera: THREE.Camera, color: THREE.Color, widthPx = 1.5) {
    super();
    this.scene = scene;
    this.camera = camera;
    this.mat = new THREE.ShaderMaterial({
      uniforms: { tDiffuse: { value: null }, tMask: { value: this.mask.texture }, uTexel: { value: new THREE.Vector2(1, 1) }, uColor: { value: color }, uWidth: { value: widthPx } },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: `uniform sampler2D tDiffuse; uniform sampler2D tMask; uniform vec2 uTexel; uniform vec3 uColor; uniform float uWidth; varying vec2 vUv;
        void main(){
          vec4 base = texture2D(tDiffuse, vUv);
          float inside = texture2D(tMask, vUv).r;
          vec2 o = uTexel * uWidth;
          float near = 0.0;
          near = max(near, texture2D(tMask, vUv + vec2(o.x, 0.0)).r);
          near = max(near, texture2D(tMask, vUv - vec2(o.x, 0.0)).r);
          near = max(near, texture2D(tMask, vUv + vec2(0.0, o.y)).r);
          near = max(near, texture2D(tMask, vUv - vec2(0.0, o.y)).r);
          near = max(near, texture2D(tMask, vUv + o * 0.7071).r);
          near = max(near, texture2D(tMask, vUv - o * 0.7071).r);
          near = max(near, texture2D(tMask, vUv + vec2(o.x, -o.y) * 0.7071).r);
          near = max(near, texture2D(tMask, vUv + vec2(-o.x, o.y) * 0.7071).r);
          float edge = near * (1.0 - inside);
          gl_FragColor = vec4(mix(base.rgb, uColor, edge), base.a);
        }`,
    });
    this.quad = new FullScreenQuad(this.mat);
    this.enabled = false;
  }

  /** Parts to outline (their meshes join OUTLINE_LAYER); an empty list turns the pass off. */
  setSelected(objs: THREE.Object3D[]): void {
    for (const o of this.selected) o.traverse((c) => c.layers.disable(OUTLINE_LAYER));
    this.selected = objs;
    for (const o of objs) o.traverse((c) => { if ((c as THREE.Mesh).isMesh && !c.userData.noPick) c.layers.enable(OUTLINE_LAYER); });
    this.enabled = objs.length > 0;
  }

  /** Parts rebuilt on a swap get new meshes: call after the scene changes while something is selected. */
  refresh(): void {
    if (this.selected.length) this.setSelected(this.selected);
  }

  get count(): number {
    return this.enabled ? this.selected.length : 0;
  }

  /** Line width in drawn pixels (the stage scales it with the resolution). */
  setWidth(px: number): void {
    this.mat.uniforms.uWidth.value = px;
  }

  setSize(w: number, h: number): void {
    this.mask.setSize(w, h);
    this.mat.uniforms.uTexel.value.set(1 / w, 1 / h);
  }

  render(renderer: THREE.WebGLRenderer, writeBuffer: THREE.WebGLRenderTarget, readBuffer: THREE.WebGLRenderTarget): void {
    // 1. mask: only the selected meshes, flat white on black
    const cam = this.camera;
    const layers = cam.layers.mask;
    const bg = this.scene.background, ov = this.scene.overrideMaterial;
    const clear = renderer.getClearColor(new THREE.Color()), alpha = renderer.getClearAlpha();
    cam.layers.set(OUTLINE_LAYER);
    this.scene.background = null;
    this.scene.overrideMaterial = this.flat;
    renderer.setRenderTarget(this.mask);
    renderer.setClearColor(0x000000, 1);
    renderer.clear();
    renderer.render(this.scene, cam);
    this.scene.overrideMaterial = ov;
    this.scene.background = bg;
    cam.layers.mask = layers;
    renderer.setClearColor(clear, alpha);
    // 2. the line, over the image
    this.mat.uniforms.tDiffuse.value = readBuffer.texture;
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    this.quad.render(renderer);
  }

  dispose(): void {
    this.mask.dispose();
    this.flat.dispose();
    this.mat.dispose();
    this.quad.dispose();
  }
}

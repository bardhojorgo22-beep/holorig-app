/**
 * Which pixels belong to a few selected parts (the parts with an error): only their meshes are drawn, flat white, into
 * a mask (camera layer OUTLINE_LAYER). The last step of the picture (post.ts) draws the red line on the pixels just
 * outside it. three's OutlinePass re-renders the whole scene twice and blurs at full resolution (~10 fps on an Iris
 * Xe); this costs a handful of draw calls. The line is drawn whether or not the part is in front, so a problem part
 * behind another one still shows where it is.
 */
import * as THREE from "three";

export const OUTLINE_LAYER = 5;

export class SilhouetteMask {
  private mask = new THREE.WebGLRenderTarget(1, 1);
  private flat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });
  private selected: THREE.Object3D[] = [];

  constructor(private scene: THREE.Scene, private camera: THREE.Camera) {}

  get texture(): THREE.Texture { return this.mask.texture; }

  /** Parts to outline (their meshes join OUTLINE_LAYER); an empty list draws nothing. */
  setSelected(objs: THREE.Object3D[]): void {
    for (const o of this.selected) o.traverse((c) => c.layers.disable(OUTLINE_LAYER));
    this.selected = objs;
    for (const o of objs) o.traverse((c) => { if ((c as THREE.Mesh).isMesh && !c.userData.noPick) c.layers.enable(OUTLINE_LAYER); });
  }

  /** Parts rebuilt on a swap get new meshes: call after the scene changes while something is selected. */
  refresh(): void {
    if (this.selected.length) this.setSelected(this.selected);
  }

  get count(): number {
    return this.selected.length;
  }

  setSize(w: number, h: number): void {
    this.mask.setSize(w, h);
  }

  render(renderer: THREE.WebGLRenderer): void {
    const cam = this.camera, layers = cam.layers.mask, bg = this.scene.background, ov = this.scene.overrideMaterial;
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
  }

  dispose(): void {
    this.mask.dispose();
    this.flat.dispose();
  }
}

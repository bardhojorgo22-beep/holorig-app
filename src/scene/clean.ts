/**
 * The last step of a photo: takes the grain out without losing the edges. The tracer also hands over a picture of each
 * pixel's own colour and direction (it looks through the glass for them), so light is only shared between pixels on the
 * same surface. An edge-avoiding wavelet filter (Dammertz et al. 2010) with the noise-aware brightness weight of SVGF
 * (Schied et al. 2017), run once on the GPU. It has the shape the path tracer expects of a denoiser.
 */
import * as THREE from "three/webgpu";
import { screenCoordinate, texture, uniform, wgslFn } from "three/tsl";
import { UnpackAuxKernel } from "three-gpu-pathtracer/src/webgpu/compute/UnpackAuxKernel.js";
import { createAuxImageTarget } from "three-gpu-pathtracer/src/webgpu/compute/targets.js";

const STEPS = [1, 2, 4, 8, 16];

/** Splits off the surface's own colour (kept exactly) and measures how noisy the light on it is. Lone hot pixels go. */
const prepare = wgslFn(/* wgsl */ `
  fn prepare(color: texture_2d<f32>, albedo: texture_2d<f32>, normal: texture_2d<f32>, frag: vec2f) -> vec4f {
    let d = vec2i(textureDimensions(color));
    let p = vec2i(frag);
    let n0 = textureLoad(normal, p, 0).xyz * 2.0 - 1.0;
    let a0 = textureLoad(albedo, p, 0).rgb;
    var peak = 0.0;
    var m1 = 0.0;
    var m2 = 0.0;
    var w = 0.0;
    let k = vec3f(0.2126, 0.7152, 0.0722);
    for (var y = -3; y <= 3; y++) {
      for (var x = -3; x <= 3; x++) {
        let q = clamp(p + vec2i(x, y), vec2i(0), d - vec2i(1));
        let aq = textureLoad(albedo, q, 0).rgb;
        let l = dot(log(vec3f(1.0) + max(textureLoad(color, q, 0).rgb, vec3f(0.0)) / (aq + 0.04)), k);
        if (abs(x) <= 1 && abs(y) <= 1 && (x != 0 || y != 0)) { peak = max(peak, l); }
        let nq = textureLoad(normal, q, 0).xyz * 2.0 - 1.0;
        let da = aq - a0;
        let wq = pow(max(dot(n0, nq) / max(length(n0) * length(nq), 1e-4), 0.0), 32.0) * exp(-dot(da, da) * 60.0);
        m1 += l * wq;
        m2 += l * l * wq;
        w += wq;
      }
    }
    var c = log(vec3f(1.0) + max(textureLoad(color, p, 0).rgb, vec3f(0.0)) / (a0 + 0.04));
    let l0 = dot(c, k);
    if (l0 > peak * 1.15) { c *= peak * 1.15 / max(l0, 1e-4); }
    let mean = m1 / max(w, 1e-4);
    return vec4f(c, max(m2 / max(w, 1e-4) - mean * mean, 0.0));
  }`);

const smooth = wgslFn(/* wgsl */ `
  fn smoothLight(light: texture_2d<f32>, albedo: texture_2d<f32>, normal: texture_2d<f32>, frag: vec2f, stride: f32) -> vec4f {
    let d = vec2i(textureDimensions(light));
    let p = vec2i(frag);
    let s = i32(stride);
    let c0 = textureLoad(light, p, 0);
    let n0 = textureLoad(normal, p, 0).xyz * 2.0 - 1.0;
    let a0 = textureLoad(albedo, p, 0).rgb;
    let k = vec3f(0.2126, 0.7152, 0.0722);
    let l0 = dot(c0.rgb, k);
    var v = 0.0;
    for (var y = -1; y <= 1; y++) {
      for (var x = -1; x <= 1; x++) {
        v += textureLoad(light, clamp(p + vec2i(x, y), vec2i(0), d - vec2i(1)), 0).a * f32((2 - abs(x)) * (2 - abs(y))) / 16.0;
      }
    }
    let reach = 1.0 / (STRENGTH * sqrt(v) + 0.004);
    var sum = vec3f(0.0);
    var sumV = 0.0;
    var w = 0.0;
    var h = array<f32, 3>(0.375, 0.25, 0.0625);
    for (var y = -2; y <= 2; y++) {
      for (var x = -2; x <= 2; x++) {
        let q = p + vec2i(x, y) * s;
        if (q.x < 0 || q.y < 0 || q.x >= d.x || q.y >= d.y) { continue; }
        let cq = textureLoad(light, q, 0);
        let nq = textureLoad(normal, q, 0).xyz * 2.0 - 1.0;
        let da = textureLoad(albedo, q, 0).rgb - a0;
        var wq = h[abs(x)] * h[abs(y)];
        wq *= pow(max(dot(n0, nq) / max(length(n0) * length(nq), 1e-4), 0.0), 64.0);
        wq *= exp(-dot(da, da) * 120.0 - abs(dot(cq.rgb, k) - l0) * reach);
        sum += cq.rgb * wq;
        sumV += cq.a * wq * wq;
        w += wq;
      }
    }
    if (w < 1e-5) { return c0; }
    return vec4f(sum / w, sumV / (w * w));
  }`.replace("STRENGTH", "2.2"));

const finish = wgslFn(/* wgsl */ `
  fn finish(light: texture_2d<f32>, albedo: texture_2d<f32>, frag: vec2f) -> vec4f {
    let p = vec2i(frag);
    return vec4f((exp(textureLoad(light, p, 0).rgb) - vec3f(1.0)) * (textureLoad(albedo, p, 0).rgb + 0.04), 1.0);
  }`);

export class CleanUp extends THREE.EventDispatcher<{ progress: { progress: number }; error: { error: Error } }> {
  readonly useAuxiliaryBuffers = true;
  readonly running = false;
  complete = false;
  texture: THREE.Texture | null = null;
  private renderer!: THREE.WebGPURenderer;
  private unpack = new UnpackAuxKernel().setWorkgroupSize(8, 8, 1);
  private albedo = createAuxImageTarget("Photo Albedo");
  private normal = createAuxImageTarget("Photo Normal");
  private rts = [0, 1].map(() => new THREE.RenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false }));

  init(renderer: THREE.WebGPURenderer): void { this.renderer = renderer; }

  /** The path tracer calls this once the samples are in. */
  update(color: THREE.Texture, aux: THREE.Texture | null = null): THREE.Texture | null {
    if (this.complete || !aux) return this.texture;
    const r = this.renderer;
    const { width, height } = aux.image as { width: number; height: number };
    for (const t of [this.albedo, this.normal]) t.setSize(width, height, 1);
    this.unpack.auxTarget = aux;
    this.unpack.albedoTarget = this.albedo;
    this.unpack.normalTarget = this.normal;
    r.compute(this.unpack.kernel, this.unpack.getDispatchSize(width, height));

    const before = r.getRenderTarget();
    const quad = new THREE.QuadMesh(undefined as never);
    const used: THREE.Material[] = [];
    let [into, from] = this.rts;
    const pass = (node: THREE.Node) => {
      const m = new THREE.NodeMaterial();
      m.fragmentNode = node;
      m.depthTest = m.depthWrite = false;
      m.blending = THREE.NoBlending;
      used.push(m);
      quad.material = m;
      into.setSize(width, height);
      r.setRenderTarget(into);
      quad.render(r);
      [into, from] = [from, into];
    };
    const albedo = texture(this.albedo), normal = texture(this.normal), frag = screenCoordinate;
    pass(prepare({ color: texture(color), albedo, normal, frag }) as unknown as THREE.Node);
    for (const s of STEPS) pass(smooth({ light: texture(from.texture), albedo, normal, frag, stride: uniform(s) }) as unknown as THREE.Node);
    pass(finish({ light: texture(from.texture), albedo, frag }) as unknown as THREE.Node);
    r.setRenderTarget(before);
    for (const m of used) m.dispose();
    this.texture = from.texture;
    this.complete = true;
    return this.texture;
  }

  reset(): void {
    this.complete = false;
    this.texture = null;
  }

  dispose(): void {
    for (const t of this.rts) t.dispose();
    this.albedo.dispose();
    this.normal.dispose();
  }
}

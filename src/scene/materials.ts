/**
 * Shader patches on three.js standard materials: the web stand-in for the Lens'
 * "HoloRig Surface" shader. One patch adds, per material:
 *   - part tint (selection cyan / PSU warning red / swap pulse), one uniform shared by the part;
 *   - intro clip: everything above the scan line is cut, with a glowing cyan edge;
 *   - ARGB rainbow: the emissive term is recoloured by a hue that runs across world space
 *     and time (the Lens' animated rainbow strips, fan rings and board lighting);
 *   - theme recolour (case + fan frames): dark texture areas -> lo colour, bright -> hi colour,
 *     like PartTheme's themeLo / themeHi, so the grey case shell reads white or gunmetal.
 */
import * as THREE from "three";

export const globalUniforms = {
  uTime: { value: 0 },
  /** Intro scan line (world y, cm). Large = nothing clipped. */
  uClipY: { value: 1e4 },
  /** ARGB strength (0 = off). Set by setRgbMode(). */
  uRgb: { value: 0.5 },
  /** 0 = lights run between the mood's two colours (uRgbColor, uRgbColor2), 1 = the animated rainbow. */
  uRgbRainbow: { value: 0 },
  uRgbColor: { value: new THREE.Color(0.62, 0.78, 1.0) },
  uRgbColor2: { value: new THREE.Color(0.62, 0.78, 1.0) },
  /** 1 while the selective-bloom pass renders: surfaces output only their emitted light (lights, ARGB, warning tint). */
  uEmissiveOnly: { value: 0 },
  /** The light strips are on up to this height (world y, cm): they climb the case when the PC is switched on. Large = all on. */
  uLightTop: { value: 1e4 },
  /** 1 with post-processing: lights are twice as bright as in Low graphics, which has no glow around them. */
  uLitBoost: { value: 0 },
};

/** RGB lighting in the viewer: off, subtle (the mood's two colours, default) or full (the animated rainbow). */
export type RgbMode = "off" | "subtle" | "full";
/** Full mode's strip level: the old look's energy. Tone mapping turns brighter LEDs white, so colour comes from saturation. */
export const FULL_RGB = 0.85;
export const SUBTLE_RGB = 0.5;
export function setRgbMode(mode: RgbMode): void {
  globalUniforms.uRgb.value = mode === "off" ? 0 : mode === "subtle" ? SUBTLE_RGB : FULL_RGB;
  globalUniforms.uRgbRainbow.value = mode === "full" ? 1 : 0;
}

export interface PartUniforms {
  uTint: { value: THREE.Vector4 };
  /** 1 = the tint also colours the part a little (small parts); 0 = edge glow only (the case shell, so it never washes over the build). */
  uTintFill: { value: number };
  /** Per-part ARGB switch (0 = a non-RGB part: its light strips stay dark). */
  uRgbPart: { value: number };
}

export function makePartUniforms(): PartUniforms {
  return { uTint: { value: new THREE.Vector4(0, 0, 0, 0) }, uTintFill: { value: 1 }, uRgbPart: { value: 1 } };
}

export interface ThemeUniforms {
  uLo: { value: THREE.Color };
  uHi: { value: THREE.Color };
  uOn: { value: number };
}

export interface PatchOptions {
  part: PartUniforms;
  /** Rainbow phase (0..1) when the emissive term is ARGB light. */
  rainbow?: number;
  /** Strength multiplier of the rainbow emissive. */
  rainbowGain?: number;
  theme?: ThemeUniforms;
}

const RAINBOW_GLSL = /* glsl */ `
vec3 hrHue(float h) {
  vec3 k = clamp(abs(fract(h + vec3(0.0, 2.0/3.0, 1.0/3.0)) * 6.0 - 3.0) - 1.0, 0.0, 1.0);
  return k * k * (3.0 - 2.0 * k);
}`;

/** What each patched material was given, so photo mode can bake the same look into plain materials (photo.ts). */
export const patchInfo = new WeakMap<THREE.Material, PatchOptions>();

export function patchMaterial(mat: THREE.MeshStandardMaterial, o: PatchOptions): void {
  patchInfo.set(mat, o);
  const rainbow = o.rainbow !== undefined;
  const theme = !!o.theme;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTint = o.part.uTint;
    shader.uniforms.uTintFill = o.part.uTintFill;
    shader.uniforms.uTime = globalUniforms.uTime;
    shader.uniforms.uClipY = globalUniforms.uClipY;
    shader.uniforms.uRgb = globalUniforms.uRgb;
    shader.uniforms.uRgbRainbow = globalUniforms.uRgbRainbow;
    shader.uniforms.uRgbColor = globalUniforms.uRgbColor;
    shader.uniforms.uRgbColor2 = globalUniforms.uRgbColor2;
    shader.uniforms.uEmissiveOnly = globalUniforms.uEmissiveOnly;
    shader.uniforms.uLitBoost = globalUniforms.uLitBoost;
    shader.uniforms.uLightTop = globalUniforms.uLightTop;
    shader.uniforms.uRgbPart = o.part.uRgbPart;
    shader.uniforms.uPhase = { value: o.rainbow ?? 0 };
    shader.uniforms.uRbGain = { value: o.rainbowGain ?? 1 };
    if (o.theme) {
      shader.uniforms.uLo = o.theme.uLo;
      shader.uniforms.uHi = o.theme.uHi;
      shader.uniforms.uThemeOn = o.theme.uOn;
    }
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vHrWorld;")
      .replace(
        "#include <project_vertex>",
        "#include <project_vertex>\n  vHrWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;"
      );
    let head = `#include <common>
varying vec3 vHrWorld;
uniform vec4 uTint;
uniform float uTintFill;
uniform float uTime;
uniform float uClipY;
uniform float uRgb;
uniform float uRgbRainbow;
uniform vec3 uRgbColor;
uniform vec3 uRgbColor2;
uniform float uEmissiveOnly;
uniform float uLitBoost;
uniform float uLightTop;
uniform float uRgbPart;
uniform float uPhase;
uniform float uRbGain;
${RAINBOW_GLSL}
`;
    if (theme) head += "uniform vec3 uLo;\nuniform vec3 uHi;\nuniform float uThemeOn;\n";
    let frag = shader.fragmentShader.replace("#include <common>", head);
    frag = frag.replace(
      "#include <clipping_planes_fragment>",
      "#include <clipping_planes_fragment>\n  if (vHrWorld.y > uClipY) discard;"
    );
    if (theme) {
      frag = frag.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
  {
    float l = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
    vec3 themed = mix(uLo, uHi, smoothstep(0.08, 0.6, l));
    diffuseColor.rgb = mix(diffuseColor.rgb, themed, uThemeOn);
  }`
      );
    }
    let emit = "#include <emissivemap_fragment>\n";
    if (rainbow) {
      emit += `  {
    float lum = max(max(totalEmissiveRadiance.r, totalEmissiveRadiance.g), totalEmissiveRadiance.b);
    float h = uPhase + uTime * 0.05 + (vHrWorld.x + vHrWorld.y) * 0.022;
    // full (rainbow) mode: deeper hues (pow pulls the secondary channels down), so the strips read saturated after
    // tone mapping instead of pastel; subtle and off never take this branch's colour
    vec3 col = mix(mix(uRgbColor, uRgbColor2, 0.5 + 0.5 * sin(h * 6.2832)), pow(hrHue(h), vec3(1.7)), uRgbRainbow);
    // switching on: dark above the climbing edge, and brighter right under it
    float below = uLightTop - vHrWorld.y;
    col *= smoothstep(0.0, 2.0, below) * (2.2 - 1.2 * smoothstep(0.0, 7.0, below));
    // every light strip follows the viewer's RGB setting (off / the mood's colours / rainbow); non-RGB parts stay dark
    totalEmissiveRadiance = mix(totalEmissiveRadiance, col * lum * uRbGain * uRgbPart * uRgb, step(0.001, lum));
  }\n`;
    }
    // tint (selection / hover / the soft highlight after a swap; issue colour only where outlines aren't drawn, low
    // quality): a thin rim on the part's silhouette. The surface keeps its own colour and never blooms.
    emit += `  vec3 hrTintEmit;
  {
    float ndv = clamp(abs(dot(normalize(normal), normalize(vViewPosition))), 0.0, 1.0);
    // steep falloff: only true silhouette edges light up (busy parts like fan blades don't take on the colour)
    float rim = pow(1.0 - ndv, 7.0);
    hrTintEmit = uTint.rgb * uTint.a * rim * 1.3;
    totalEmissiveRadiance += hrTintEmit;
  }
  {
    float edge = 1.0 - smoothstep(0.0, 0.6, uClipY - vHrWorld.y);
    totalEmissiveRadiance += vec3(0.75, 0.85, 1.0) * edge * 0.9;
  }
  // selective bloom: only emitted light reaches the bloom buffer (lit surfaces never glow) and the tint never does
  if (uEmissiveOnly > 0.5) { gl_FragColor = vec4(max(totalEmissiveRadiance - hrTintEmit, 0.0), 1.0); return; }
  totalEmissiveRadiance += max(totalEmissiveRadiance - hrTintEmit, 0.0) * uLitBoost;\n`;
    frag = frag.replace("#include <emissivemap_fragment>", emit);
    shader.fragmentShader = frag;
  };
  mat.customProgramCacheKey = () => "hr" + (rainbow ? "R" : "") + (theme ? "T" : "");
}

/** HQ texture set (hq.ts), set before parts are built on capable desktops; null elsewhere (phones keep the base look). */
export interface HqSet {
  powder: THREE.Texture;
  brushed: THREE.Texture;
  brushedRough: THREE.Texture;
  anisotropy: number;
}
let HQ: HqSet | null = null;
export function setHq(h: HqSet | null): void {
  HQ = h;
}
export function hqActive(): boolean {
  return !!HQ;
}
const repeated = new Map<string, THREE.Texture>();
function rep(t: THREE.Texture, r: number, channel: number): THREE.Texture {
  const k = `${t.uuid}|${r}|${channel}`;
  let c = repeated.get(k);
  if (!c) {
    // clones share the image (one upload); only the UV transform differs
    c = t.clone();
    c.repeat.set(r, r);
    c.channel = channel;
    c.needsUpdate = true;
    repeated.set(k, c);
  }
  return c;
}
/** Surface finish detail from the HQ set: satin powder-coat grain, or brushed-metal streaks. No-op without HQ. `channel`: which texture coordinates. */
export function applyFinish(m: THREE.MeshStandardMaterial, finish: "powder" | "brushed", repeat = 4, channel = 0): void {
  if (!HQ) return;
  if (finish === "powder") {
    if (!m.normalMap) {
      m.normalMap = rep(HQ.powder, repeat, channel);
      m.normalScale.set(0.22, 0.22);
    }
  } else {
    if (!m.normalMap) {
      m.normalMap = rep(HQ.brushed, repeat, channel);
      m.normalScale.set(0.3, 0.3);
    }
    if (!m.roughnessMap) {
      m.roughnessMap = rep(HQ.brushedRough, repeat, channel);
      m.roughness = Math.min(1, m.roughness / 0.75); // the map averages ~0.75
    }
  }
  for (const t of [m.map, m.normalMap, m.roughnessMap, m.metalnessMap, m.emissiveMap]) if (t) t.anisotropy = HQ.anisotropy;
}

/** Emissive-only strip material (ARGB strips): rainbow through the same patch. */
export function stripMaterial(part: PartUniforms, phase: number, gain = 3.2): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({
    color: 0x111111,
    emissive: 0xffffff,
    emissiveIntensity: 1,
    roughness: 0.4,
    metalness: 0,
  });
  patchMaterial(m, { part, rainbow: phase, rainbowGain: gain });
  return m;
}

/** Plain solid material (case extras, overlays) with the part patch. */
export function solidMaterial(
  part: PartUniforms,
  color: THREE.ColorRepresentation,
  rough = 0.45,
  metal = 0,
  opts: { map?: THREE.Texture | null; theme?: ThemeUniforms } = {}
): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, map: opts.map ?? null });
  applyFinish(m, metal >= 0.5 ? "brushed" : "powder");
  patchMaterial(m, { part, theme: opts.theme });
  return m;
}

let perfTex: THREE.Texture | null = null;
/** Perforated-metal look (dark dots on white), a texture instead of geometry like the Lens' brush 2. */
export function perforationTexture(): THREE.Texture {
  if (perfTex) return perfTex;
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  g.fillStyle = "#ffffff";
  g.fillRect(0, 0, 64, 64);
  g.fillStyle = "#3a3d42";
  for (let y = 0; y < 4; y++)
    for (let x = 0; x < 4; x++) {
      g.beginPath();
      g.arc(x * 16 + 8 + (y % 2) * 8, y * 16 + 8, 4.2, 0, Math.PI * 2);
      g.fill();
    }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  perfTex = t;
  return t;
}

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
  /** ARGB strength (0 = off). */
  uRgb: { value: 1 },
  /** 1 while the selective-bloom pass renders: surfaces output only their emitted light (lights, ARGB, warning tint). */
  uEmissiveOnly: { value: 0 },
};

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

export function patchMaterial(mat: THREE.MeshStandardMaterial, o: PatchOptions): void {
  const rainbow = o.rainbow !== undefined;
  const theme = !!o.theme;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTint = o.part.uTint;
    shader.uniforms.uTintFill = o.part.uTintFill;
    shader.uniforms.uTime = globalUniforms.uTime;
    shader.uniforms.uClipY = globalUniforms.uClipY;
    shader.uniforms.uRgb = globalUniforms.uRgb;
    shader.uniforms.uEmissiveOnly = globalUniforms.uEmissiveOnly;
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
uniform float uEmissiveOnly;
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
    float h = uPhase + uTime * 0.08 + (vHrWorld.x + vHrWorld.y) * 0.022;
    vec3 rb = mix(totalEmissiveRadiance * 0.0, hrHue(h) * lum * uRbGain, uRgbPart);
    totalEmissiveRadiance = mix(totalEmissiveRadiance, rb, step(0.001, lum) * uRgb);
  }\n`;
    }
    // tint (issue red / amber, selection cyan): an edge glow that follows the part's silhouette (fresnel), plus a
    // light colour shift on small parts. The surface stays opaque and keeps its own material; the case shell gets
    // the edge glow only, so a problem never washes the whole build in red.
    emit += `  vec3 hrTintEmit;
  {
    float fres = pow(1.0 - clamp(abs(dot(normalize(normal), normalize(vViewPosition))), 0.0, 1.0), 2.5);
    float fres2 = pow(1.0 - clamp(abs(dot(normalize(normal), normalize(vViewPosition))), 0.0, 1.0), 1.4);
    float body = mix(0.0, 0.12, uTintFill);
    hrTintEmit = uTint.rgb * uTint.a * (body + mix(fres * 1.2, fres2 * 3.2, uTintFill));
    totalEmissiveRadiance += hrTintEmit;
    // darken toward the tint instead of lightening, so the part reads red, not pink
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * uTint.rgb, clamp(uTint.a, 0.0, 1.0) * 0.55 * uTintFill);
  }
  {
    float edge = 1.0 - smoothstep(0.0, 0.9, uClipY - vHrWorld.y);
    totalEmissiveRadiance += vec3(0.35, 0.85, 1.0) * edge * 4.0;
  }
  // selective bloom: only emitted light reaches the bloom buffer; lit surfaces (a white case) never glow.
  // Only a third of the tint glow blooms: a thin halo on the problem part's edges, not a haze over the scene.
  if (uEmissiveOnly > 0.5) { gl_FragColor = vec4(max(totalEmissiveRadiance - hrTintEmit * 0.65, 0.0), 1.0); return; }\n`;
    frag = frag.replace("#include <emissivemap_fragment>", emit);
    shader.fragmentShader = frag;
  };
  mat.customProgramCacheKey = () => "hr" + (rainbow ? "R" : "") + (theme ? "T" : "");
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

/**
 * Can this browser draw 3D, and is there a graphics chip behind it? The first question to the graphics driver can take
 * long (over a second where the processor does the drawing), so a worker asks it and the page stays usable meanwhile.
 * After that the page's own 3D canvas starts at once. No three.js in here.
 */
export interface Gl { ok: boolean; /** Drawn by the processor: no working graphics chip. */ soft: boolean }

const SOFT = /swiftshader|llvmpipe|software|softpipe|basic render/i;
export const isSoft = (renderer: string): boolean => SOFT.test(renderer);

function ask(c: HTMLCanvasElement | OffscreenCanvas): string | null {
  const gl = c.getContext("webgl2") as WebGL2RenderingContext | null;
  if (!gl) return null;
  const dbg = gl.getExtension("WEBGL_debug_renderer_info"), name = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : "unknown";
  gl.getExtension("WEBGL_lose_context")?.loseContext();
  return name;
}

/** The same question on the page itself: for browsers whose workers can't draw. */
function askHere(): Gl {
  try {
    const name = ask(document.createElement("canvas"));
    return { ok: name !== null, soft: name !== null && isSoft(name) };
  } catch {
    return { ok: false, soft: false };
  }
}

export function checkGl(): Promise<Gl> {
  if (typeof OffscreenCanvas === "undefined" || typeof Worker === "undefined") return Promise.resolve(askHere());
  return new Promise((done) => {
    let worker: Worker | null = null, url = "";
    const end = (name: string | null) => {
      clearTimeout(timer);
      worker?.terminate();
      URL.revokeObjectURL(url);
      done(name === null ? askHere() : { ok: true, soft: isSoft(name) });
    };
    const timer = setTimeout(() => end(null), 5000);
    try {
      url = URL.createObjectURL(new Blob([`${ask.toString().replace(/^function \w+/, "const ask = function")};let n=null;try{n=ask(new OffscreenCanvas(1,1))}catch{}postMessage(n)`], { type: "text/javascript" }));
      worker = new Worker(url);
      worker.onmessage = (e) => end(e.data as string | null);
      worker.onerror = () => end(null);
    } catch {
      end(null);
    }
  });
}

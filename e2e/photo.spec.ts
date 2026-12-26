/** Photo mode: the button only shows where it can work, and a photo can be taken, saved, cancelled and outdated. */
import { test, expect, type Page } from "@playwright/test";

type Photo = { canvas: HTMLCanvasElement };
type Hook = { holorig: { view: { openPhoto(o: object): Promise<Photo | null> } } };

async function open(page: Page): Promise<void> {
  await page.addInitScript(() => localStorage.setItem("holorig.tour", "done"));
  await page.goto("/builder/#preset=1440p");
  await page.waitForFunction(() => document.body.dataset.ready === "1", null, { timeout: 60_000 });
}
const hasGpu = (page: Page) => page.evaluate(async () => !!(await (navigator as unknown as { gpu?: { requestAdapter(): Promise<unknown> } }).gpu?.requestAdapter()));

test("no WebGPU: no photo button, and nothing extra is downloaded", async ({ page }) => {
  const extra: string[] = [];
  page.on("request", (r) => { if (/assets\/photo-/.test(r.url())) extra.push(r.url()); });
  await page.addInitScript(() => Object.defineProperty(Navigator.prototype, "gpu", { get: () => undefined }));
  await open(page);
  await expect(page.locator("#explode")).toBeVisible();
  await page.waitForTimeout(500);
  await expect(page.locator("#photo")).toBeHidden();
  expect(extra).toEqual([]);
});

test("a graphics chip that fails: the panel goes away and the 3D view is still there", async ({ page }) => {
  await open(page);
  test.skip(!(await hasGpu(page)), "needs WebGPU");
  await page.evaluate(() => { (navigator as unknown as { gpu: { requestAdapter: unknown } }).gpu.requestAdapter = () => Promise.reject(new Error("no")); });
  await page.click("#photo");
  await expect(page.locator(".toast")).toContainText("The photo didn't work");
  await expect(page.locator(".photo-panel")).toHaveCount(0);
  await expect(page.locator("#explode")).toBeVisible();
});

test("cancel with Escape, and a changed build closes the photo", async ({ page }) => {
  await open(page);
  test.skip(!(await hasGpu(page)), "needs WebGPU");
  await page.click("#photo");
  await expect(page.locator(".photo-panel")).toBeVisible();
  await expect(page.locator("#explode")).toBeHidden();
  await page.keyboard.press("Escape");
  await expect(page.locator(".photo-panel, canvas.photo")).toHaveCount(0);
  await expect(page.locator("#photo")).toBeFocused();
  await page.click("#photo");
  await expect(page.locator("canvas.photo")).toHaveCount(1);
  await page.locator("[data-preset=budget]").click();
  await expect(page.locator(".photo-panel, canvas.photo")).toHaveCount(0);
  await expect(page.locator("#explode")).toBeVisible();
});

test("a finished photo shows a lit PC on a dark set", async ({ page }) => {
  await open(page);
  test.skip(!(await hasGpu(page)), "needs WebGPU");
  const [centre, corner, spread] = await page.evaluate(async () => {
    let ready = () => {};
    const done = new Promise<void>((r) => (ready = r));
    const photo = (await (window as unknown as Hook).holorig.view.openPhoto({ samples: 4, onProgress: (s: string) => { if (s === "done") setTimeout(ready, 50); }, onClosed: () => ready() })) as unknown as { png(): Promise<Blob> };
    await done;
    const img = await createImageBitmap(await photo.png());
    const c = new OffscreenCanvas(img.width, img.height), g = c.getContext("2d")!;
    g.drawImage(img, 0, 0);
    const mean = (x: number, y: number, w: number, h: number) => { const d = g.getImageData(x * img.width, y * img.height, w * img.width, h * img.height).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i] + d[i + 1] + d[i + 2]; return s / d.length / 0.75; };
    return [mean(0.35, 0.3, 0.3, 0.4), mean(0, 0, 0.1, 0.1), Math.abs(mean(0.35, 0.3, 0.1, 0.1) - mean(0.55, 0.45, 0.1, 0.1))];
  });
  expect(centre).toBeGreaterThan(corner + 25);
  expect(spread).toBeGreaterThan(3);
});

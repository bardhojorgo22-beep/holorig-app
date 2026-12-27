/** Updating a shop's prices must never lose its phone number, currency or extras. */
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, rmSync, writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";

const id = "zz-test-only", saved = `data/shops/${id}.json`, dir = mkdtempSync(join(tmpdir(), "shop-"));
const run = (...a: string[]) => execFileSync("npx", ["vite-node", "scripts/add-shop.ts", ...a, `--id=${id}`], { encoding: "utf8" });
const read = () => JSON.parse(readFileSync(saved, "utf8"));
afterAll(() => { rmSync(saved, { force: true }); rmSync(dir, { recursive: true, force: true }); });

describe("add-shop", () => {
  it("keeps everything but the prices when a shop is updated", () => {
    expect(existsSync(saved)).toBe(false);
    writeFileSync(join(dir, "a.csv"), "AMD Ryzen 5 5600X;18000\n");
    writeFileSync(join(dir, "b.csv"), "AMD Ryzen 5 5600X;17000\n");
    writeFileSync(join(dir, "x.csv"), "Montimi;3000\n");
    run("--", join(dir, "a.csv"), "--name=Dyqani", "--currency=ALL", "--lang=sq", "--whatsapp=355690000000", "--email=a@b.al", `--extras=${join(dir, "x.csv")}`);
    const first = read();
    expect(first.extras).toEqual([{ name: "Montimi", price: 3000 }]);
    run("--", join(dir, "b.csv"));
    expect(read()).toEqual({ ...first, parts: { "amd-ryzen-5-5600x": { price: 17000 } } });
    run("--", join(dir, "b.csv"), "--email=", "--extras=");
    expect(read()).toMatchObject({ currency: "ALL", whatsapp: "355690000000" });
    expect(read().email).toBeUndefined();
    expect(read().extras).toBeUndefined();
  }, 60_000);
});

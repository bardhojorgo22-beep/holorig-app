// Two helpers of three-gpu-pathtracer that ship without types (used by clean.ts).
declare module "three-gpu-pathtracer/src/webgpu/compute/UnpackAuxKernel.js" {
  import type { ComputeNode, StorageTexture, Texture } from "three/webgpu";
  export class UnpackAuxKernel {
    auxTarget: Texture;
    albedoTarget: StorageTexture;
    normalTarget: StorageTexture;
    readonly kernel: ComputeNode;
    setWorkgroupSize(x: number, y: number, z: number): this;
    getDispatchSize(x: number, y: number): [number, number, number];
  }
}
declare module "three-gpu-pathtracer/src/webgpu/compute/targets.js" {
  import type { StorageTexture } from "three/webgpu";
  export function createAuxImageTarget(name?: string): StorageTexture;
}

import { defineConfig } from "tsdown";

/**
 * One entry, because a setup script wants one import line. Nothing needs keeping external:
 * envy has no runtime dependencies, and Node's own modules stay external on this platform.
 */
export default defineConfig({
  entry: ["src/index.ts"],
  format: "esm",
  platform: "node",
  target: "node22",
  dts: true,
  clean: true,
  treeshake: true,
  sourcemap: true,
});

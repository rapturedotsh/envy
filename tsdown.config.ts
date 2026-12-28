import { defineConfig } from "tsdown";

/**
 * One entry, because a setup script wants one import line. Nothing is bundled in, because
 * there is nothing to bundle: envy has no runtime dependencies.
 */
export default defineConfig({
  entry: ["src/index.ts"],
  format: "esm",
  platform: "node",
  target: "node22",
  external: [/^node:/],
  dts: true,
  clean: true,
  treeshake: true,
  sourcemap: true,
});

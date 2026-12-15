import { defineConfig } from "vite";
// @ts-ignore build-time JavaScript plugin
import { pwaBuild } from "./scripts/pwa-build.mjs";
let thisBase = "/";
export default defineConfig({
  plugins: [
    {
      name: "bulk-life-public-assets",
      apply: "build",
      // Model loaders and image selectors also construct URLs at runtime.
      configResolved(config) { thisBase = config.base; },
      renderChunk(code) {
        if (thisBase === "/") return null;
        return code.replace(/(["'`])\/assets\//g, "$1" + thisBase + "assets/");
      },
    },
    pwaBuild(),
  ],
  preview: { host: "0.0.0.0", port: 4178, strictPort: true },
});

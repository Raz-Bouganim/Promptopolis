import { defineConfig } from "electron-vite";
import react from "@vitejs/plugin-react";
import { resolve } from "node:path";

export default defineConfig({
  main: {
    build: {
      lib: { entry: resolve(__dirname, "src/main/index.ts") },
      rollupOptions: {
        external: ["@anthropic-ai/claude-agent-sdk"],
      },
    },
  },
  preload: {
    build: {
      // A sandboxed preload can't be an ES module.
      lib: { entry: resolve(__dirname, "src/preload/index.ts"), formats: ["cjs"] },
    },
  },
  renderer: {
    root: resolve(__dirname, "src/renderer"),
    build: {
      rollupOptions: {
        input: resolve(__dirname, "src/renderer/index.html"),
      },
    },
    plugins: [react()],
  },
});

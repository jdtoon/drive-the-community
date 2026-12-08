import path from "node:path";
import { fileURLToPath } from "node:url";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import { defineConfig } from "vite";

const packageDir = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  root: path.join(packageDir, "showcase"),
  plugins: [svelte()],
  resolve: {
    conditions: ["svelte", "browser"],
  },
  build: {
    outDir: path.join(packageDir, "dist"),
    emptyOutDir: true,
  },
});

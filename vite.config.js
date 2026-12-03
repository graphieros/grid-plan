import { defineConfig } from "vite";
import { fileURLToPath } from "node:url";
import vue from "@vitejs/plugin-vue";

export default defineConfig({
  plugins: [vue()],
  build: {
    lib: {
      entry: {
        "grid-plan": fileURLToPath(new URL("./src/index.ts", import.meta.url)),
        "3d": fileURLToPath(new URL("./src/3d.ts", import.meta.url)),
      },
      formats: ["es"],
      fileName: (_format, entryName) => `${entryName}.js`,
    },
    rolldownOptions: {
      external: ["vue", /^three(\/.+)?$/],
      output: {
        minify: {
          compress: true,
          mangle: true,
          codegen: true,
        },
        comments: {
          annotation: true,
          legal: true,
        },
      },
    },
    emptyOutDir: true,
    minify: "oxc",
  },
});

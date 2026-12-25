import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import { readFileSync, rmSync } from "node:fs";
import path from "path";
import { precompress } from "./scripts/precompress";

const version = readFileSync(path.resolve(__dirname, "../../VERSION"), "utf8").trim();

function excludeBundledIcons() {
  return {
    name: "exclude-bundled-icons",
    apply: "build",
    closeBundle() {
      rmSync(path.resolve(__dirname, "dist/icons"), { recursive: true, force: true });
    },
  };
}

if (!version) {
  throw new Error("VERSION file is empty");
}

export default defineConfig({
  envPrefix: ["VITE_", "NEXT_PUBLIC_"],
  define: {
    "import.meta.env.NEXT_PUBLIC_VERSION": JSON.stringify(version),
  },
  plugins: [react(), precompress(), excludeBundledIcons()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
    dedupe: ["react", "react-dom", "scheduler"],
  },

  build: {
    sourcemap: false,
  },

  server: {
    host: true,
    allowedHosts: true,
    watch: {
      usePolling: process.env.CHOKIDAR_USEPOLLING === "true",
    },
    proxy: {
      "/api": {
        target: process.env.DASHWISE_API_TARGET || "http://localhost:3000",
        changeOrigin: false,
        ws: true,
      },
      "/icons": {
        target: process.env.DASHWISE_API_TARGET || "http://localhost:3000",
        changeOrigin: true,
      },
    },
  },
});

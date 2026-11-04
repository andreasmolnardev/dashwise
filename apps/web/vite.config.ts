import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import { readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import path from "path";
import { precompress } from "./scripts/precompress";

const version = readFileSync(path.resolve(__dirname, "../../VERSION"), "utf8").trim();

function excludeSelfHostedIcons() {
  return {
    name: "exclude-self-hosted-icons",
    apply: "build",
    closeBundle() {
      const publicIcons = path.resolve(__dirname, "public/icons");
      const distIcons = path.resolve(__dirname, "dist/icons");
      const catalog = JSON.parse(readFileSync(path.join(publicIcons, "index.json"), "utf8"));
      const categoriesFor = (icon: { Category?: string }) => (icon.Category ?? "").split(",").map((category: string) => category.trim());
      const selfHostedOnly = catalog.filter((icon: { Category?: string }) => {
        const categories = categoriesFor(icon);
        return categories.includes("Self-Hosted") && !categories.includes("Other");
      });
      for (const format of ["svg", "png", "webp"]) {
        const dir = path.join(distIcons, format);
        let files: string[] = [];
        try { files = readdirSync(dir); } catch { continue; }
        const fileNames = new Set(files);
        for (const icon of selfHostedOnly) {
          for (const variant of ["", "-light", "-dark"]) {
            const file = `${icon.Reference}${variant}.${format}`;
            if (fileNames.has(file)) rmSync(path.join(dir, file), { force: true });
          }
        }
      }
      const retainedCatalog = catalog.filter((icon: { Category?: string }) => {
        const categories = categoriesFor(icon);
        return !categories.includes("Self-Hosted") || categories.includes("Other");
      });
      writeFileSync(path.join(distIcons, "index.json"), JSON.stringify(retainedCatalog));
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
  plugins: [react(), precompress(), excludeSelfHostedIcons()],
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
    watch: {
      usePolling: process.env.CHOKIDAR_USEPOLLING === "true",
    },
    proxy: {
      "/api": {
        target: "http://localhost:3000",
        changeOrigin: true,
      },
      "/icons": {
        target: "http://localhost:3000",
        changeOrigin: true,
      },
    },
  },
});

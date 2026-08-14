import { defineConfig } from "vite";
import path from "path";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

const currentDirectory = path.dirname(fileURLToPath(import.meta.url));

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate", // keeps your service worker updated automatically
      devOptions: {
        enabled: true, // allows testing PWA in development
      },
      manifest: {
        name: "EduSphere Student Portal",
        short_name: "EduSphere",
        description:
          "Secure, school-issued student access with verified tenant context.",
        theme_color: "#2563eb",
        background_color: "#ffffff",
        display: "standalone",
        id: "/",
        start_url: "/dashboard/home",
        icons: [
          {
            src: "/edusphere-icon.svg",
            sizes: "any",
            type: "image/svg+xml",
            purpose: "any maskable",
          },
        ],
      },
    }),
  ],
  resolve: {
    alias: {
      "@": path.resolve(currentDirectory, "./src"),
      react: "react",
      "react-dom": "react-dom",
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: (id) => {
          if (!id.includes("node_modules")) return undefined;

          if (id.includes("lucide-react")) return "icons-vendor";
          if (
            id.includes("@reduxjs") ||
            id.includes("react-redux") ||
            id.includes("/redux/") ||
            id.includes("redux-thunk") ||
            id.includes("immer") ||
            id.includes("reselect")
          ) {
            return "state-vendor";
          }
          if (id.includes("@tanstack") || id.includes("axios")) {
            return "data-vendor";
          }
          if (
            id.includes("react-hook-form") ||
            id.includes("/zod/") ||
            id.includes("@hookform")
          ) {
            return "form-vendor";
          }
          if (id.includes("react-router")) return "router-vendor";
          if (
            id.includes("/node_modules/react/") ||
            id.includes("/node_modules/react-dom/") ||
            id.includes("/scheduler/")
          ) {
            return "react-vendor";
          }
          return undefined;
        },
      },
    },
    chunkSizeWarningLimit: 200,
  },
  server: {
    port: 5174,
  },
});

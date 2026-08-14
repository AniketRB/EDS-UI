import { defineConfig } from "vite";
import path from "path";
import { fileURLToPath } from "url";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      devOptions: {
        enabled: true,
        type: "module",
      },
      manifest: {
        name: "EduSphere",
        short_name: "EduSphere",
        description:
          "Tenant-aware EduSphere school provisioning and staff administration.",
        theme_color: "#1d4ed8",
        background_color: "#ffffff",
        display: "standalone",
        start_url: "/login",
        icons: [
          {
            src: "icons/edusphere-192.png",
            sizes: "192x192",
            type: "image/png",
          },
          {
            src: "icons/edusphere-512.png",
            sizes: "512x512",
            type: "image/png",
          },
          {
            src: "icons/edusphere-512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "any maskable",
          },
        ],
      },
    }),
  ],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
      react: "react",
      "react-dom": "react-dom",
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: (id) => {
          if (!id.includes("node_modules")) return undefined;
          if (
            id.includes("/node_modules/@radix-ui/") ||
            id.includes("/node_modules/@floating-ui/") ||
            id.includes("/node_modules/react-remove-scroll") ||
            id.includes("/node_modules/react-style-singleton") ||
            id.includes("/node_modules/use-sidecar") ||
            id.includes("/node_modules/use-callback-ref")
          ) {
            return "radix-vendor";
          }
          if (
            /\/node_modules\/(react|react-dom|react-router|react-router-dom|scheduler)\//.test(
              id
            )
          ) {
            return "react-vendor";
          }
          if (
            id.includes("/node_modules/@tanstack/") ||
            id.includes("/node_modules/@reduxjs/") ||
            id.includes("/node_modules/react-redux/") ||
            id.includes("/node_modules/redux/") ||
            id.includes("/node_modules/axios/")
          ) {
            return "data-vendor";
          }
          if (
            id.includes("/node_modules/react-hook-form/") ||
            id.includes("/node_modules/@hookform/") ||
            id.includes("/node_modules/zod/")
          ) {
            return "form-vendor";
          }
          return undefined;
        },
      },
    },
  },
});

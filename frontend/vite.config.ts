import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";
// Discover only this node's name; never trust the whole shared ts.net domain.
function tailscaleHosts(): string[] {
  try {
    const status = JSON.parse(
      execFileSync("tailscale", ["status", "--json"], {
        encoding: "utf8",
        timeout: 2000,
        stdio: ["ignore", "pipe", "ignore"],
      }),
    ) as { Self?: { DNSName?: string } };
    const name = status.Self?.DNSName?.replace(/\.$/, "");
    return name ? [name] : [];
  } catch {
    // Tailscale is optional, including in CI and on other developers' machines.
    return [];
  }
}

export default defineConfig(({ command }) => ({
  server: {
    fs: { allow: [fileURLToPath(new URL("..", import.meta.url))] },
    allowedHosts: command === "serve" ? tailscaleHosts() : [],
    // Mounted VM filesystems can miss native watch events, leaving modules stale.
    watch: { usePolling: true, interval: 300 },
  },

  plugins: [
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["icon.svg"],
      manifest: {
        name: "Word Cube",
        short_name: "Word Cube",
        description: "A new angle on words",
        theme_color: "#000000",
        background_color: "#000000",
        display: "standalone",
        icons: [
          {
            src: "/icon.svg",
            sizes: "any",
            type: "image/svg+xml",
            purpose: "any",
          },
        ],
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,svg,json}"],
        maximumFileSizeToCacheInBytes: 3000000,
        cleanupOutdatedCaches: true,
      },
    }),
  ],
}));

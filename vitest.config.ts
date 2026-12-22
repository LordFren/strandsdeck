import { defineConfig } from "vitest/config";
import { WxtVitest } from "wxt/testing/vitest-plugin";
import { svelte } from "@sveltejs/vite-plugin-svelte";

export default defineConfig({
  // svelte(): compiles runes in .svelte.ts modules (stores such as the news state), so they can be tested.
  plugins: [WxtVitest(), svelte()],
  test: {
    setupFiles: ["./src/test-setup.ts"],
  },
});

<script lang="ts" module>
  import { ICONS, type IconName } from "@/lib/icons.generated";

  export type { IconName };
  /** No icon is drawn smaller than this. */
  const MIN_ICON = 20;
</script>

<script lang="ts">
  // Phosphor icons (regular weight). Add one by listing it in scripts/gen-icons.mjs and running `pnpm icons`.
  let { name, size = MIN_ICON }: { name: IconName; size?: number } = $props();
  const px = $derived(Math.max(MIN_ICON, size));
</script>

<svg width={px} height={px} viewBox="0 0 256 256" fill="currentColor" aria-hidden="true">
  {@html ICONS[name]}
</svg>

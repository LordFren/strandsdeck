<script lang="ts">
  import { pageGlyph } from "@/lib/page-icons";
  import Icon from "./Icon.svelte";

  let { page, size = 20 }: { page: { name: string; icon?: string }; size?: number } = $props();
  const g = $derived(pageGlyph(page));
</script>

{#if "icon" in g}<Icon name={g.icon} {size} />{:else}<span class="initials">{g.text}</span>{/if}

<style>
  .initials {
    font-size: 15px;
    font-weight: 650;
    letter-spacing: 0.02em;
  }
</style>

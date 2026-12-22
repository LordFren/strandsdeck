<script lang="ts">
  import { UNSPLASH_URL, type Wallpaper } from "@/lib/wallpapers";
  import { t } from "@/lib/i18n.svelte";

  let { wallpaper, prefix = "" }: { wallpaper: Wallpaper; prefix?: string } = $props();
</script>

<span class="credit">
  {prefix}<a class="hf" href={wallpaper.photoUrl} target="_blank" rel="noreferrer">‘{wallpaper.title}’</a>
  {t("wallpaper.by")} <a class="hf" href={wallpaper.authorUrl} target="_blank" rel="noreferrer">{wallpaper.author}</a>
  {t("wallpaper.on")} <a class="hf" href={UNSPLASH_URL} target="_blank" rel="noreferrer">Unsplash</a>
</span>

<style>
  a {
    color: inherit;
    text-decoration: underline;
    text-decoration-color: color-mix(in srgb, currentColor 40%, transparent);
    text-underline-offset: 2px;
    /* Inline text: a tight, rounded hover frame. */
    --hf-offset: 2px;
    border-radius: 4px;
  }
  a:hover {
    text-decoration-color: currentColor;
  }
</style>

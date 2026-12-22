<script lang="ts">
  import { normalizeUrl } from "@/lib/util";
  import type { EmbedSettings } from "./index";
  import { t } from "@/lib/i18n.svelte";

  let { settings = $bindable() }: { settings: EmbedSettings } = $props();
</script>

<label class="field">
  <span>{t("embed.url")}</span>
  <input
    class="input"
    placeholder="http://nas.local:3000/d-solo/…"
    bind:value={settings.url}
    onblur={() => (settings.url = normalizeUrl(settings.url))}
  />
  <span class="hint">{t("embed.hint")}</span>
</label>
<div class="row">
  <label class="field grow">
    <span>{t("embed.refresh")}</span>
    <input class="input" type="number" min="0" bind:value={settings.refreshMinutes} />
  </label>
  <label class="field grow">
    <span>{t("embed.zoom", { percent: Math.round(settings.zoom * 100) })}</span>
    <input type="range" min="0.25" max="2" step="0.05" bind:value={settings.zoom} />
  </label>
</div>
<label class="check"><input type="checkbox" bind:checked={settings.cookies} /> {t("embed.cookies")}</label>
<p class="hint muted">{t(import.meta.env.FIREFOX ? "embed.cookiesHintFirefox" : "embed.cookiesHint")}</p>

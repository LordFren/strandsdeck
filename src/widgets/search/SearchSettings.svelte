<script lang="ts">
  import type { SearchSettings } from "./schema";
  import { t } from "@/lib/i18n.svelte";

  let { settings = $bindable() }: { settings: SearchSettings } = $props();
</script>

<p class="note">{@html t("search.settingsNote")}</p>

<label class="field">
  <span>{t("search.placeholderLabel")}</span>
  <input class="input" placeholder={t("search.placeholderExample")} bind:value={settings.placeholder} />
</label>
<label class="check"><input type="checkbox" bind:checked={settings.autofocus} /> {t("search.autofocus")}</label>
<p class="hint muted indent">{t("search.autofocusHint")}</p>
<label class="check"><input type="checkbox" bind:checked={settings.detectUrls} /> {@html t("search.detectUrls")}</label>
<label class="check"><input type="checkbox" bind:checked={settings.newTab} /> {t("search.newTab")}</label>

<style>
  .note {
    margin: 0 0 14px;
    padding: 10px 12px;
    border-radius: 8px;
    background: color-mix(in srgb, var(--hf-color) 12%, transparent);
    font-size: 15px;
  }
  .indent {
    margin: -6px 0 12px 26px;
    font-size: 15px;
  }
</style>

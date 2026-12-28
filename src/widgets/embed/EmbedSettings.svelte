<script lang="ts">
  import { normalizeUrl } from "@/lib/util";
  import type { EmbedSettings } from "./index";
  import { t } from "@/lib/i18n.svelte";
  import ColorPicker from "@/components/ColorPicker.svelte";
  import Select from "@/components/Select.svelte";

  let { settings = $bindable() }: { settings: EmbedSettings } = $props();

  const custom = $derived(settings.background.startsWith("#"));
  /** Kept while another choice is tried. */
  let colour = $state("#ffffff");
  $effect(() => {
    if (custom) colour = settings.background;
  });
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
<div class="field">
  <span>{t("embed.background")}</span>
  <div class="background">
    <Select
      value={custom ? "custom" : settings.background}
      label={t("embed.background")}
      options={[
        { value: "theme", label: t("embed.bg.theme") },
        { value: "transparent", label: t("embed.bg.transparent") },
        { value: "custom", label: t("appearance.customColour") },
      ]}
      onchange={(v) => (settings.background = v === "custom" ? colour : v)}
    />
    {#if custom}
      <ColorPicker value={settings.background} onchange={(c) => (settings.background = c)}>
        {#snippet trigger(toggle)}
          <button
            type="button"
            class="hf swatch"
            title={t("appearance.customColour")}
            aria-label={t("appearance.customColour")}
            style:background={settings.background}
            onclick={toggle}
          ></button>
        {/snippet}
      </ColorPicker>
    {/if}
  </div>
  <span class="hint">{t("embed.backgroundHint")}</span>
</div>
<label class="check"><input type="checkbox" bind:checked={settings.cookies} /> {t("embed.cookies")}</label>
<p class="hint muted">{t(import.meta.env.FIREFOX ? "embed.cookiesHintFirefox" : "embed.cookiesHint")}</p>

<style>
  .background {
    display: flex;
    align-items: center;
    gap: 12px;
  }
  .swatch {
    flex-shrink: 0;
    width: 30px;
    height: 30px;
    padding: 0;
    border: 0;
    border-radius: 50%;
    box-shadow: inset 0 0 0 1px var(--border);
    cursor: pointer;
  }
</style>

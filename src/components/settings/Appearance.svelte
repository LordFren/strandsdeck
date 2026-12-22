<script lang="ts">
  import type { Theme } from "@/lib/schema";
  import { store } from "@/lib/dashboard.svelte";
  import { DEFAULT_GRADIENT, GRADIENT_PRESETS } from "@/lib/theme";
  import { imageFileToDataUrl } from "@/lib/util";
  import { WALLPAPERS, wallpaperFor } from "@/lib/wallpapers";
  import ColorPicker from "../ColorPicker.svelte";
  import Icon from "../Icon.svelte";
  import WallpaperCredit from "../WallpaperCredit.svelte";
  import { t, tOr } from "@/lib/i18n.svelte";

  const theme = $derived(store.dashboard!.theme);
  const wallpaper = $derived(wallpaperFor(theme));
  let uploadError = $state("");

  const MODES = [
    { id: "auto", icon: "monitor" },
    { id: "light", icon: "sun" },
    { id: "dark", icon: "moon" },
  ] as const;
  const ACCENTS = ["#6366f1", "#3b82f6", "#06b6d4", "#10b981", "#f59e0b", "#f43f5e", "#a855f7", "#71717a"];

  function set(fn: (t: Theme) => void) {
    store.update((d) => fn(d.theme));
  }

  async function upload(e: Event & { currentTarget: HTMLInputElement }) {
    const file = e.currentTarget.files?.[0];
    if (!file) return;
    uploadError = "";
    try {
      const url = await imageFileToDataUrl(file);
      set((t) => Object.assign(t.background, { type: "image", value: url }));
    } catch (err) {
      uploadError = (err as Error).message;
    }
  }
</script>

<h3 class="section first">{t("appearance.interface")}</h3>
<div class="modes">
  {#each MODES as m (m.id)}
    <button
      class="hf mode"
      class:active={theme.mode === m.id}
      aria-pressed={theme.mode === m.id}
      onclick={() => set((t) => (t.mode = m.id))}
    >
      <span class="preview {m.id}" style:--a={theme.accent}>
        <span class="pv-side"></span>
        <span class="pv-main"><i></i><i></i><b></b></span>
      </span>
      <span class="mode-label"><Icon name={m.icon} /> {t(`appearance.mode.${m.id}`)}</span>
    </button>
  {/each}
</div>
<div class="group">
  <div class="setting">
    <div class="text">
      <strong>{t("appearance.accent")}</strong>
      <small>{t("appearance.accentHint")}</small>
    </div>
    <div class="control accents">
      {#each ACCENTS as c (c)}
        <button
          class="hf dot"
          class:active={theme.accent.toLowerCase() === c}
          style:background={c}
          aria-label={t("appearance.accentDot", { colour: c })}
          onclick={() => set((t) => (t.accent = c))}
        ></button>
      {/each}
      <ColorPicker value={theme.accent} onchange={(c) => set((t) => (t.accent = c))}>
        {#snippet trigger(toggle)}
          <button
            class="hf dot custom"
            title={t("appearance.customColour")}
            aria-label={t("appearance.customAccent")}
            class:active={!ACCENTS.includes(theme.accent.toLowerCase())}
            onclick={toggle}
          ></button>
        {/snippet}
      </ColorPicker>
      <span class="meta hex">{theme.accent}</span>
    </div>
  </div>
</div>

<h3 class="section">{t("appearance.background")}</h3>
<div class="segmented" role="tablist">
  {#each ["gradient", "color", "image"] as const as type (type)}
    <button
      class="hf-in"
      role="tab"
      aria-selected={theme.background.type === type}
      class:active={theme.background.type === type}
      onclick={() => set((t) => Object.assign(t.background, { type, value: type === "image" ? WALLPAPERS[0]!.file : "" }))}
    >
      {t(`appearance.bg.${type}`)}
    </button>
  {/each}
</div>

<div class="group bg-group">
  {#if theme.background.type === "gradient"}
    <div class="setting stack">
      <div class="swatches">
        {#each Object.entries(GRADIENT_PRESETS) as [name, css] (name)}
          <button
            class="hf swatch"
            class:active={(theme.background.value || DEFAULT_GRADIENT) === css}
            style:background={css}
            title={tOr(`gradient.${name}`, name)}
            onclick={() => set((t) => (t.background.value = css))}
          >
            <span class="meta">{tOr(`gradient.${name}`, name)}</span>
          </button>
        {/each}
      </div>
    </div>
    <div class="setting stack">
      <div class="text">
        <strong>{t("appearance.customCss")}</strong>
        <small>{t("appearance.customCssHint")}</small>
      </div>
      <input
        class="input mono"
        placeholder="linear-gradient(…)"
        value={theme.background.value}
        onchange={(e) => set((t) => (t.background.value = e.currentTarget.value))}
      />
    </div>
  {:else if theme.background.type === "color"}
    <div class="setting">
      <div class="text"><strong>{t("appearance.colour")}</strong></div>
      <div class="control">
        <span class="meta">{theme.background.value || "#111318"}</span>
        <ColorPicker value={theme.background.value || "#111318"} onchange={(c) => set((t) => (t.background.value = c))}>
          {#snippet trigger(toggle)}
            <button
              class="hf dot custom big"
              aria-label={t("appearance.backgroundColour")}
              style:background={theme.background.value || "#111318"}
              onclick={toggle}
            ></button>
          {/snippet}
        </ColorPicker>
      </div>
    </div>
  {:else}
    <div class="setting stack">
      <div class="wallpapers">
        {#each WALLPAPERS as w (w.id)}
          <button
            class="hf wallpaper"
            class:active={wallpaper?.id === w.id}
            title={t("appearance.photoBy", { title: w.title, author: w.author })}
            onclick={() => set((t) => Object.assign(t.background, { type: "image", value: w.file }))}
          >
            <img src={w.thumb} alt={w.title} loading="lazy" />
            {#if wallpaper?.id === w.id}<span class="tick"><Icon name="check" /></span>{/if}
          </button>
        {/each}
      </div>
      <span class="hint">
        {#if wallpaper}
          <WallpaperCredit {wallpaper} prefix={t("wallpaper.photoPrefix")} />
        {:else}
          {@const [before, after] = t("appearance.photosFrom").split("{unsplash}")}
          {before}<a href="https://unsplash.com/?utm_source=strandsdeck&utm_medium=referral" target="_blank" rel="noreferrer">
            Unsplash
          </a>{after}
        {/if}
      </span>
    </div>
    <div class="setting stack">
      <div class="text">
        <strong>{t("appearance.ownImage")}</strong>
        <small>{t("appearance.ownImageHint")}</small>
      </div>
      <input
        class="input"
        placeholder="https://…"
        value={wallpaper ? "" : theme.background.value.startsWith("data:") ? t("appearance.uploadedImage") : theme.background.value}
        onchange={(e) => set((t) => (t.background.value = e.currentTarget.value))}
      />
      <input type="file" accept="image/*" onchange={upload} />
      {#if uploadError}<span class="error">{uploadError}</span>{/if}
    </div>
  {/if}
</div>

<div class="group">
  <div class="setting">
    <div class="text"><strong>{t("appearance.blur")}</strong></div>
    <div class="control slider">
      <input
        type="range"
        min="0"
        max="40"
        value={theme.background.blur}
        oninput={(e) => set((t) => (t.background.blur = +e.currentTarget.value))}
      />
      <span class="meta val">{theme.background.blur}px</span>
    </div>
  </div>
  <div class="setting">
    <div class="text"><strong>{t("appearance.dim")}</strong></div>
    <div class="control slider">
      <input
        type="range"
        min="0"
        max="0.9"
        step="0.05"
        value={theme.background.dim}
        oninput={(e) => set((t) => (t.background.dim = +e.currentTarget.value))}
      />
      <span class="meta val">{Math.round(theme.background.dim * 100)}%</span>
    </div>
  </div>
</div>

<h3 class="section">{t("appearance.widgetsGrid")}</h3>
<div class="group">
  <div class="setting">
    <div class="text">
      <strong>{t("appearance.cardOpacity")}</strong>
      <small>{t("appearance.cardOpacityHint")}</small>
    </div>
    <div class="control slider">
      <input
        type="range"
        min="0.2"
        max="1"
        step="0.05"
        value={theme.widgetOpacity}
        oninput={(e) => set((t) => (t.widgetOpacity = +e.currentTarget.value))}
      />
      <span class="meta val">{Math.round(theme.widgetOpacity * 100)}%</span>
    </div>
  </div>
  <div class="setting">
    <div class="text"><strong>{t("appearance.cornerRadius")}</strong></div>
    <div class="control slider">
      <input type="range" min="0" max="32" value={theme.radius} oninput={(e) => set((t) => (t.radius = +e.currentTarget.value))} />
      <span class="meta val">{theme.radius}px</span>
    </div>
  </div>
  <div class="setting">
    <div class="text">
      <strong>{t("appearance.gridColumns")}</strong>
      <small>{t("appearance.gridColumnsHint")}</small>
    </div>
    <div class="control">
      <input
        class="input num"
        type="number"
        min="4"
        max="48"
        value={theme.columns}
        onchange={(e) => set((t) => (t.columns = Math.min(48, Math.max(4, Math.round(+e.currentTarget.value)))))}
      />
    </div>
  </div>
  <div class="setting">
    <div class="text">
      <strong>{t("appearance.rowHeight")}</strong>
      <small>{t("appearance.rowHeightHint")}</small>
    </div>
    <div class="control">
      <input
        class="input num"
        type="number"
        min="16"
        max="200"
        value={theme.rowHeight}
        onchange={(e) => set((t) => (t.rowHeight = Math.min(200, Math.max(16, Math.round(+e.currentTarget.value)))))}
      />
    </div>
  </div>
</div>

<style>
  /* Theme picture cards */
  .modes {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 10px;
    margin-bottom: 10px;
  }
  .mode {
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 6px 6px 10px;
    border: 1px solid var(--border);
    border-radius: 16px;
    background: rgb(var(--card-rgb));
    cursor: pointer;
    /* Its own fades; the hover frame's line and glow come from .hf (styles.css). */
    --t-own: border-color 0.15s var(--ease-out), box-shadow 0.15s var(--ease-out);
  }
  .mode:hover {
    border-color: color-mix(in srgb, var(--fg) 20%, transparent);
  }
  .mode.active {
    border-color: var(--ink);
    box-shadow: 0 0 0 1px var(--ink);
  }
  .mode-label {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    font-size: 15px;
    font-weight: 500;
  }
  .preview {
    --pv-bg: #f4f4f5;
    --pv-card: #fff;
    --pv-line: #e4e4e7;
    display: flex;
    gap: 5px;
    height: 64px;
    padding: 5px;
    /* 16px card − 7px gap. */
    border-radius: 9px;
    background: var(--pv-bg);
    overflow: hidden;
  }
  .preview.dark {
    --pv-bg: #18181b;
    --pv-card: #27272a;
    --pv-line: #3f3f46;
  }
  .preview.auto {
    background: linear-gradient(110deg, #f4f4f5 50%, #18181b 50%);
  }
  .pv-side {
    width: 14px;
    border-radius: 4px;
    background: var(--pv-card);
  }
  .pv-main {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 5px;
    padding: 7px;
    border-radius: 4px;
    background: var(--pv-card);
  }
  .preview.auto .pv-side,
  .preview.auto .pv-main {
    background: rgb(127 127 127 / 0.35);
  }
  .pv-main i {
    height: 5px;
    width: 80%;
    border-radius: 3px;
    background: var(--pv-line);
  }
  .pv-main i + i {
    width: 55%;
  }
  .pv-main b {
    margin-top: auto;
    height: 9px;
    width: 34px;
    border-radius: 999px;
    background: var(--a);
  }

  /* Accent dots */
  .accents {
    flex-wrap: wrap;
    gap: var(--hf-gap);
  }
  .dot {
    position: relative;
    width: 22px;
    height: 22px;
    padding: 0;
    border: 0;
    border-radius: 50%;
    cursor: pointer;
    box-shadow: inset 0 0 0 1px rgb(0 0 0 / 0.1);
  }
  .dot.active {
    box-shadow:
      0 0 0 2px rgb(var(--card-rgb)),
      0 0 0 4px var(--ink);
  }
  .dot.custom {
    display: block;
    overflow: hidden;
    background: conic-gradient(#f43f5e, #f59e0b, #10b981, #06b6d4, #6366f1, #a855f7, #f43f5e);
  }
  .dot.big {
    width: 30px;
    height: 30px;
  }
  .hex {
    margin-left: 4px;
    min-width: 62px;
  }

  /* Segmented control */
  .segmented {
    display: flex;
    gap: 2px;
    padding: 3px;
    margin-bottom: 10px;
    border-radius: 12px;
    background: var(--input-bg);
  }
  .segmented button {
    flex: 1;
    height: 30px;
    border: 0;
    border-radius: 9px;
    background: none;
    color: var(--muted);
    font-size: 15px;
    font-weight: 500;
    cursor: pointer;
    /* Its own fades; the hover frame's line and glow come from .hf (styles.css). */
    --t-own: background-color 0.15s var(--ease-out), color 0.15s var(--ease-out);
  }
  .segmented button:hover {
    color: var(--fg);
  }
  .segmented button.active {
    background: rgb(var(--card-rgb));
    color: var(--fg);
    box-shadow:
      0 1px 2px rgb(0 0 0 / 0.08),
      0 0 0 1px var(--border);
  }

  /* Background pickers */
  .swatches {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(92px, 1fr));
    gap: var(--hf-gap);
  }
  .swatch {
    display: flex;
    align-items: flex-end;
    height: 58px;
    padding: 6px 8px;
    /* Frame (3px out, 2px wide) at 16px: no rounder than the group around it. */
    border-radius: 11px;
    border: 0;
    box-shadow: inset 0 0 0 1px rgb(0 0 0 / 0.08);
    cursor: pointer;
  }
  .swatch .meta {
    font-size: 15px;
    color: rgb(255 255 255 / 0.85);
    mix-blend-mode: difference;
  }
  .swatch.active,
  .wallpaper.active {
    box-shadow:
      0 0 0 2px rgb(var(--card-rgb)),
      0 0 0 4px var(--ink);
  }
  .wallpapers {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(104px, 1fr));
    gap: var(--hf-gap);
  }
  .wallpaper {
    position: relative;
    padding: 0;
    aspect-ratio: 16 / 10;
    border-radius: 12px;
    border: 0;
    cursor: pointer;
    background: #000;
  }
  .wallpaper img {
    border-radius: inherit;
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }
  .tick {
    position: absolute;
    top: 6px;
    right: 6px;
    display: grid;
    place-items: center;
    width: 20px;
    height: 20px;
    border-radius: 50%;
    background: var(--ink);
    color: var(--ink-fg);
  }
  .hint {
    font-size: 15px;
    color: var(--muted);
  }
  .hint a {
    color: inherit;
  }
  .bg-group:has(.setting:only-child) {
    padding-top: 2px;
  }

  /* Bar position picker */
  .slider {
    width: 220px;
    max-width: 50%;
  }
  .val {
    min-width: 40px;
    text-align: right;
    color: var(--fg);
  }
  .num {
    width: 84px;
    text-align: right;
  }
</style>

<script lang="ts">
  import Icon from "@/components/Icon.svelte";
  import ColorPicker from "@/components/ColorPicker.svelte";
  import AddSourceDialog from "./AddSourceDialog.svelte";
  import { categoriesOf } from "./items";
  import { MAX_ITEMS } from "./parse";
  import type { NewsSettings } from "./schema";
  import { news } from "./state.svelte";
  import { moveItem } from "@/lib/util";
  import { t } from "@/lib/i18n.svelte";
  import Select from "@/components/Select.svelte";

  let { settings = $bindable() }: { settings: NewsSettings } = $props();

  let adding = $state(false);
  let mutedText = $state(settings.muted.join(", "));

  void news.load();

  function toggleCategory(i: number, cat: string) {
    const src = settings.sources[i]!;
    src.categories = src.categories.includes(cat) ? src.categories.filter((c) => c !== cat) : [...src.categories, cat];
  }

  const AGES = [
    { h: 0, label: "news.age.any" },
    { h: 24, label: "news.age.day" },
    { h: 72, label: "news.age.3days" },
    { h: 168, label: "news.age.week" },
  ] as const;
</script>

<h3 class="section first">{t("news.sources", { n: settings.sources.length })}</h3>
{#each settings.sources as src, i (src.id)}
  {@const cats = categoriesOf(news.cache[src.url]?.items ?? [])}
  <div class="source" class:off={!src.enabled}>
    <div class="row">
      <input type="checkbox" title={t("news.showSource")} bind:checked={src.enabled} />
      <ColorPicker value={src.color} onchange={(c) => (src.color = c)}>
        {#snippet trigger(toggle)}
          <button
            class="swatch"
            title={t("appearance.colour")}
            aria-label={t("news.sourceColour")}
            style:background={src.color}
            onclick={toggle}
          ></button>
        {/snippet}
      </ColorPicker>
      <input class="input grow" placeholder={t("common.name")} bind:value={src.title} />
      <button class="btn icon" title={t("common.moveUp")} disabled={i === 0} onclick={() => moveItem(settings.sources, i, -1)}>
        <Icon name="arrow-up" />
      </button>
      <button
        class="btn icon"
        title={t("common.moveDown")}
        disabled={i === settings.sources.length - 1}
        onclick={() => moveItem(settings.sources, i, 1)}
      >
        <Icon name="arrow-down" />
      </button>
      <button class="btn icon danger" title={t("common.remove")} onclick={() => settings.sources.splice(i, 1)}>
        <Icon name="close" />
      </button>
    </div>
    <div class="url muted">{src.url}</div>
    {#if cats.length}
      <div class="cats">
        <span class="muted small">{src.categories.length ? t("news.only") : t("news.categoriesAll")}</span>
        {#each cats.slice(0, 24) as c (c)}
          <button class="cat" class:on={src.categories.includes(c)} onclick={() => toggleCategory(i, c)}>{c}</button>
        {/each}
        {#if src.categories.length}<button class="cat clear" onclick={() => (src.categories = [])}>{t("news.showAll")}</button>{/if}
      </div>
    {/if}
  </div>
{:else}
  <p class="muted">{t("news.noSources")}</p>
{/each}
<button class="btn" onclick={() => (adding = true)}>{t("news.addSourceBtn")}</button>

<h3 class="section">{t("news.display")}</h3>
<div class="row">
  <label class="field grow">
    <span>{t("links.layout")}</span>
    <Select
      bind:value={settings.layout}
      label={t("links.layout")}
      options={(["list", "cards", "compact"] as const).map((v) => ({ value: v, label: t(`news.layout.${v}`) }))}
    />
  </label>
  <label class="field grow">
    <span>{t("news.showFrom")}</span>
    <Select
      bind:value={settings.maxAgeHours}
      label={t("news.showFrom")}
      options={AGES.map((a) => ({ value: a.h as number, label: t(a.label) }))}
    />
  </label>
</div>
<div class="row">
  <label class="field grow">
    <span>{t("news.perSource", { n: settings.perSource })}</span>
    <input type="range" min="5" max={MAX_ITEMS} step="5" bind:value={settings.perSource} />
  </label>
  <label class="field grow">
    <span>{t("news.itemsShown", { n: settings.limit })}</span>
    <input type="range" min="5" max="100" step="5" bind:value={settings.limit} />
  </label>
</div>
<div class="row">
  <label class="field grow">
    <span>{t("news.refreshEvery")}</span>
    <input class="input" type="number" min="5" bind:value={settings.refreshMinutes} />
  </label>
</div>
<label class="check"><input type="checkbox" bind:checked={settings.showImages} /> {t("news.showImages")}</label>
<label class="check"><input type="checkbox" bind:checked={settings.showSummary} /> {t("news.showSummaries")}</label>
<label class="check"><input type="checkbox" bind:checked={settings.groupBySource} /> {t("news.tabPerSource")}</label>
<label class="check"><input type="checkbox" bind:checked={settings.newTab} /> {t("news.newTab")}</label>
<label class="field">
  <span>{t("news.mutedWords")}</span>
  <input
    class="input"
    placeholder={t("news.mutedPlaceholder")}
    bind:value={mutedText}
    oninput={() =>
      (settings.muted = mutedText
        .split(",")
        .map((w) => w.trim())
        .filter(Boolean))}
  />
  <span class="hint muted">{t("news.mutedHint")}</span>
</label>

{#if adding}
  <AddSourceDialog existing={settings.sources} onadd={(s) => settings.sources.push(...s)} onclose={() => (adding = false)} />
{/if}

<style>
  .source {
    padding: 10px;
    border: 1px solid var(--border);
    border-radius: 10px;
    margin-bottom: 8px;
  }
  .source.off {
    opacity: 0.6;
  }
  .swatch {
    width: 26px;
    height: 26px;
    padding: 0;
    border: 0;
    border-radius: 50%;
    box-shadow: inset 0 0 0 1px rgb(0 0 0 / 0.12);
    flex-shrink: 0;
    cursor: pointer;
  }
  .url {
    font-size: 15px;
    margin: 4px 0 0 26px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .cats {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px;
    margin: 8px 0 0 26px;
  }
  .small {
    font-size: 15px;
  }
  .cat {
    padding: 2px 9px;
    border: 1px solid var(--border);
    border-radius: 999px;
    background: none;
    font-size: 15px;
    cursor: pointer;
  }
  .cat.on {
    background: var(--accent-fill);
    border-color: var(--accent-fill);
    color: var(--on-accent);
  }
  .cat.clear {
    border-style: dashed;
  }
  .hint {
    font-size: 15px;
  }
</style>

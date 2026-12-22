<script lang="ts">
  import { store } from "@/lib/dashboard.svelte";
  import { duplicatePage, movePage, removePage, setStartPage, updatePage } from "@/lib/pages";
  import PageGlyph from "../PageGlyph.svelte";
  import { ui } from "@/lib/ui.svelte";
  import Icon from "../Icon.svelte";
  import { t } from "@/lib/i18n.svelte";

  const d = $derived(store.dashboard!);
  const pages = $derived(d.pages);
</script>

<h3 class="section first">{t("pages.yours")}</h3>
<div class="group">
  {#each pages as p, i (p.id)}
    <div class="setting page">
      <span class="glyph"><PageGlyph page={p} /></span>
      <input
        class="input name grow"
        value={p.name}
        aria-label={t("page.placeholderName")}
        onchange={(e) => updatePage(p.id, { name: e.currentTarget.value })}
      />
      <button
        class="btn icon sm star"
        class:on={d.startPage === p.id}
        title={d.startPage === p.id ? t("pages.startOn") : t("page.startTitle")}
        aria-pressed={d.startPage === p.id}
        onclick={() => setStartPage(d.startPage === p.id ? "" : p.id)}
      >
        <Icon name="star" />
      </button>
      <span class="meta count">{t("pages.widgetCount", { n: p.widgets.length })}</span>
      <div class="control tools">
        <button class="btn icon sm" title={t("pages.editNameIcon")} onclick={() => (ui.pageEditor = { mode: "edit", id: p.id })}>
          <Icon name="edit" />
        </button>
        <button class="btn icon sm" title={t("common.moveUp")} disabled={i === 0} onclick={() => movePage(i, -1)}>
          <Icon name="arrow-up" />
        </button>
        <button class="btn icon sm" title={t("common.moveDown")} disabled={i === pages.length - 1} onclick={() => movePage(i, 1)}>
          <Icon name="arrow-down" />
        </button>
        <button class="btn icon sm" title={t("common.duplicate")} onclick={() => duplicatePage(p.id)}><Icon name="copy" /></button>
        <button class="btn icon sm danger" title={t("common.delete")} disabled={pages.length === 1} onclick={() => removePage(p.id)}>
          <Icon name="trash" />
        </button>
      </div>
    </div>
  {/each}
</div>
<div class="row foot">
  <button class="btn primary" onclick={() => (ui.pageEditor = { mode: "new" })}><Icon name="plus" /> {t("page.newTitle")}</button>
  <span class="muted hint">{@html t(d.theme.pageNav === "off" ? "pages.switchHintOff" : "pages.switchHint")}</span>
</div>

<style>
  .page {
    gap: 10px;
    min-height: 58px;
  }
  .glyph {
    display: grid;
    place-items: center;
    flex-shrink: 0;
    width: 32px;
    height: 32px;
    border-radius: 10px;
    background: var(--input-bg);
    font-size: 15px;
    font-weight: 600;
  }
  .name {
    flex: 1 1 140px;
    min-width: 0;
    min-height: 34px;
    padding: 6px 10px;
    background: none;
    font-weight: 500;
  }
  .name:hover {
    background: var(--input-bg);
  }
  .count {
    min-width: 70px;
    text-align: right;
  }
  .tools {
    gap: var(--hf-gap);
    /* When the row wraps, the buttons keep to the right. */
    margin-left: auto;
  }
  .tools .btn,
  .star {
    background: none;
  }
  .tools .btn:hover:not(:disabled),
  .star:hover {
    background: var(--hover);
  }
  .star {
    color: var(--faint);
  }
  .star.on {
    color: var(--accent-text);
  }
  .star.on :global(svg) {
    fill: currentColor;
  }
  .foot {
    margin-top: 14px;
    gap: 14px;
  }
  .hint {
    font-size: 15px;
  }
  .hint :global(kbd) {
    font-family: var(--mono);
    font-size: 15px;
    padding: 1px 6px;
    border-radius: 5px;
    background: var(--input-bg);
    box-shadow: inset 0 -1px 0 var(--border);
  }
</style>

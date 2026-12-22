<script lang="ts">
  import type { Dashboard, Page } from "@/lib/schema";
  import { slidingIndicator } from "@/lib/indicator";
  import { ui } from "@/lib/ui.svelte";
  import { t } from "@/lib/i18n.svelte";
  import Icon from "./Icon.svelte";
  import PageGlyph from "./PageGlyph.svelte";
  import type { BarPosition } from "./Rail.svelte";
  import Select from "./Select.svelte";

  let {
    d,
    page,
    barPos,
    innerWidth,
    railWidth,
  }: { d: Dashboard; page: Page; barPos: BarPosition; /** The window's width. */ innerWidth: number; railWidth: number } = $props();

  let tabsNatural = $state(0);
  /** Width the centred tab strip may take: clear of a side bar on both sides (its 16px inset, its width and
   *  the same 14px breathing room main keeps), otherwise the window less 16px margins. */
  const tabsRoom = $derived(innerWidth - 2 * (barPos === "top" || barPos === "bottom" ? 16 : 16 + railWidth + 14));
  /** Tabs that don't fit on one row collapse into a dropdown of pages. */
  const tabsCompact = $derived(tabsNatural > tabsRoom);
</script>

<!-- The tabs at their natural width, never shown: when they don't fit on one row, the strip turns into a dropdown. -->
<div class="page-tabs measure" aria-hidden="true" inert bind:offsetWidth={tabsNatural}>
  {#each d.pages as p (p.id)}
    <span class="ptab" class:iconed={!!p.icon}>
      {#if p.icon}<PageGlyph page={p} />{/if}<span class="pname">{p.name}</span>
    </span>
  {/each}
  <span class="ptab add"><Icon name="plus" /></span>
</div>
<div
  class="page-tabs glass"
  class:below-bar={barPos === "top"}
  class:compact={tabsCompact}
  style:max-width="{tabsRoom}px"
  use:slidingIndicator={{ active: "button.ptab.on" }}
  role={tabsCompact ? "group" : "tablist"}
  aria-label={t("rail.pageTabs")}
>
  {#if tabsCompact}
    <Select
      variant="pill"
      value={page.id}
      label={t("rail.pageTabs")}
      options={d.pages.map((p) => ({ value: p.id, label: p.name }))}
      onchange={(id) => ui.selectPage(id)}
    />
  {:else}
    {#each d.pages as p (p.id)}
      <button
        class="hf ptab"
        class:iconed={!!p.icon}
        class:on={p.id === page.id}
        role="tab"
        aria-selected={p.id === page.id}
        data-rail-page={p.id}
        onclick={() => ui.selectPage(p.id)}
        ondblclick={() => (ui.pageEditor = { mode: "edit", id: p.id })}
      >
        {#if p.icon}<PageGlyph page={p} />{/if}
        <span class="pname">{p.name}</span>
        {#if d.startPage === p.id}<span class="pin" aria-hidden="true" title={t("rail.startPage")}></span>{/if}
      </button>
    {/each}
  {/if}
  <button class="hf ptab add" aria-label={t("rail.newPage")} title={t("rail.newPage")} onclick={() => (ui.pageEditor = { mode: "new" })}>
    <Icon name="plus" />
  </button>
</div>

<style>
  /* Page tabs (theme.pageNav = "tabs") */
  .page-tabs {
    --hf-offset: 2px;
    position: fixed;
    top: 16px;
    left: 50%;
    translate: -50% 0;
    z-index: 5;
    display: flex;
    justify-content: center;
    gap: calc(2 * var(--hf-offset) + var(--hf-width));
    /* max-width comes from tabsRoom; tabs never wrap or scroll (both would clip or stack): they collapse. */
    padding: 5px;
    /* 38px tabs + 5px padding + 1px border: a 50px pill, concentric with the tabs. */
    border-radius: 999px;
    white-space: nowrap;
    animation: fade-in 0.2s;
  }
  .page-tabs.measure {
    position: fixed;
    top: 0;
    left: 0;
    translate: none;
    width: max-content;
    border: 1px solid transparent;
    visibility: hidden;
    pointer-events: none;
    animation: none;
  }
  .page-tabs.compact :global(.select) {
    min-width: 0;
  }
  .page-tabs.below-bar {
    top: 84px;
  }
  .ptab {
    position: relative;
    display: flex;
    align-items: center;
    gap: 8px;
    flex-shrink: 0;
    height: 38px;
    padding: 0 18px;
    border: 0;
    border-radius: 999px;
    background: none;
    color: var(--fg);
    font: inherit;
    cursor: pointer;
    /* Its own fades; the hover frame's line and glow come from .hf (styles.css). */
    --t-own: background-color 0.15s var(--ease-out), color 0.15s var(--ease-out);
  }
  .ptab.iconed {
    padding-left: 12px;
  }
  .ptab:hover {
    background: var(--hover);
  }
  /* The current page's pill slides from tab to tab (lib/indicator.ts). */
  .ptab.on,
  .ptab.on:hover {
    background: transparent;
    color: var(--ink-fg);
  }
  .page-tabs :global(.slide-ind) {
    border-radius: 999px;
    background: var(--ink);
  }
  .ptab.add {
    width: 38px;
    padding: 0;
    justify-content: center;
    color: var(--muted);
  }
  .ptab.add:hover {
    color: var(--fg);
  }
  .pname {
    font-size: 15px;
    font-weight: 500;
    white-space: nowrap;
    max-width: 160px;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  /* Marks the page new tabs open on. */
  .pin {
    position: absolute;
    top: 5px;
    right: 5px;
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--accent);
    box-shadow: 0 0 0 2px rgb(var(--card-rgb));
  }
</style>

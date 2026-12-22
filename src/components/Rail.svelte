<script lang="ts" module>
  export type BarPosition = "left" | "right" | "top" | "bottom";
</script>

<script lang="ts">
  import type { Dashboard, Page } from "@/lib/schema";
  import { ui } from "@/lib/ui.svelte";
  import { t } from "@/lib/i18n.svelte";
  import Icon from "./Icon.svelte";
  import PageGlyph from "./PageGlyph.svelte";
  import RailTooltip from "./RailTooltip.svelte";
  import Select from "./Select.svelte";

  /** The action bar: the pages (unless they are tabs or turned off) and the tools. */
  let {
    d,
    page,
    barPos,
    pages,
    innerWidth,
    width = $bindable(),
  }: {
    d: Dashboard;
    page: Page;
    barPos: BarPosition;
    /** Whether the pages are in the bar: they can also be a row of tabs (PageTabs.svelte), or turned off. */
    pages: boolean;
    innerWidth: number;
    /** The bar's own width, measured, so the tabs can keep clear of it. */
    width: number;
  } = $props();

  let railEl = $state<HTMLElement>();
  let railH = $state(0);
  const horizontal = $derived(barPos === "top" || barPos === "bottom");
  /** Narrow windows: the bottom bar's page buttons drop their names (initials or icons, with tooltips). */
  const narrow = $derived(innerWidth < 640);
  // The bar's page buttons at their natural size (a hidden copy) and as shown now; the rest of the bar is the difference.
  let pagesNatW = $state(0);
  let pagesNatH = $state(0);
  let pagesW = $state(0);
  let pagesH = $state(0);
  /** Pages that don't fit along the bar (window less 16px at each end) collapse into one page button with a list. */
  const railCompact = $derived.by(() => {
    const along = horizontal ? width - pagesW + pagesNatW : railH - pagesH + pagesNatH;
    return along > (horizontal ? innerWidth : innerHeight) - 32;
  });
</script>

<aside
  class="rail glass pos-{barPos}"
  class:horizontal
  aria-label={t("rail.label")}
  bind:this={railEl}
  bind:offsetWidth={width}
  bind:offsetHeight={railH}
>
  {#if pages}
    <!-- The page buttons at their natural size, never shown: they decide whether the bar collapses. -->
    <div class="rail-group measure" aria-hidden="true" inert bind:offsetWidth={pagesNatW} bind:offsetHeight={pagesNatH}>
      {#each d.pages as p (p.id)}
        <span class="rail-btn page">
          {#if !horizontal || p.icon || narrow}<span class="glyph"><PageGlyph page={p} /></span>{/if}{#if horizontal}<span class="pname">
              {p.name}
            </span>{/if}
        </span>
      {/each}
      <span class="rail-btn add-page"></span>
    </div>
    <div
      class="rail-group"
      role={railCompact ? "group" : "tablist"}
      aria-label={t("rail.pages")}
      bind:offsetWidth={pagesW}
      bind:offsetHeight={pagesH}
    >
      {#if railCompact}
        <Select
          class="rail-btn page on deck"
          value={page.id}
          label={t("rail.pages")}
          tip="{t('rail.pages')}  ·  {page.name}"
          side={barPos === "left" ? "right" : barPos === "right" ? "left" : "below"}
          options={d.pages.map((p) => ({ value: p.id, label: p.name }))}
          onchange={(id) => ui.selectPage(id)}
        >
          <span class="glyph"><PageGlyph {page} /></span>
        </Select>
      {:else}
        {#each d.pages as p, i (p.id)}
          <button
            class="hf rail-btn page"
            class:on={p.id === page.id}
            role="tab"
            aria-selected={p.id === page.id}
            aria-label={p.name}
            data-rail-page={p.id}
            data-tip="{p.name}{i < 9 ? `  ·  Alt+${i + 1}` : ''}{d.startPage === p.id ? `  ·  ${t('rail.startPage')}` : ''}"
            onclick={() => ui.selectPage(p.id)}
            ondblclick={() => (ui.pageEditor = { mode: "edit", id: p.id })}
          >
            {#if !horizontal || p.icon || narrow}<span class="glyph"><PageGlyph page={p} /></span>{/if}
            {#if horizontal}<span class="pname">{p.name}</span>{/if}
            {#if d.startPage === p.id}<span class="pin" aria-hidden="true"></span>{/if}
          </button>
        {/each}
      {/if}
      <button
        class="hf rail-btn add-page"
        data-tip={t("rail.newPage")}
        aria-label={t("rail.newPage")}
        onclick={() => (ui.pageEditor = { mode: "new" })}
      >
        <Icon name="plus" />
      </button>
    </div>
    <span class="rail-sep"></span>
  {/if}
  <button
    class="hf rail-btn"
    data-tip={t("action.addWidget")}
    aria-label={t("action.addWidget")}
    onclick={() => ((ui.editing = true), (ui.addWidgetOpen = true))}
  >
    <Icon name="widget" />
  </button>
  <button
    class="hf rail-btn"
    class:on={ui.editing}
    data-tip={ui.editing ? t("action.doneEditing") : t("action.editLayout")}
    aria-label={ui.editing ? t("action.doneEditing") : t("action.editLayout")}
    aria-pressed={ui.editing}
    onclick={() => (ui.editing = !ui.editing)}
  >
    <Icon name={ui.editing ? "check" : "layout"} />
  </button>
  <button class="hf rail-btn" data-tip={t("action.settings")} aria-label={t("action.settings")} onclick={() => ui.openSettings()}>
    <Icon name="settings" />
  </button>
</aside>
{#if railEl}<RailTooltip container={railEl} placement={barPos} />{/if}

<style>
  /* Action bar (pages + tools), placed by theme.barPosition */
  .rail {
    position: fixed;
    z-index: 5;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
    padding: 8px;
    border-radius: 28px;
  }
  .rail.pos-left {
    top: 16px;
    left: 16px;
  }
  .rail.pos-right {
    top: 16px;
    right: 16px;
  }
  .rail.horizontal {
    flex-direction: row;
    /* Centred without a transform: the tooltip's anchors go by the untransformed place. */
    inset-inline: 0;
    width: fit-content;
    margin-inline: auto;
  }
  .rail.pos-top {
    top: 16px;
  }
  .rail.pos-bottom {
    bottom: 16px;
  }
  .rail-group {
    display: flex;
    flex-direction: inherit;
    align-items: center;
    gap: 8px;
  }
  .rail-btn {
    position: relative;
    display: grid;
    place-items: center;
    flex-shrink: 0;
    width: 40px;
    height: 40px;
    border: 0;
    border-radius: 50%;
    background: rgb(var(--card-rgb) / 0.85);
    color: var(--fg);
    box-shadow:
      inset 0 0 0 1px var(--border),
      0 1px 2px rgb(0 0 0 / 0.08);
    cursor: pointer;
    /* Its own fades; the hover frame's line and glow come from .hf (styles.css). */
    --t-own: background-color 0.15s var(--ease-out);
  }
  .rail-btn:hover {
    background: rgb(var(--card-rgb));
  }
  .rail-btn.on {
    background: var(--ink);
    color: var(--ink-fg);
  }
  .rail-group.measure {
    position: absolute;
    top: 0;
    left: 0;
    visibility: hidden;
    pointer-events: none;
  }
  /* All pages behind one button. The shadows make it look like a stack. */
  .rail-group :global(.select.rail-btn) {
    width: 40px;
    height: 40px;
    flex-shrink: 0;
    border: 0;
    border-radius: 50%;
    background: var(--ink);
    color: var(--ink-fg);
    cursor: pointer;
  }
  .rail-group :global(.rail-btn.deck) {
    box-shadow:
      inset 0 0 0 1px var(--border),
      0 3px 0 -1px rgb(var(--card-rgb) / 0.7),
      0 6px 0 -2px rgb(var(--card-rgb) / 0.4);
  }
  .rail-btn.add-page {
    background: none;
    color: var(--on-bg);
    box-shadow: inset 0 0 0 1.5px color-mix(in srgb, var(--on-bg) 35%, transparent);
    opacity: 0.75;
  }
  .rail-btn.add-page:hover {
    opacity: 1;
    box-shadow: inset 0 0 0 1.5px color-mix(in srgb, var(--on-bg) 70%, transparent);
  }

  /* Page buttons: icon or initials; with names when the bar is horizontal. */
  .glyph {
    font-size: 15px;
    font-weight: 600;
    letter-spacing: 0.02em;
    line-height: 1;
  }
  .horizontal .page {
    display: flex;
    gap: 8px;
    width: auto;
    padding: 0 16px 0 12px;
    border-radius: 999px;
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
    top: 1px;
    right: 1px;
    width: 10px;
    height: 10px;
    border-radius: 50%;
    background: var(--accent);
    box-shadow: 0 0 0 2px rgb(var(--card-rgb));
  }

  .rail-sep {
    flex-shrink: 0;
    width: 20px;
    height: 1px;
    margin: 2px 0;
    background: var(--glass-border);
  }
  .horizontal .rail-sep {
    width: 1px;
    height: 20px;
    margin: 0 2px;
  }

  @media (max-width: 640px) {
    /* Page names on the narrow bottom bar give way to icons (each has a tooltip); page tabs keep theirs. */
    .rail .pname {
      display: none;
    }
    .horizontal .page {
      width: 40px;
      padding: 0;
    }
  }
</style>

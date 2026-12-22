<script lang="ts">
  import { findPage, findWidget, type WidgetInstance } from "@/lib/schema";
  import { store } from "@/lib/dashboard.svelte";
  import { readsOnBackdrop } from "@/lib/backdrop";
  import { pruneLayout } from "@/lib/layouts";
  import { getWidget, parseSettings, widgetName } from "@/widgets/registry";
  import Icon from "./Icon.svelte";
  import { t } from "@/lib/i18n.svelte";

  let {
    instance,
    pageId,
    editing,
    onconfigure,
    onmove,
  }: {
    instance: WidgetInstance;
    pageId: string;
    editing: boolean;
    onconfigure: () => void;
    /** Arrow keys on the edit card (Grid moves or resizes the widget). */
    onmove?: (e: KeyboardEvent) => void;
  } = $props();

  const def = $derived(getWidget(instance.type));
  const settings = $derived(def ? parseSettings(def, instance.settings) : {});

  function update(next: unknown) {
    store.update((d) => {
      const w = findWidget(d, pageId, instance.id);
      if (w) w.settings = next as Record<string, unknown>;
    });
  }

  // Edit card layout: measured, so it fits whatever the language's labels need.
  let boxW = $state(0);
  let boxH = $state(0);
  let rowW = $state(0);
  let toolsW = $state(0);
  let setW = $state(0);
  let remW = $state(0);
  /** First layout that fits the widget: name + buttons inline, name above buttons, labelled buttons, icons. */
  const mode = $derived.by(() => {
    // 8px clear of the widget's edges on every side. Card heights: one row 10 + 34 + 10 = 54px; name above
    // buttons 10 + 24 + 12 + 34 + 10 = 90px; buttons one above the other 10 + 34 + 8 + 34 + 10 = 96px.
    const room = boxW - 16;
    const tall = (card: number) => boxH >= card + 16;
    if (rowW && rowW <= room && tall(54)) return "inline";
    if (toolsW && toolsW + 20 <= room && tall(90)) return "stack";
    if (toolsW && toolsW + 20 <= room && tall(54)) return "labels";
    if (setW && Math.max(setW, remW) + 20 <= room && tall(96)) return "column";
    return "icons";
  });

  function remove() {
    store.update((d) => {
      const page = findPage(d, pageId);
      if (!page) return;
      page.widgets = page.widgets.filter((x) => x.id !== instance.id);
      pruneLayout(page);
    });
  }

  let card = $state<HTMLElement>();
  /** Touch has no hover to bring the edit card up: a tap does (it shows while it has focus). */
  function tapped(e: PointerEvent) {
    if (e.pointerType !== "touch") return;
    const from = { x: e.clientX, y: e.clientY };
    addEventListener(
      "pointerup",
      (up) => {
        // Not after a drag. A moment later, so the tap's own mouse events don't take the focus away again.
        if (Math.hypot(up.clientX - from.x, up.clientY - from.y) < 8) setTimeout(() => card?.focus({ preventScroll: true }), 50);
      },
      { once: true },
    );
  }
</script>

<div class="widget" class:frameless={instance.frameless} class:editing use:readsOnBackdrop={!!instance.frameless}>
  {#if instance.title && !def?.ownHeader}
    <div class="title" class:quick={def?.quickSettings} inert={editing}>
      <span class="widget-title">{instance.title}</span>
      {#if def?.quickSettings}
        {@const label = t("widget.settingsTitle", { name: widgetName(def) })}
        <button class="hf widget-action" title={label} aria-label={label} onclick={onconfigure}><Icon name="settings" /></button>
      {/if}
    </div>
  {/if}
  <!-- In edit mode the content is covered (for dragging), so keyboard focus skips it too. -->
  <div class="body" class:fits={def?.fitContent} inert={editing}>
    {#if def}
      <def.component {instance} {pageId} {settings} {editing} {update} />
    {:else}
      <p class="muted">{t("widget.unknownType", { type: instance.type })}</p>
    {/if}
  </div>
  <!-- Edit mode: catches drags so links, inputs and iframes don't swallow them; the content stays sharp and visible. -->
  {#if editing}<div class="overlay" role="presentation" onpointerdown={tapped}></div>{/if}
</div>
{#if editing}
  {@const name = def ? widgetName(def) : instance.type}
  <!-- Edit mode: the widget's name and its actions, at the top centre of it. The card's layout follows the widget's size
       (container queries below): one row on wide widgets, stacked on medium ones, icon buttons on the smallest. -->
  <div class="chips" bind:clientWidth={boxW} bind:clientHeight={boxH}>
    <!-- Never shown: the card at full size on one row, to measure what fits. -->
    <div class="unseen" aria-hidden="true" inert>
      <div class="card inline measure" bind:offsetWidth={rowW}>
        <span class="type">
          {#if def}<Icon name={def.icon} />{/if}<span class="type-name">{name}</span>
        </span>
        <div class="tools" bind:offsetWidth={toolsW}>
          <span class="btn" bind:offsetWidth={setW}><Icon name="settings" /><span class="label">{t("common.settings")}</span></span>
          <span class="btn" bind:offsetWidth={remW}><Icon name="trash" /><span class="label">{t("common.remove")}</span></span>
        </div>
      </div>
    </div>
    <!-- Focusable: arrow keys move the widget, Shift + arrows resize it (Grid.svelte nudge). -->
    <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
    <div
      bind:this={card}
      class="card {mode}"
      role="group"
      tabindex="0"
      aria-label={t("widget.moveLabel", { name })}
      aria-describedby="move-hint-{instance.id}"
      aria-keyshortcuts="ArrowUp ArrowDown ArrowLeft ArrowRight Shift+ArrowUp Shift+ArrowDown Shift+ArrowLeft Shift+ArrowRight"
      title={t("widget.moveHint")}
      onkeydown={(e) => e.target === e.currentTarget && !e.altKey && !e.ctrlKey && !e.metaKey && onmove?.(e)}
    >
      <span class="type" aria-hidden="true">
        {#if def}<Icon name={def.icon} />{/if}<span class="type-name">{name}</span>
      </span>
      <span id="move-hint-{instance.id}" hidden>{t("widget.moveHint")}</span>
      <div class="tools">
        <button class="btn" title={t("widget.settingsTitle", { name })} onclick={onconfigure}>
          <Icon name="settings" /><span class="label">{t("common.settings")}</span>
        </button>
        <button class="btn danger" title={t("common.remove")} onclick={remove}>
          <Icon name="trash" /><span class="label">{t("common.remove")}</span>
        </button>
      </div>
    </div>
  </div>
{/if}

<style>
  .widget {
    position: relative;
    height: 100%;
    display: flex;
    flex-direction: column;
    border-radius: var(--radius);
    background: rgb(var(--card-rgb) / var(--widget-opacity));
    border: 1px solid var(--border);
    /* More backing the more see-through the card is (styles.css --backing). */
    backdrop-filter: blur(var(--card-blur)) saturate(1.4) var(--backing);
    text-shadow: var(--card-text-halo);
    box-shadow: var(--shadow);
    overflow: hidden;
    transition:
      box-shadow 0.2s,
      outline-color 0.2s,
      background-color 0.3s;
  }
  /* Backing for text on a busy wallpaper, where neither light nor dark text has enough contrast. */
  .widget.frameless:global([data-scrim="dark"]) {
    background: rgb(0 0 0 / var(--scrim-a));
    backdrop-filter: blur(14px);
  }
  .widget.frameless:global([data-scrim="light"]) {
    background: rgb(255 255 255 / var(--scrim-a));
    backdrop-filter: blur(14px);
  }
  /* Set per text element from the wallpaper behind it (readsOnBackdrop in lib/backdrop.ts). */
  .widget.frameless :global([data-on="light"]) {
    --on-bg: #0d0d10;
    --on-bg-shadow: 0 0 2px rgb(255 255 255 / 0.55), 0 1px 10px rgb(255 255 255 / 0.35);
    color: var(--on-bg);
    text-shadow: var(--on-bg-shadow);
  }
  .widget.frameless :global([data-on="dark"]) {
    --on-bg: #fff;
    --on-bg-shadow: 0 0 2px rgb(0 0 0 / 0.55), 0 1px 12px rgb(0 0 0 / 0.35);
    color: var(--on-bg);
    text-shadow: var(--on-bg-shadow);
  }
  .widget.frameless {
    color: var(--on-bg);
    text-shadow: var(--on-bg-shadow);
    background: none;
    border-color: transparent;
    backdrop-filter: none;
    box-shadow: none;
    /* No card edge to clip to, so let the content's own shadows (search bar, clock) show in full. */
    overflow: visible;
  }
  .widget.editing {
    outline: 1.5px dashed color-mix(in srgb, var(--on-bg) 55%, transparent);
    outline-offset: 3px;
    transition:
      box-shadow 0.2s,
      outline-color 0.2s,
      outline-offset 0.2s;
  }
  /* The widget under the pointer gets the leaning frame drawn by Grid.svelte instead of the dashed outline. */
  :global(.hover-framed) > .widget.editing {
    outline-color: transparent;
    outline-offset: 6px;
  }
  .frameless .title {
    color: var(--on-bg);
    opacity: 0.8;
  }
  /* One inset for every widget: 14px all round for the body (hover surfaces such as rows, tiles and icon
     buttons sit on that edge), and text 6px further in, the padding those surfaces give their content.
     The title starts there too, so it lines up with the rows and text below it. */
  .title {
    padding: 14px 20px 5px;
    color: var(--muted);
  }
  /* With the settings button: 14px from the card's top and right, like the body's own icon buttons. The body's
     14px padding is the gap below the row, the same as under the News header. */
  .title.quick {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 14px 14px 0 20px;
  }
  .frameless .title.quick {
    margin-bottom: 10px;
  }
  .body {
    flex: 1;
    min-height: 0;
    padding: 14px;
    overflow: auto;
  }
  /* The widget grows to its content, so it never scrolls. A scrollbar shown while it catches up would
     narrow the content, which could then fit beside it and keep it there. */
  .body.fits {
    overflow: hidden;
  }
  .frameless .body {
    padding: 4px;
    overflow: visible;
  }
  .overlay {
    position: absolute;
    inset: 0;
    border-radius: inherit;
    cursor: move;
  }
  /* Fills the widget and holds the card at its top centre, 8px in from the edge (inside the hover frame's
     line, so the line never runs through it). Its size picks the card's layout. */
  .chips {
    position: absolute;
    z-index: 100;
    inset: 0;
    display: grid;
    place-items: start center;
    padding-top: 8px;
    pointer-events: none;
    text-shadow: none;
    opacity: 0;
    transition: opacity 0.18s;
  }
  /* Only on the widget under the pointer (or reached by keyboard), so they never cover a neighbour. */
  :global(.hover-framed) > .chips,
  .chips:focus-within {
    opacity: 1;
  }
  :global(.hover-framed) > .chips > .card,
  .chips:focus-within > .card {
    pointer-events: auto;
  }
  /* 10px around the 34px pill buttons: room for their hover frame (3px + 2px line) and glow, and concentric
     with them (17px + 10px = 27px). */
  .card {
    display: flex;
    align-items: center;
    gap: 12px;
    max-width: calc(100% - 16px);
    padding: 10px;
    border-radius: 27px;
    background: rgb(var(--card-rgb));
    color: var(--fg);
    box-shadow: var(--shadow-lg, var(--shadow));
    cursor: move;
  }
  .type {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
    padding: 0 4px 0 8px;
    font-family: var(--mono);
    font-size: 15px;
    font-weight: 500;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    white-space: nowrap;
  }
  .type-name {
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .tools {
    display: flex;
    gap: var(--hf-gap);
  }
  .tools .btn {
    flex-shrink: 0;
  }

  .tools .btn {
    height: 34px;
    padding: 0 14px 0 12px;
  }
  /* Clipped, so measuring next to the window's edge can't make the page scroll sideways. */
  .unseen {
    position: absolute;
    width: 0;
    height: 0;
    overflow: hidden;
  }
  .card.measure {
    position: absolute;
    width: max-content;
    visibility: hidden;
    pointer-events: none;
    max-width: none;
  }

  /* Name above the buttons. */
  .card.stack {
    flex-direction: column;
  }
  .card.stack .type {
    max-width: 100%;
    padding: 4px 8px 0;
  }
  /* Labelled buttons without the name (short widgets). */
  /* Labelled buttons stacked, for narrow but tall widgets. */
  .card.column .tools {
    flex-direction: column;
    align-items: stretch;
  }
  .card.labels .type,
  .card.column .type,
  .card.icons .type {
    display: none;
  }
  /* Smallest widgets: 36px icon buttons; labels stay for screen readers, titles show as tooltips. */
  .card.icons {
    padding: 8px;
    /* 18px button radius + 8px. */
    border-radius: 26px;
  }
  .card.icons .btn {
    width: 36px;
    height: 36px;
    padding: 0;
  }
  .card.icons .label {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
</style>

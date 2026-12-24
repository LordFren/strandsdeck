<script lang="ts">
  import { onMount, untrack } from "svelte";
  import { findPage } from "@/lib/schema";
  import { store } from "@/lib/dashboard.svelte";
  import { siteIcons } from "@/lib/site-icons.svelte";
  import { startShine } from "@/lib/shine";
  import { riseIn } from "@/lib/motion";
  import { applyTheme, backgroundCss } from "@/lib/theme";
  import { ui } from "@/lib/ui.svelte";
  import { wallpaperFor } from "@/lib/wallpapers";
  import { openContextMenu } from "@/lib/menus";
  import { fitsIn, PREVIEW_WIDTH, sizeFor, type LayoutSize } from "@/lib/layouts";
  import { i18n, t } from "@/lib/i18n.svelte";
  import AddWidgetDialog from "./AddWidgetDialog.svelte";
  import ContextMenu from "./ContextMenu.svelte";
  import EditBar from "./EditBar.svelte";
  import Grid from "./Grid.svelte";
  import Icon from "./Icon.svelte";
  import LinkEditor from "./LinkEditor.svelte";
  import Modal from "./Modal.svelte";
  import PageDialog from "./PageDialog.svelte";
  import PageTabs from "./PageTabs.svelte";
  import Rail, { type BarPosition } from "./Rail.svelte";
  import SettingsPanel from "./settings/SettingsPanel.svelte";
  import Toasts from "./Toasts.svelte";
  import WallpaperCredit from "./WallpaperCredit.svelte";
  import WidgetSettingsDialog from "./WidgetSettingsDialog.svelte";

  onMount(() => {
    void siteIcons.load();
    void store.start();
    startShine();
  });

  const d = $derived(store.dashboard);
  const page = $derived(d ? (findPage(d, ui.activePageId) ?? d.pages[0]!) : null);
  /** Direction of the last page switch (-1 back, 1 forward), for the slide-in animation. */
  // Read once, when the new page's view is created, so it needn't be reactive.
  const pageNav = { dir: 0, last: -1 };
  $effect.pre(() => {
    const i = d && page ? d.pages.findIndex((p) => p.id === page.id) : -1;
    pageNav.dir = pageNav.last < 0 || i < 0 ? 0 : Math.sign(i - pageNav.last);
    pageNav.last = i;
  });
  const wallpaper = $derived(d ? wallpaperFor(d.theme) : undefined);
  const configuring = $derived(page?.widgets.find((w) => w.id === ui.configuringId) ?? null);

  let innerWidth = $state(1280);
  /** Side bars move to the bottom on narrow windows. */
  const barPos = $derived.by((): BarPosition => {
    const pos = d?.theme.barPosition ?? "left";
    return innerWidth < 640 && (pos === "left" || pos === "right") ? "bottom" : pos;
  });

  // Layout size (lib/layouts.ts): from the room the grid has, or the smaller one previewed while editing
  let stageW = $state(0);
  let realSize = $state<LayoutSize>(sizeFor(window.innerWidth - 104));
  $effect.pre(() => {
    if (stageW)
      realSize = sizeFor(
        stageW,
        untrack(() => realSize),
      );
  });
  const preview = $derived(
    ui.editing && ui.previewSize && ui.previewSize !== realSize && fitsIn(ui.previewSize, realSize) ? ui.previewSize : null,
  );
  const size = $derived(preview ?? realSize);
  $effect(() => {
    if (!ui.editing) ui.previewSize = null;
  });

  const tabs = $derived(d?.theme.pageNav === "tabs");
  let railW = $state(0);

  $effect(() => {
    if (d) applyTheme(d.theme);
  });

  // The language is part of the dashboard; i18n also caches it for the next first paint.
  $effect(() => {
    if (d) i18n.set(d.language);
  });
  $effect(() => {
    document.documentElement.lang = i18n.locale;
  });

  // New tabs open on the start page if one is set; otherwise on the last page used here.
  let startApplied = false;
  $effect(() => {
    if (!d || startApplied) return;
    startApplied = true;
    if (d.startPage && d.pages.some((p) => p.id === d.startPage)) ui.activePageId = d.startPage;
  });

  function onkeydown(e: KeyboardEvent) {
    const typing = (e.target as HTMLElement).closest("input, textarea, select, [contenteditable]");
    if (e.altKey && /^Digit[1-9]$/.test(e.code) && d) {
      const p = d.pages[Number(e.code.slice(5)) - 1];
      if (p) {
        e.preventDefault();
        ui.selectPage(p.id);
      }
    } else if (e.key === "Escape" && ui.editing && !typing && !ui.overlayOpen) {
      ui.editing = false;
    }
  }
</script>

<svelte:window {onkeydown} oncontextmenu={(e) => page && openContextMenu(e, page)} bind:innerWidth />

{#if d && page}
  <div
    class="bg"
    style:background={backgroundCss(d.theme)}
    style:filter={d.theme.background.blur ? `blur(${d.theme.background.blur}px)` : undefined}
  ></div>
  {#if d.theme.background.dim}<div class="dim" style:opacity={d.theme.background.dim}></div>{/if}

  <Rail {d} {page} {barPos} pages={d.theme.pageNav === "bar"} {innerWidth} bind:width={railW} />
  {#if tabs}<PageTabs {d} {page} {barPos} {innerWidth} railWidth={railW} />{/if}
  {#if ui.editing}<EditBar {page} {size} room={realSize} {barPos} belowTabs={tabs} />{/if}

  <main class="pos-{barPos}" class:with-tabs={tabs} class:editing={ui.editing}>
    <div class="stage" bind:clientWidth={stageW}>
      {#key `${page.id}:${d.theme.columns}`}
        <div
          class="canvas"
          style:max-width={preview ? `${PREVIEW_WIDTH[preview as "medium"]}px` : undefined}
          in:riseIn={{ x: pageNav.dir * 16, y: pageNav.dir ? 0 : 6, duration: 220 }}
        >
          <Grid
            {page}
            columns={d.theme.columns}
            {size}
            rowHeight={d.theme.rowHeight}
            editing={ui.editing}
            onconfigure={(id) => (ui.configuringId = id)}
          />
        </div>
      {/key}
    </div>
    {#if page.widgets.length === 0}
      <div class="empty">
        <p>{t("page.empty")}</p>
        <button class="btn primary" onclick={() => ((ui.editing = true), (ui.addWidgetOpen = true))}>
          <Icon name="plus" />
          {t("page.addWidget")}
        </button>
      </div>
    {/if}
  </main>
  {#if wallpaper}
    <footer class="photo-credit"><WallpaperCredit {wallpaper} prefix={t("wallpaper.photoPrefix")} /></footer>
  {/if}

  {#if ui.addWidgetOpen}
    <AddWidgetDialog
      pageId={page.id}
      columns={d.theme.columns}
      onclose={() => (ui.addWidgetOpen = false)}
      onadded={(id) => (ui.configuringId = id)}
    />
  {/if}
  {#if configuring}
    <WidgetSettingsDialog instance={configuring} pageId={page.id} onclose={() => (ui.configuringId = null)} />
  {/if}
  {#if ui.linkEditor}
    <LinkEditor editor={ui.linkEditor} currentPageId={page.id} onclose={() => (ui.linkEditor = null)} />
  {/if}
  {#if ui.settingsOpen}
    <Modal title={t("action.settings")} id="settings" width={860} height={680} resizable onclose={() => (ui.settingsOpen = false)}>
      <SettingsPanel initialTab={ui.settingsTab} />
    </Modal>
  {/if}
  {#if ui.pageEditor}
    <PageDialog editor={ui.pageEditor} onclose={() => (ui.pageEditor = null)} />
  {/if}
  {#if ui.contextMenu}
    <ContextMenu {...ui.contextMenu} onclose={() => (ui.contextMenu = null)} />
  {/if}
  <Toasts />
{/if}

<style>
  .bg,
  .dim {
    position: fixed;
    inset: -60px;
    z-index: -2;
  }
  .dim {
    z-index: -1;
    background: black;
  }

  /* Room above and below for the fixed bars; the grid's edit mode fills the rest of the screen (Grid.svelte). */
  main {
    --pt: 16px;
    --pb: 44px;
    /* As wide with a scrollbar (10px, styles.css, and up to 1px more with display scaling) as without. Otherwise
       a page that only just needs one can loop: it narrows the article cards, they get shorter, it goes, they get
       taller, it comes back. */
    width: min(100%, 100vw - 11px);
    padding: var(--pt) 16px var(--pb);
  }
  .canvas {
    margin-inline: auto;
  }
  main.pos-left {
    padding-left: 88px;
  }
  main.pos-right {
    padding-right: 88px;
  }
  main.pos-top {
    --pt: 84px;
  }
  main.pos-bottom {
    --pb: 96px;
  }
  main.with-tabs {
    --pt: 80px;
  }
  main.with-tabs.pos-top {
    --pt: 144px;
  }
  /* The grid makes way for the edit bar, so it never covers a widget being arranged. */
  main.editing {
    --pt: 76px;
  }
  main.editing.pos-top,
  main.editing.with-tabs {
    --pt: 144px;
  }
  main.editing.with-tabs.pos-top {
    --pt: 208px;
  }
  .photo-credit {
    position: fixed;
    right: 16px;
    bottom: 10px;
    max-width: calc(100vw - 120px);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    font-family: var(--mono);
    font-size: 15px;
    letter-spacing: 0.04em;
    padding: 3px 12px;
    border-radius: 999px;
    background: rgb(var(--card-rgb) / 0.88);
    backdrop-filter: blur(12px) saturate(1.4);
    color: var(--muted);
    transition: color 0.15s;
    text-align: right;
    z-index: 1;
  }
  .photo-credit:hover {
    color: var(--fg);
  }
  .empty {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 14px;
    width: max-content;
    margin: 12vh auto 0;
    padding: 28px 36px;
    border-radius: 28px;
    background: var(--glass);
    border: 1px solid var(--glass-border);
    backdrop-filter: blur(24px) saturate(1.6);
    color: var(--on-bg);
    text-shadow: var(--on-bg-shadow);
  }
  .empty p {
    margin: 0;
    font-size: 15px;
    font-weight: 500;
  }

  @media (max-width: 640px) {
    main {
      padding-left: 10px;
      padding-right: 10px;
    }
  }
</style>

<script lang="ts">
  import { SearchConfigSchema, newId } from "@/lib/schema";
  import { browser } from "wxt/browser";
  import Favicon from "@/components/Favicon.svelte";
  import Icon from "@/components/Icon.svelte";
  import { store } from "@/lib/dashboard.svelte";
  import { menuKey, placePopover } from "@/lib/popover";
  import type { WidgetProps } from "../types";
  import {
    BROWSER_ENGINE,
    defaultEngine,
    engineChoices,
    engineHome,
    ensureEngines,
    resolveQuery,
    targetUrl,
    validateEngine,
    type Engine,
  } from "./engines";
  import { browserEngine } from "./browser-engine.svelte";
  import type { SearchSettings } from "./schema";
  import { t } from "@/lib/i18n.svelte";

  let { settings, editing }: WidgetProps<SearchSettings> = $props();

  let query = $state("");
  let input = $state<HTMLInputElement>();
  let pill = $state<HTMLButtonElement>();
  let menu = $state<HTMLDivElement>();
  let menuOpen = $state(false);
  let pillWidth = $state(60);
  let adding = $state(false);
  let draft = $state({ name: "", url: "", shortcut: "" });
  let errors = $state<string[]>([]);

  // Engines are shared by all search widgets (Settings → Search engines).
  const config = $derived(store.dashboard?.search ?? SearchConfigSchema.parse({}));
  const engines = $derived(engineChoices(config, browserEngine));
  void browserEngine.load();
  const resolved = $derived(resolveQuery(query, config));
  const shown = $derived(resolved.engine);
  const chosen = $derived(defaultEngine(config).id);

  const iconUrl = (e: Engine) => engineHome(e) ?? e.url;

  function submit(e: SubmitEvent) {
    e.preventDefault();
    const target = targetUrl(query, config, settings);
    if (!target) {
      if (shown.id === BROWSER_ENGINE && resolved.query)
        void browser.search.query({ text: resolved.query, disposition: settings.newTab ? "NEW_TAB" : "CURRENT_TAB" });
      return;
    }
    if (settings.newTab) window.open(target, "_blank", "noopener");
    else window.location.href = target;
  }

  function openMenu() {
    if (!pill || !menu) return;
    adding = false;
    menu.showPopover();
    placePopover(menu, pill.getBoundingClientRect());
    const idx = engines.findIndex((x) => x.id === chosen);
    queueMicrotask(() => menu?.querySelectorAll<HTMLButtonElement>(".item")[Math.max(0, idx)]?.focus());
  }

  function toggleMenu() {
    if (menuOpen) menu?.hidePopover();
    else openMenu();
  }

  function choose(e: Engine) {
    if (e.id !== chosen) store.update((d) => (d.search.defaultEngine = e.id));
    menu?.hidePopover();
    input?.focus();
  }

  function onMenuKey(e: KeyboardEvent) {
    if (!adding) menuKey(e, [...(menu?.querySelectorAll<HTMLButtonElement>(".item, .add") ?? [])]);
  }

  function onInputKey(e: KeyboardEvent) {
    if (e.altKey && e.key === "ArrowDown") {
      e.preventDefault();
      openMenu();
    }
  }

  function startAdding() {
    draft = { name: "", url: "", shortcut: "" };
    errors = [];
    adding = true;
    queueMicrotask(() => menu?.querySelector<HTMLInputElement>(".add-form input")?.focus());
  }

  function saveCustom(e: SubmitEvent) {
    e.preventDefault();
    const engine: Engine = {
      id: newId("eng"),
      name: draft.name.trim(),
      url: draft.url.trim(),
      shortcut: draft.shortcut.trim().replace(/^-/, ""),
    };
    errors = validateEngine(engine, config);
    if (errors.length) return;
    store.update((d) => {
      ensureEngines(d.search).push(engine);
      d.search.defaultEngine = engine.id;
    });
    menu?.hidePopover();
    input?.focus();
  }

  function focusOnMount(node: HTMLInputElement) {
    if (settings.autofocus && !editing) setTimeout(() => node.focus(), 0);
  }
</script>

{#snippet engineIcon(e: Engine, size: number)}
  {#if e.id === BROWSER_ENGINE && !e.icon}<Icon name="globe" {size} />{:else}<Favicon
      url={iconUrl(e)}
      icon={e.icon}
      label={e.name}
      {size}
      round
    />{/if}
{/snippet}

<form class="bar" onsubmit={submit}>
  <button
    type="button"
    class="hf engine"
    class:preview={resolved.viaShortcut}
    bind:this={pill}
    bind:offsetWidth={pillWidth}
    onclick={toggleMenu}
    title={resolved.viaShortcut ? t("search.viaShortcut", { engine: shown.name }) : t("search.engineTitle", { engine: shown.name })}
    aria-haspopup="menu"
    aria-expanded={menuOpen}
  >
    {@render engineIcon(shown.id === BROWSER_ENGINE ? engines[0]! : shown, 22)}
    <span class="label">{shown.id === BROWSER_ENGINE ? browserEngine.name || t("search.browserShort") : shown.name}</span>
    <span class="chev"><Icon name="caret-down" /></span>
  </button>
  <input
    bind:this={input}
    type="search"
    bind:value={query}
    placeholder={settings.placeholder ||
      (shown.id !== BROWSER_ENGINE
        ? t("search.placeholder", { engine: shown.name })
        : browserEngine.name
          ? t("search.placeholder", { engine: browserEngine.name })
          : t("search.placeholderBrowser"))}
    style:padding-left="{pillWidth + 18}px"
    autocomplete="off"
    spellcheck="false"
    onkeydown={onInputKey}
    use:focusOnMount
  />
  <button type="submit" class="hf go" title={t("search.search")} aria-label={t("search.search")}><Icon name="search" /></button>
</form>

<div
  class="menu"
  popover="auto"
  role="menu"
  tabindex="-1"
  bind:this={menu}
  ontoggle={(e) => {
    menuOpen = (e as ToggleEvent).newState === "open";
    // Closed (Escape, a click outside) with focus still in it: back to the engine button, not the page.
    if (!menuOpen && menu?.contains(document.activeElement)) pill?.focus();
  }}
  onkeydown={onMenuKey}
>
  {#if adding}
    <form class="add-form" onsubmit={saveCustom}>
      <strong>{t("search.addCustomTitle")}</strong>
      <input class="input" placeholder={t("search.namePlaceholder")} bind:value={draft.name} />
      <input class="input" placeholder="https://search.example.com/?q=%s" bind:value={draft.url} />
      <input class="input" placeholder={t("search.shortcutPlaceholder")} bind:value={draft.shortcut} />
      {#each errors as err (err)}<p class="error">{err}</p>{/each}
      <div class="row">
        <button type="button" class="btn" onclick={() => (adding = false)}>{t("common.back")}</button>
        <span class="grow"></span>
        <button type="submit" class="btn primary">{t("search.addUse")}</button>
      </div>
    </form>
  {:else}
    {#each engines as e (e.id)}
      <button
        type="button"
        role="menuitemradio"
        aria-checked={e.id === chosen}
        class="hf-in item"
        class:active={e.id === chosen}
        onclick={() => choose(e)}
      >
        {@render engineIcon(e, 20)}
        <span class="name">{e.name}</span>
        {#if config.shortcuts && e.shortcut}<kbd>-{e.shortcut}</kbd>{/if}
      </button>
    {/each}
    <button type="button" class="hf-in add" onclick={startAdding}>{t("search.addCustom")}</button>
    {#if config.shortcuts}
      <p class="hint">{@html t("search.tip")}</p>
    {/if}
  {/if}
</div>

<style>
  .bar {
    --h: min(100%, 56px);
    position: relative;
    height: 100%;
    display: flex;
    align-items: center;
  }
  .bar > .engine,
  .bar > .go {
    position: absolute;
    top: 50%;
    transform: translateY(-50%);
    z-index: 1;
  }
  /* The pill and the search button sit 8px inside the bar on every side, so their rounded ends
     share the bar's centres; their hover frame runs in the middle of that 8px gap. */
  .bar {
    --hf-offset: 3px;
  }
  .engine {
    left: 8px;
    height: calc(var(--h) - 16px);
    display: flex;
    align-items: center;
    gap: 4px;
    padding: 0 10px 0 calc((var(--h) - 16px - 22px) / 2);
    border: 1px solid transparent;
    border-radius: 999px;
    background: none;
    color: var(--muted);
    cursor: pointer;
  }
  .engine:hover,
  .engine[aria-expanded="true"] {
    background: var(--input-bg);
  }
  .engine.preview {
    border-color: var(--hf-color);
    background: color-mix(in srgb, var(--hf-color) 15%, transparent);
  }
  .label {
    max-width: 110px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 15px;
    font-weight: 600;
  }
  .chev {
    display: flex;
    align-items: center;
    font-size: 15px;
    /* Lexend's x-height sits 0.075em below the middle of the line box, so text looks too low without this. */
    translate: 0 0.075em;
  }
  .go {
    right: 8px;
    width: calc(var(--h) - 16px);
    height: calc(var(--h) - 16px);
    display: grid;
    place-items: center;
    padding: 0;
    border: 0;
    border-radius: 999px;
    background: none;
    color: var(--muted);
    cursor: pointer;
  }
  .go:hover {
    color: var(--fg);
    background: var(--input-bg);
  }
  .bar > input {
    width: 100%;
    color: var(--fg);
    text-shadow: none;
    height: var(--h);
    padding: 0 calc(var(--h) - 4px) 0 68px; /* left padding follows the engine pill's width */
    border-radius: 999px;
    border: 1px solid var(--border);
    background: rgb(var(--card-rgb) / var(--widget-opacity));
    backdrop-filter: blur(calc(var(--card-blur) / 2)) var(--backing);
    text-shadow: var(--card-text-halo);
    font-size: 16px;
    outline: none;
    box-shadow: var(--shadow);
  }
  .bar > input:focus {
    border-color: var(--hf-color);
  }
  .bar > input::-webkit-search-cancel-button {
    display: none;
  }

  /* Top-layer popover so the widget card's overflow can't clip it. */
  .menu {
    position: fixed;
    inset: auto;
    margin: 0;
    width: 300px;
    max-height: min(560px, 80vh);
    overflow: auto;
    padding: 6px;
    border: 1px solid var(--border);
    border-radius: 12px;
    background: rgb(var(--card-rgb));
    color: var(--fg);
    box-shadow: var(--shadow);
    text-shadow: none;
  }
  .item,
  .add {
    display: flex;
    align-items: center;
    gap: 10px;
    width: 100%;
    padding: 7px 8px;
    border: 0;
    /* 12px menu − 7px gap (6px padding + 1px border). */
    border-radius: 5px;
    background: none;
    text-align: left;
    cursor: pointer;
  }
  .item:hover,
  .item:focus-visible,
  .add:hover,
  .add:focus-visible {
    background: var(--input-bg);
  }
  .item.active {
    background: color-mix(in srgb, var(--hf-color) 18%, transparent);
    font-weight: 600;
  }
  .name {
    flex: 1;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .menu :global(kbd) {
    font-family: var(--font);
    font-variant-numeric: tabular-nums;
    font-size: 15px;
    padding: 1px 5px;
    border-radius: 4px;
    border: 1px solid var(--border);
    color: var(--muted);
  }
  .add {
    color: var(--accent-text);
    margin-top: 4px;
    border-top: 1px solid var(--border);
    border-radius: 0 0 8px 8px;
  }
  .hint {
    margin: 6px 8px 2px;
    font-size: 15px;
    color: var(--muted);
  }
  .add-form {
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 6px;
  }
  .add-form .error {
    margin: 0;
    font-size: 15px;
  }
</style>

<script lang="ts">
  import Icon from "@/components/Icon.svelte";
  import { newId, type SearchConfig, type SearchEngine } from "@/lib/schema";
  import Favicon from "@/components/Favicon.svelte";
  import { store } from "@/lib/dashboard.svelte";
  import { moveItem } from "@/lib/util";
  import { t } from "@/lib/i18n.svelte";
  import Select from "@/components/Select.svelte";
  import {
    BUILTIN_ENGINES,
    defaultEngine,
    engineChoices,
    engineHome,
    engineList,
    ensureEngines,
    missingBuiltins,
    restoreBuiltin,
    validateEngine,
  } from "@/widgets/search/engines";
  import { browserEngine } from "@/widgets/search/browser-engine.svelte";

  void browserEngine.load();

  const config = $derived(store.dashboard!.search);
  const engines = $derived(engineList(config));
  const missing = $derived(missingBuiltins(config));
  const builtinIds = new Set(BUILTIN_ENGINES.map((e) => e.id));
  let list = $state<HTMLDivElement>();

  function edit(fn: (c: SearchConfig) => void) {
    store.update((d) => fn(d.search));
  }

  function setField(id: string, field: "name" | "url" | "shortcut" | "icon", value: string) {
    edit((c) => {
      const e = ensureEngines(c).find((x) => x.id === id);
      if (!e) return;
      if (field === "shortcut") e.shortcut = value.trim().replace(/^-+/, "");
      else if (field === "icon") e.icon = value.trim() || undefined;
      else e[field] = value.trim();
    });
  }

  function move(i: number, delta: number) {
    edit((c) => moveItem(ensureEngines(c), i, delta));
  }

  function remove(e: SearchEngine) {
    edit((c) => {
      c.engines = ensureEngines(c).filter((x) => x.id !== e.id);
      if (c.defaultEngine === e.id) c.defaultEngine = "";
    });
  }

  function add() {
    edit((c) => ensureEngines(c).push({ id: newId("eng"), name: "", url: "", shortcut: "" }));
    queueMicrotask(() => list?.querySelector<HTMLInputElement>(".engine:last-child .name")?.focus());
  }

  function resetAll() {
    if (!confirm(t("engines.resetConfirm"))) return;
    edit((c) => {
      delete c.engines;
      c.defaultEngine = "";
    });
  }

  const touched = (e: SearchEngine) => !!(e.name || e.url || e.shortcut);
</script>

<p class="intro">{@html t("engines.intro")}</p>

<div class="row top">
  <label class="field grow">
    <span>{t("engines.default")}</span>
    <Select
      value={defaultEngine(config).id}
      label={t("engines.default")}
      options={engineChoices(config, browserEngine).map((e) => ({ value: e.id, label: e.name || t("engines.unnamed") }))}
      onchange={(v) => edit((c) => (c.defaultEngine = v))}
    />
  </label>
  <label class="check shortcuts">
    <input type="checkbox" checked={config.shortcuts} onchange={(e) => edit((c) => (c.shortcuts = e.currentTarget.checked))} />
    {t("engines.typedShortcuts")}
  </label>
</div>
<p class="hint muted">{t("engines.browserHint")}</p>

<div class="head row">
  <span class="c-icon"></span><span class="c-name">{t("common.name")}</span><span class="grow">{t("engines.url")}</span><span class="c-key">
    {t("engines.shortcut")}
  </span><span class="c-actions"></span>
</div>
<div class="list" bind:this={list}>
  {#each engines as e, i (e.id)}
    {@const problems = touched(e) ? validateEngine(e, config) : []}
    <div class="engine">
      <div class="row">
        <span class="c-icon" title={builtinIds.has(e.id) ? t("engines.builtin") : t("engines.custom")}>
          <Favicon url={engineHome(e) ?? e.url} icon={e.icon} label={e.name} size={26} round />
        </span>
        <input
          class="input c-name name"
          placeholder={t("common.name")}
          value={e.name}
          onchange={(ev) => setField(e.id, "name", ev.currentTarget.value)}
        />
        <input
          class="input grow"
          placeholder="https://search.example.com/?q=%s"
          value={e.url}
          onchange={(ev) => setField(e.id, "url", ev.currentTarget.value)}
        />
        <span class="c-key key">
          <span class="dash">-</span>
          <input
            class="input"
            placeholder={t("engines.none")}
            value={e.shortcut}
            onchange={(ev) => setField(e.id, "shortcut", ev.currentTarget.value)}
            aria-label={t("engines.shortcutFor", { name: e.name })}
          />
        </span>
        <span class="c-actions row">
          <button class="btn icon" title={t("common.moveUp")} disabled={i === 0} onclick={() => move(i, -1)}>
            <Icon name="arrow-up" />
          </button>
          <button class="btn icon" title={t("common.moveDown")} disabled={i === engines.length - 1} onclick={() => move(i, 1)}>
            <Icon name="arrow-down" />
          </button>
          <button class="btn icon danger" title={t("common.remove")} disabled={engines.length === 1} onclick={() => remove(e)}>
            <Icon name="close" />
          </button>
        </span>
      </div>
      {#if !builtinIds.has(e.id)}
        <div class="row extra">
          <span class="c-icon"></span>
          <input
            class="input c-name"
            placeholder={t("engines.iconPlaceholder")}
            value={e.icon ?? ""}
            onchange={(ev) => setField(e.id, "icon", ev.currentTarget.value)}
          />
        </div>
      {/if}
      {#if problems.length}<p class="error small">{problems.join(" ")}</p>{/if}
    </div>
  {/each}
</div>

<div class="row actions">
  <button class="btn primary" onclick={add}>{t("engines.add")}</button>
  <span class="grow"></span>
  <button class="btn" onclick={resetAll}>{t("engines.reset")}</button>
</div>

{#if missing.length}
  <h3 class="section">{t("engines.removedBuiltins")}</h3>
  <div class="restore">
    {#each missing as e (e.id)}
      <button class="btn" onclick={() => edit((c) => restoreBuiltin(c, e.id))} title={t("engines.addBack", { name: e.name })}>
        <Favicon url={e.url} icon={e.icon} label={e.name} size={20} round />
        {e.name} <span class="muted">+</span>
      </button>
    {/each}
  </div>
{/if}

<style>
  .top {
    align-items: flex-end;
  }
  .shortcuts {
    margin-bottom: 20px;
  }
  .head {
    font-size: 15px;
    font-weight: 600;
    color: var(--muted);
    margin: 4px 0 6px;
  }
  .list {
    display: flex;
    flex-direction: column;
    gap: var(--hf-gap);
  }
  .c-icon {
    width: 26px;
    flex-shrink: 0;
    display: flex;
    justify-content: center;
  }
  .c-name {
    width: 140px;
    flex-shrink: 0;
  }
  .c-key {
    width: 84px;
    flex-shrink: 0;
  }
  .c-actions {
    /* Three 36px buttons, spaced so a lit frame sits mid-gap. */
    width: calc(3 * 36px + 2 * var(--hf-gap));
    flex-shrink: 0;
    gap: var(--hf-gap);
    justify-content: flex-end;
  }
  .key {
    position: relative;
    display: flex;
    align-items: center;
  }
  .key .dash {
    position: absolute;
    left: 9px;
    color: var(--muted);
    font-family: var(--font);
    font-variant-numeric: tabular-nums;
  }
  .key .input {
    padding-left: 18px;
    font-family: var(--font);
    font-variant-numeric: tabular-nums;
  }
  .extra {
    margin-top: 4px;
  }
  .extra .input {
    font-size: 15px;
    padding: 4px 8px;
  }
  .small {
    font-size: 15px;
    margin: 4px 0 0 34px;
  }
  .actions {
    margin-top: 12px;
  }
  /* Narrow dialog: name and shortcut on the first line, URL and buttons on the second. */
  @container settings (max-width: 560px) {
    .head {
      display: none;
    }
    .row.top {
      flex-wrap: wrap;
    }
    .engine > .row:first-child {
      flex-wrap: wrap;
    }
    .engine .c-name {
      flex: 1;
      width: auto;
      min-width: 0;
    }
    .engine .grow {
      order: 1;
      flex: 1 1 0;
      min-width: 0;
      margin-left: 34px;
    }
    .engine .c-actions {
      order: 2;
      width: auto;
    }
  }
  .restore {
    display: flex;
    flex-wrap: wrap;
    gap: var(--hf-gap);
  }
</style>

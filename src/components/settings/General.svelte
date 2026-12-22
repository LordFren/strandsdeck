<script lang="ts">
  import type { Theme } from "@/lib/schema";
  import { store } from "@/lib/dashboard.svelte";
  import { i18n, LOCALES, t } from "@/lib/i18n.svelte";
  import Select from "@/components/Select.svelte";
  import { resolveLocale } from "@/lib/i18n/core";
  import { siteIcons } from "@/lib/site-icons.svelte";
  import { setStartPage } from "@/lib/pages";

  const d = $derived(store.dashboard!);
  const theme = $derived(d.theme);
  /** What "Automatic" would pick here, named in that language. */
  const autoName = $derived(LOCALES[resolveLocale("auto", navigator.languages)].name);

  let refused = $state(false);
  async function saveIcons() {
    refused = !(await siteIcons.save(siteIcons.missing.length ? siteIcons.missing : siteIcons.wanted));
  }

  function set(fn: (th: Theme) => void) {
    store.update((x) => fn(x.theme));
  }
</script>

<h3 class="section first">{t("general.basics")}</h3>
<div class="group">
  <div class="setting">
    <div class="text">
      <strong>{t("appearance.language")}</strong>
      <small>{t("appearance.languageHint")}</small>
    </div>
    <div class="control">
      <Select
        value={i18n.pref in LOCALES ? i18n.pref : "auto"}
        label={t("appearance.language")}
        options={[
          { value: "auto", label: t("appearance.languageAuto", { language: autoName }) },
          ...Object.entries(LOCALES).map(([code, l]) => ({ value: code, label: l.name, lang: code })),
        ]}
        onchange={(v) => store.update((x) => (x.language = v))}
      />
    </div>
  </div>
  <div class="setting">
    <div class="text">
      <strong>{t("pages.startTitle")}</strong>
      <small>{t("pages.startHint")}</small>
    </div>
    <div class="control">
      <Select
        value={d.startPage}
        label={t("pages.startTitle")}
        options={[{ value: "", label: t("pages.lastUsed") }, ...d.pages.map((p) => ({ value: p.id, label: p.name }))]}
        onchange={(v) => setStartPage(v)}
      />
    </div>
  </div>
</div>

<h3 class="section">{t("appearance.layout")}</h3>
<div class="group">
  <div class="setting">
    <div class="text">
      <strong>{t("appearance.barPosition")}</strong>
      <small>{t("appearance.barPositionHint")}</small>
    </div>
    <div class="control pickers" role="radiogroup" aria-label={t("appearance.barPosition")}>
      {#each ["left", "top", "bottom", "right"] as const as pos (pos)}
        <button
          class="hf pick"
          class:active={theme.barPosition === pos}
          role="radio"
          aria-checked={theme.barPosition === pos}
          onclick={() => set((th) => (th.barPosition = pos))}
        >
          <span class="screen"><span class="bar {pos}"></span></span>
          <span class="meta">{t(`appearance.pos.${pos}`)}</span>
        </button>
      {/each}
    </div>
  </div>
  <div class="setting">
    <div class="text">
      <strong>{t("general.pageNav")}</strong>
      <small>{t("general.pageNavHint")}</small>
    </div>
    <div class="control pickers" role="radiogroup" aria-label={t("general.pageNav")}>
      {#each ["bar", "tabs", "off"] as const as nav (nav)}
        <button
          class="hf pick"
          class:active={theme.pageNav === nav}
          role="radio"
          aria-checked={theme.pageNav === nav}
          onclick={() => set((th) => (th.pageNav = nav))}
        >
          <span class="screen">
            {#if nav === "bar"}
              <span class="bar left"><i></i><i></i><i></i></span>
            {:else}
              <span class="bar left short"></span>
              {#if nav === "tabs"}<span class="tabs"><i class="on"></i><i></i><i></i></span>{/if}
            {/if}
          </span>
          <span class="meta">{t(`general.pageNav.${nav}`)}</span>
        </button>
      {/each}
    </div>
  </div>
</div>

<h3 class="section">{t("icons.title")}</h3>
<div class="group">
  <label class="setting">
    <span class="text">
      <strong>{t("icons.keep")}</strong>
      <small>{t("icons.keepHint")}</small>
    </span>
    <span class="control">
      <input
        type="checkbox"
        class="switch"
        checked={siteIcons.enabled}
        onchange={(e) => void siteIcons.setEnabled(e.currentTarget.checked)}
      />
    </span>
  </label>
  {#if siteIcons.enabled && siteIcons.wanted.length}
    <div class="setting">
      <div class="text">
        <strong>{t("icons.count", { saved: siteIcons.savedCount, total: siteIcons.wanted.length })}</strong>
        <small aria-live="polite">{refused ? t("icons.refused") : t("icons.accessHint")}</small>
      </div>
      <div class="control">
        <button class="btn" disabled={siteIcons.busy} onclick={saveIcons}>
          {siteIcons.busy ? t("icons.saving") : siteIcons.missing.length ? t("icons.save") : t("icons.update")}
        </button>
      </div>
    </div>
  {/if}
</div>

<style>
  .pickers {
    gap: var(--hf-gap);
  }
  .pick {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 5px;
    padding: 5px 5px 4px;
    border: 0;
    border-radius: 10px;
    background: none;
    cursor: pointer;
  }
  .pick .meta {
    font-size: 15px;
  }
  .pick:hover {
    background: var(--hover);
  }
  .screen {
    position: relative;
    display: block;
    width: 56px;
    height: 36px;
    border-radius: 6px;
    background: var(--input-bg);
    box-shadow: inset 0 0 0 1px var(--border);
  }
  .pick.active .screen {
    box-shadow: 0 0 0 2px var(--ink);
  }
  .pick.active .meta {
    color: var(--fg);
  }
  /* Mini previews of where the bar and the pages sit. */
  .bar {
    position: absolute;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 2px;
    padding: 2px 0;
    border-radius: 3px;
    background: var(--muted);
  }
  .pick.active .bar,
  .pick.active .tabs i.on {
    background: var(--ink);
  }
  .bar i {
    width: 3px;
    height: 3px;
    border-radius: 50%;
    background: var(--input-bg);
  }
  .bar.left,
  .bar.right {
    top: 4px;
    width: 6px;
    height: 20px;
  }
  .bar.left {
    left: 4px;
  }
  .bar.right {
    right: 4px;
  }
  .bar.short {
    height: 12px;
  }
  .bar.top,
  .bar.bottom {
    left: 50%;
    translate: -50% 0;
    width: 22px;
    height: 6px;
  }
  .bar.top {
    top: 4px;
  }
  .bar.bottom {
    bottom: 4px;
  }
  .tabs {
    position: absolute;
    top: 4px;
    left: 50%;
    translate: -50% 0;
    display: flex;
    gap: 2px;
  }
  .tabs i {
    width: 8px;
    height: 5px;
    border-radius: 3px;
    background: var(--muted);
    opacity: 0.6;
  }
  .tabs i.on {
    opacity: 1;
  }
</style>

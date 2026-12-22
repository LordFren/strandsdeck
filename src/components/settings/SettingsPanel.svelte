<script lang="ts">
  import Icon from "../Icon.svelte";
  import Select from "../Select.svelte";
  import Appearance from "./Appearance.svelte";
  import General from "./General.svelte";
  import Backup from "./Backup.svelte";
  import Pages from "./Pages.svelte";
  import SearchEngines from "./SearchEngines.svelte";
  import { slidingIndicator } from "@/lib/indicator";
  import type { IconName } from "@/lib/icons.generated";
  import type { SettingsTab } from "@/lib/ui.svelte";
  import { t } from "@/lib/i18n.svelte";

  const TABS = [
    { id: "general", icon: "sliders", component: General },
    { id: "appearance", icon: "palette", component: Appearance },
    { id: "pages", icon: "pages", component: Pages },
    { id: "search", icon: "globe", component: SearchEngines },
    { id: "backup", icon: "archive", component: Backup },
  ] as const satisfies { id: SettingsTab; icon: IconName; component: unknown }[];

  let { initialTab = "general" }: { initialTab?: SettingsTab } = $props();
  // svelte-ignore state_referenced_locally
  let tab = $state<SettingsTab>(initialTab);
  const current = $derived(TABS.find((x) => x.id === tab) ?? TABS[0]!);
</script>

<div class="settings">
  <div class="panel">
    <!-- Narrow dialogs swap the sidebar for a dropdown (see the container query below). -->
    <div class="compact-nav">
      <Select
        value={tab}
        label={t("settings.sections")}
        options={TABS.map((x) => ({ value: x.id, label: t(`settings.tab.${x.id}`) }))}
        onchange={(v) => (tab = v)}
      />
    </div>
    <nav aria-label={t("settings.sections")} use:slidingIndicator={{ active: "button.active" }}>
      {#each TABS as item (item.id)}
        <button
          class="hf-in"
          class:active={tab === item.id}
          aria-current={tab === item.id ? "page" : undefined}
          onclick={() => (tab = item.id)}
        >
          <Icon name={item.icon} />
          {t(`settings.tab.${item.id}`)}
        </button>
      {/each}
    </nav>
    <section>
      {#key tab}
        <div class="content">
          <header>
            <h2>{t(`settings.tab.${current.id}`)}</h2>
            <p>{t(`settings.tab.${current.id}.blurb`)}</p>
          </header>
          <current.component />
        </div>
      {/key}
    </section>
  </div>
</div>

<style>
  .panel {
    display: flex;
    gap: 0;
    min-height: 100%;
  }
  nav {
    display: flex;
    flex-direction: column;
    gap: 2px;
    width: 190px;
    flex-shrink: 0;
    padding-right: 20px;
    /* Stays in view while a long section scrolls. */
    position: sticky;
    top: 0;
    align-self: flex-start;
  }
  nav button {
    display: flex;
    align-items: center;
    gap: 11px;
    height: 36px;
    padding: 0 12px;
    border: 0;
    border-radius: 10px;
    background: none;
    color: var(--muted);
    font-size: 15px;
    font-weight: 500;
    text-align: left;
    cursor: pointer;
    /* Its own fades; the hover frame's line and glow come from .hf (styles.css). */
    --t-own: background-color 0.15s var(--ease-out), color 0.15s var(--ease-out);
  }
  nav button:hover {
    background: var(--hover);
    color: var(--fg);
  }
  /* The active section's pill slides between them (lib/indicator.ts). */
  nav button {
    position: relative;
  }
  nav button.active,
  nav button.active:hover {
    background: transparent;
    color: var(--fg);
  }
  nav :global(.slide-ind) {
    border-radius: 10px;
    background: var(--input-bg);
    box-shadow: inset 0 0 0 1px var(--border);
  }
  nav button.active :global(svg) {
    color: var(--accent-text);
  }
  section {
    flex: 1;
    min-width: 0;
    padding-left: 28px;
    border-left: 1px solid var(--divider);
  }
  .content {
    animation: pop-in 0.2s var(--ease);
  }
  header {
    margin-bottom: 20px;
  }
  h2 {
    margin: 0;
    font-size: 22px;
    font-weight: 600;
    letter-spacing: -0.02em;
  }
  header p {
    margin: 4px 0 0;
    font-size: 15px;
    color: var(--muted);
  }
  /* The layout follows the dialog's own width (it can be resized), not the window's. Below 560px the
     190px sidebar + 28px gutter would leave the section under ~330px, so the sections become a dropdown. */
  .settings {
    container: settings / inline-size;
  }
  .compact-nav {
    display: none;
  }
  @container settings (max-width: 560px) {
    .panel {
      flex-direction: column;
      gap: 16px;
    }
    nav {
      display: none;
    }
    .compact-nav {
      display: block;
    }
    section {
      padding-left: 0;
      border-left: 0;
    }
  }
</style>

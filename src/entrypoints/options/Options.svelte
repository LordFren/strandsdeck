<script lang="ts">
  import { onMount } from "svelte";
  import SettingsPanel from "@/components/settings/SettingsPanel.svelte";
  import { store } from "@/lib/dashboard.svelte";
  import { startShine } from "@/lib/shine";
  import { applyTheme } from "@/lib/theme";
  import { i18n, t } from "@/lib/i18n.svelte";

  onMount(() => {
    void store.start();
    startShine();
  });
  $effect(() => {
    if (store.dashboard) applyTheme(store.dashboard.theme);
  });
  $effect(() => {
    if (store.dashboard) i18n.set(store.dashboard.language);
  });
  $effect(() => {
    document.documentElement.lang = i18n.locale;
  });
</script>

<main>
  <h1>{t("options.title")}</h1>
  {#if store.dashboard}
    <div class="card"><SettingsPanel /></div>
  {/if}
</main>

<style>
  main {
    max-width: 960px;
    margin: 40px auto;
    padding: 0 16px;
  }
  h1 {
    font-size: 22px;
  }
  .card {
    padding: 20px;
  }
</style>

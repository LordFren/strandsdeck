<script lang="ts">
  import type { ClockSettings } from "./schema";
  import { t } from "@/lib/i18n.svelte";

  let { settings = $bindable() }: { settings: ClockSettings } = $props();
  const zones = Intl.supportedValuesOf?.("timeZone") ?? [];
</script>

<label class="field">
  <span>{t("clock.label")}</span>
  <input class="input" placeholder={t("clock.labelPlaceholder")} bind:value={settings.label} />
</label>
<label class="field">
  <span>{t("clock.timeZone")}</span>
  <input class="input" list="tz-list" placeholder={t("clock.localTime")} bind:value={settings.timeZone} />
  <datalist id="tz-list">
    {#each zones as z (z)}<option value={z}></option>{/each}
  </datalist>
</label>
<label class="check"><input type="checkbox" bind:checked={settings.hour12} /> {t("clock.hour12")}</label>
<label class="check"><input type="checkbox" bind:checked={settings.showSeconds} /> {t("clock.showSeconds")}</label>
<label class="check"><input type="checkbox" bind:checked={settings.showDate} /> {t("clock.showDate")}</label>
<label class="check"><input type="checkbox" bind:checked={settings.greeting} /> {t("clock.showGreeting")}</label>
{#if settings.greeting}
  <label class="field">
    <span>{t("clock.yourName")}</span>
    <input class="input" bind:value={settings.name} />
  </label>
{/if}

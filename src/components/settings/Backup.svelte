<script lang="ts">
  import { localizedDefault, store } from "@/lib/dashboard.svelte";
  import { siteIcons } from "@/lib/site-icons.svelte";
  import { t } from "@/lib/i18n.svelte";
  import { downloadJson } from "@/lib/util";

  let message = $state<{ ok: boolean; text: string } | null>(null);
  let fileInput: HTMLInputElement;

  function exportJson() {
    const date = new Date().toISOString().slice(0, 10);
    downloadJson(`strandsdeck-${date}.json`, $state.snapshot(store.dashboard));
  }

  async function importJson(e: Event & { currentTarget: HTMLInputElement }) {
    const file = e.currentTarget.files?.[0];
    e.currentTarget.value = "";
    if (!file) return;
    try {
      let ok = false;
      const data: unknown = JSON.parse(await file.text());
      siteIcons.withOffer(() => (ok = store.replace(data)));
      message = ok ? { ok: true, text: t("backup.imported") } : { ok: false, text: t("backup.invalid") };
    } catch {
      message = { ok: false, text: t("backup.notJson") };
    }
  }

  function reset() {
    if (!confirm(t("backup.resetConfirm"))) return;
    store.replace({ ...localizedDefault(), language: store.dashboard!.language }); // keep the chosen language
    message = { ok: true, text: t("backup.resetDone") };
  }
</script>

<p class="intro">{t("backup.intro")}</p>
<div class="row">
  <button class="btn" onclick={exportJson}>{t("backup.export")}</button>
  <!-- A real button, so Tab reaches it; the file input itself stays out of sight and out of the tab order. -->
  <button class="btn" onclick={() => fileInput.click()}>{t("backup.import")}</button>
  <input bind:this={fileInput} type="file" accept="application/json,.json" onchange={importJson} hidden tabindex="-1" />
  <span class="grow"></span>
  <button class="btn danger" onclick={reset}>{t("backup.reset")}</button>
</div>
{#if message}<p class:error={!message.ok}>{message.text}</p>{/if}

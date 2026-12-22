<script lang="ts">
  import { findWidget, type WidgetInstance } from "@/lib/schema";
  import { store } from "@/lib/dashboard.svelte";
  import { getWidget, parseSettings, widgetName, widgetTitle } from "@/widgets/registry";
  import Modal from "./Modal.svelte";
  import { siteIcons } from "@/lib/site-icons.svelte";
  import { t } from "@/lib/i18n.svelte";

  let { instance, pageId, onclose }: { instance: WidgetInstance; pageId: string; onclose: () => void } = $props();

  // The dialog edits a snapshot of the widget taken when it opens.
  // svelte-ignore state_referenced_locally
  const initial = $state.snapshot(instance);
  const def = getWidget(initial.type);
  let title = $state(widgetTitle(def, initial.title));
  let frameless = $state(initial.frameless ?? false);
  let draft = $state(def ? structuredClone(parseSettings(def, initial.settings)) : {});

  function save() {
    const settings = def ? parseSettings(def, $state.snapshot(draft)) : initial.settings;
    siteIcons.withOffer(() =>
      store.update((d) => {
        const w = findWidget(d, pageId, initial.id);
        if (!w) return;
        // A widget with its own header is named after its type by default (in the current language); "" hides it.
        const own = title.trim();
        w.title = def?.ownHeader ? (own === widgetName(def) ? undefined : own) : own || undefined;
        w.frameless = frameless || undefined;
        w.settings = settings;
      }),
    );
    onclose();
  }
</script>

<Modal icon={def?.icon} title={t("widget.settingsTitle", { name: def ? widgetName(def) : initial.type })} {onclose}>
  <div class="row">
    <label class="field grow">
      <span>{t("common.title")}</span>
      <input class="input" placeholder={t("widget.noTitle")} bind:value={title} />
    </label>
  </div>
  <label class="check"><input type="checkbox" bind:checked={frameless} /> {t("widget.frameless")}</label>
  {#if def?.settingsComponent}
    <hr />
    <def.settingsComponent bind:settings={draft} />
  {/if}

  {#snippet footer()}
    <button class="btn" onclick={onclose}>{t("common.cancel")}</button>
    <button class="btn primary" onclick={save}>{t("common.save")}</button>
  {/snippet}
</Modal>

<style>
  hr {
    border: 0;
    border-top: 1px solid var(--border);
    margin: 14px 0 16px;
  }
</style>

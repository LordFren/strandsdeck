<script lang="ts">
  import { findPage, newId } from "@/lib/schema";
  import { store } from "@/lib/dashboard.svelte";
  import { widgetDescription, widgetName, widgets } from "@/widgets/registry";
  import type { WidgetDefinition } from "@/widgets/types";
  import Modal from "./Modal.svelte";
  import Icon from "./Icon.svelte";
  import { t } from "@/lib/i18n.svelte";

  let { pageId, columns, onclose, onadded }: { pageId: string; columns: number; onclose: () => void; onadded: (id: string) => void } =
    $props();

  function add(def: WidgetDefinition) {
    const id = newId("w");
    store.update((d) => {
      const page = findPage(d, pageId);
      if (!page) return;
      const bottom = page.widgets.reduce((m, w) => Math.max(m, w.y + w.h), 0);
      const w = Math.min(def.defaultSize.w, columns);
      page.widgets.push({
        id,
        type: def.type,
        x: 0,
        y: bottom,
        w,
        h: def.defaultSize.h,
        settings: def.settingsSchema.parse({}) as Record<string, unknown>,
      });
    });
    onclose();
    if (def.settingsComponent) onadded(id);
  }
</script>

<Modal title={t("widgets.addTitle")} {onclose} width={720}>
  <div class="grid">
    {#each widgets as def (def.type)}
      <button class="hf option card" onclick={() => add(def)}>
        <span class="icon"><Icon name={def.icon} size={24} /></span>
        <span class="text">
          <strong>{widgetName(def)}</strong>
          <span class="muted">{widgetDescription(def)}</span>
        </span>
      </button>
    {/each}
  </div>
</Modal>

<style>
  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
    gap: 10px;
  }
  .option {
    display: flex;
    gap: 12px;
    padding: 14px;
    text-align: left;
    cursor: pointer;
  }
  .option:hover {
    border-color: var(--hf-color);
  }
  .icon {
    display: grid;
    place-items: center;
    flex-shrink: 0;
    width: 44px;
    height: 44px;
    border-radius: 14px;
    background: var(--input-bg);
    color: var(--fg);
  }
  .text {
    display: flex;
    flex-direction: column;
    gap: 4px;
    font-size: 15px;
  }
</style>

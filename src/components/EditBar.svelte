<script lang="ts">
  import { findPage, type Page } from "@/lib/schema";
  import { store } from "@/lib/dashboard.svelte";
  import { slidingIndicator } from "@/lib/indicator";
  import { fitsIn, isCustom, resetLayout, SIZES, type LayoutSize } from "@/lib/layouts";
  import { toasts } from "@/lib/toast.svelte";
  import { ui } from "@/lib/ui.svelte";
  import { t } from "@/lib/i18n.svelte";
  import Icon from "./Icon.svelte";
  import type { BarPosition } from "./Rail.svelte";

  let {
    page,
    size,
    room,
    barPos,
    belowTabs,
  }: {
    page: Page;
    size: LayoutSize;
    /** The size this window has room for; wider ones can't be previewed. */
    room: LayoutSize;
    barPos: BarPosition;
    belowTabs: boolean;
  } = $props();

  function backToAutomatic() {
    const id = page.id;
    const which = size;
    const before = $state.snapshot(page.layouts);
    store.update((d) => {
      const p = findPage(d, id);
      if (p) resetLayout(p, which);
    });
    toasts.show(t("edit.resetDone"), {
      label: t("toast.undo"),
      run: () =>
        store.update((d) => {
          const p = findPage(d, id);
          if (p) p.layouts = before;
        }),
    });
  }
</script>

<div class="edit-bar glass pos-{barPos}" class:below-tabs={belowTabs}>
  <span class="meta">{t("edit.banner")}</span>
  <div class="sizes" role="group" aria-label={t("edit.sizes")} use:slidingIndicator={{ active: "button.on" }}>
    {#each SIZES as s (s)}
      {@const name = t(`edit.size.${s as "wide"}`)}
      <button
        class="hf-in"
        class:on={s === size}
        aria-pressed={s === size}
        aria-label={name}
        aria-disabled={!fitsIn(s, room)}
        title={fitsIn(s, room) ? name : `${name}: ${t("edit.sizeTooWide")}`}
        onclick={() => fitsIn(s, room) && (ui.previewSize = s)}
      >
        <Icon name={`size-${s as "wide"}`} /><span class="label">{name}</span>
      </button>
    {/each}
  </div>
  {#if isCustom(page, size)}
    <button class="btn sm" title={t("edit.reset")} aria-label={t("edit.reset")} onclick={backToAutomatic}>
      <Icon name="reset" /><span class="label">{t("edit.reset")}</span>
    </button>
  {/if}
  <button class="btn sm" aria-label={t("action.addWidget")} onclick={() => (ui.addWidgetOpen = true)}>
    <Icon name="plus" /><span class="label">{t("edit.widget")}</span>
  </button>
  <button class="btn sm primary" onclick={() => (ui.editing = false)}>{t("common.done")}</button>
</div>

<style>
  /* Edit mode bar */
  .edit-bar {
    --hf-offset: 2px;
    position: fixed;
    top: 16px;
    right: 16px;
    z-index: 5;
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 5px 5px 5px 16px;
    border-radius: 999px;
    animation: pop-in 0.2s var(--ease);
  }
  .edit-bar.pos-right {
    right: 88px;
  }
  .edit-bar.pos-top {
    top: 84px;
  }
  .edit-bar .meta {
    color: var(--fg);
    margin-right: 6px;
  }
  .edit-bar .btn:not(.primary) {
    background: rgb(var(--card-rgb) / 0.85);
  }

  .edit-bar .btn {
    gap: 6px;
  }
  .sizes {
    display: flex;
    gap: 2px;
    border-radius: 999px;
    background: rgb(var(--card-rgb) / 0.85);
  }
  .sizes button {
    position: relative;
    display: flex;
    align-items: center;
    gap: 6px;
    height: 32px;
    padding: 0 12px 0 10px;
    border: 0;
    border-radius: 999px;
    background: none;
    font-size: 15px;
    cursor: pointer;
  }
  .sizes button[aria-disabled="true"] {
    opacity: 0.4;
    cursor: not-allowed;
  }
  .sizes :global(.slide-ind) {
    border-radius: 999px;
    background: color-mix(in srgb, var(--hf-color) 28%, transparent);
  }
  /* Less room: icons (each with a tooltip), and below that no heading. */
  @media (max-width: 1100px) {
    .edit-bar .label {
      display: none;
    }
    .edit-bar .sizes button {
      padding: 0 9px;
    }
  }
  @media (max-width: 800px) {
    .edit-bar {
      padding-left: 5px;
    }
    .edit-bar .meta {
      display: none;
    }
  }
  .edit-bar.below-tabs {
    top: 80px;
  }
  .edit-bar.below-tabs.pos-top {
    top: 148px;
  }
</style>

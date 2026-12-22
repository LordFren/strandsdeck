<script lang="ts">
  import type { MenuItem } from "@/lib/ui.svelte";
  import Icon from "./Icon.svelte";
  import { popOut } from "@/lib/motion";
  import { atPoint, menuKey, placePopover } from "@/lib/popover";

  let { x, y, items, onclose }: { x: number; y: number; items: MenuItem[]; onclose: () => void } = $props();

  let menu = $state<HTMLDivElement>();
  /** Where focus was when the menu opened: it goes back there when the menu is left by keyboard or an item runs. */
  const opener = document.activeElement instanceof HTMLElement && document.activeElement !== document.body ? document.activeElement : null;
  const giveBack = () => opener?.isConnected && opener.focus({ preventScroll: true });

  // Open in the top layer at the pointer, flipped to stay on screen.
  $effect(() => {
    if (!menu) return;
    menu.showPopover();
    placePopover(menu, atPoint(x, y), { gap: 0, margin: 4 });
    menu.querySelector<HTMLButtonElement>("button")?.focus();
  });

  function run(item: MenuItem) {
    onclose();
    // First, so a dialog the item opens returns focus to the opener when it closes.
    giveBack();
    item.run();
  }

  // A manual popover: "auto" would light-dismiss on the mouse-up of the very right-click that opened it.
  function onpointerdown(e: PointerEvent) {
    if (menu && !menu.contains(e.target as Node)) onclose();
  }

  function onkeydown(e: KeyboardEvent) {
    // Escape and Tab leave the menu: back to where it was opened (a menu is not a stop of its own).
    if (e.key === "Escape" || e.key === "Tab") {
      e.preventDefault();
      onclose();
      giveBack();
      return;
    }
    menuKey(e, [...(menu?.querySelectorAll("button") ?? [])]);
  }
</script>

<svelte:window {onpointerdown} onblur={onclose} onresize={onclose} onwheel={onclose} />

<div class="ctx" popover="manual" role="menu" tabindex="-1" bind:this={menu} {onkeydown} out:popOut|global={{ duration: 110 }}>
  {#each items as item, i (i)}
    {#if item.divider}<hr />{/if}
    <button role="menuitem" class="hf-in" class:danger={item.danger} onclick={() => run(item)}>
      <span class="icon">
        {#if item.icon}<Icon name={item.icon} />{/if}
      </span>
      {item.label}
    </button>
  {/each}
</div>

<style>
  .ctx {
    position: fixed;
    inset: auto;
    margin: 0;
    min-width: 220px;
    padding: 6px;
    border: 1px solid var(--glass-border);
    border-radius: 16px;
    background: rgb(var(--card-rgb) / 0.82);
    backdrop-filter: blur(24px) saturate(1.6);
    color: var(--fg);
    box-shadow: var(--glass-highlight), var(--shadow-lg);
    text-shadow: none;
    animation: pop-in 0.14s var(--ease);
  }
  button {
    display: flex;
    align-items: center;
    gap: 10px;
    width: 100%;
    height: 34px;
    padding: 0 10px;
    border: 0;
    border-radius: 10px;
    background: none;
    text-align: left;
    font-size: 15px;
    cursor: pointer;
  }
  button:hover,
  button:focus-visible {
    background: var(--hover);
  }
  .danger {
    color: var(--danger);
  }
  .danger:hover,
  .danger:focus-visible {
    background: color-mix(in srgb, var(--danger) 12%, transparent);
  }
  .icon {
    display: flex;
    width: 16px;
    color: var(--muted);
  }
  button:hover .icon,
  button:focus-visible .icon {
    color: var(--fg);
  }
  .danger .icon,
  .danger:hover .icon {
    color: inherit;
  }
  hr {
    border: 0;
    border-top: 1px solid var(--divider);
    margin: 5px 8px;
  }
</style>

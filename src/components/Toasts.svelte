<script lang="ts">
  import { flip } from "svelte/animate";
  import { toasts } from "@/lib/toast.svelte";
  import { popOut } from "@/lib/motion";
</script>

<div class="toasts" aria-live="polite">
  {#each toasts.items as t (t.id)}
    <div class="toast" out:popOut={{ duration: 160, y: 8 }} animate:flip={{ duration: 200 }}>
      <span>{t.message}</span>
      {#if t.action}
        <button
          class="hf-in"
          onclick={() => {
            t.action!.run();
            toasts.dismiss(t.id);
          }}
        >
          {t.action.label}
        </button>
      {/if}
    </div>
  {/each}
</div>

<style>
  .toasts {
    position: fixed;
    left: 50%;
    bottom: 24px;
    transform: translateX(-50%);
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
    z-index: 20;
    pointer-events: none;
  }
  .toast {
    display: flex;
    align-items: center;
    gap: 14px;
    min-height: 44px;
    padding: 6px 6px 6px 18px;
    border-radius: 999px;
    background: var(--ink);
    color: var(--ink-fg);
    box-shadow: var(--shadow-lg);
    font-size: 15px;
    font-weight: 500;
    pointer-events: auto;
    animation: pop-in 0.2s var(--ease);
  }
  .toast:not(:has(button)) {
    padding-right: 18px;
  }
  button {
    height: 32px;
    padding: 0 14px;
    border: 0;
    border-radius: 999px;
    background: color-mix(in srgb, var(--ink-fg) 14%, transparent);
    color: inherit;
    font-weight: 600;
    cursor: pointer;
  }
  button:hover {
    background: color-mix(in srgb, var(--ink-fg) 22%, transparent);
  }
</style>

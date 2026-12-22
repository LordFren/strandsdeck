<script lang="ts">
  import type { Snippet } from "svelte";
  import Icon, { type IconName } from "./Icon.svelte";
  import { t } from "@/lib/i18n.svelte";
  import { leanToward } from "@/lib/lean";
  import { popOut } from "@/lib/motion";

  let {
    title,
    icon,
    onclose,
    children,
    footer,
    width = 620,
    height,
    resizable = false,
    id,
  }: {
    title: string;
    icon?: IconName;
    onclose: () => void;
    children: Snippet;
    footer?: Snippet;
    width?: number;
    /** Fixed height, so the dialog doesn't jump as its content changes. Omit to fit the content. */
    height?: number;
    /** Show a corner grip to resize the dialog. */
    resizable?: boolean;
    /** Remembers a user-resized size under this key. */
    id?: string;
  } = $props();

  const MIN_W = 480;
  const MIN_H = 360;
  const key = $derived(id ? `strandsdeck.modal.${id}` : "");

  function saved(): { w: number; h: number } | null {
    if (!id) return null;
    try {
      const v = JSON.parse(localStorage.getItem(`strandsdeck.modal.${id}`) ?? "null");
      return v && typeof v.w === "number" && typeof v.h === "number" ? v : null;
    } catch {
      return null;
    }
  }

  // svelte-ignore state_referenced_locally
  const initial = saved();
  // svelte-ignore state_referenced_locally
  let w = $state(initial?.w ?? width);
  // svelte-ignore state_referenced_locally
  let h = $state<number | undefined>(initial?.h ?? height);

  let dialog = $state<HTMLDialogElement>();
  let drag: { x: number; y: number; w: number; h: number } | null = null;
  let justResized = false;
  // The pointer is hidden over the corner; the outer arc stands in for it while hovering or dragging.
  let hoverCorner = $state(false);
  let dragging = $state(false);
  const cornerActive = $derived(hoverCorner || dragging);
  /** Offset of the resize arc, which follows the pointer a little. */
  let lean = $state({ x: 0, y: 0 });

  function trackCorner(e: PointerEvent) {
    if (drag) return;
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    lean = leanToward(e.clientX, e.clientY, r.left + r.width / 2, r.top + r.height / 2);
  }

  function leaveCorner() {
    hoverCorner = false;
    lean = { x: 0, y: 0 };
  }

  function open(node: HTMLDialogElement) {
    // Focus goes back to what opened the dialog when it goes away (it is removed, not close()d, so the
    // browser wouldn't do it), unless something else took focus meanwhile.
    const opener =
      document.activeElement instanceof HTMLElement && document.activeElement !== document.body ? document.activeElement : null;
    node.showModal();
    // The browser focuses the first control, the header's Close button: start on the content instead
    // (a field or option the dialog is for), unless something in it asked for focus itself.
    if (document.activeElement === node.querySelector("header button")) {
      const first = [
        ...node.querySelectorAll<HTMLElement>(".body :is(button, a[href], input, select, textarea, [tabindex]), footer :is(button, input)"),
      ].find((el) => el.tabIndex >= 0 && !el.matches(":disabled") && !el.closest("[inert], [hidden], [popover]") && el.checkVisibility());
      first?.focus({ preventScroll: true });
    }
    return {
      destroy() {
        const at = document.activeElement;
        if (opener?.isConnected && !opener.closest("[inert]") && (!at || at === document.body || node.contains(at)))
          opener.focus({ preventScroll: true });
      },
    };
  }

  function startResize(e: PointerEvent) {
    if (!dialog || e.button !== 0) return;
    e.preventDefault();
    const r = dialog.getBoundingClientRect();
    drag = { x: e.clientX, y: e.clientY, w: r.width, h: r.height };
    dragging = true;
    lean = { x: 0, y: 0 };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }

  function moveResize(e: PointerEvent) {
    if (!drag) return trackCorner(e);
    // The dialog stays centred, so it grows on both sides: double the delta to keep the grip under the cursor.
    w = Math.round(Math.min(innerWidth - 32, Math.max(MIN_W, drag.w + (e.clientX - drag.x) * 2)));
    h = Math.round(Math.min(innerHeight - 48, Math.max(MIN_H, drag.h + (e.clientY - drag.y) * 2)));
  }

  function endResize() {
    if (!drag) return;
    drag = null;
    dragging = false;
    justResized = true;
    setTimeout(() => (justResized = false));
    if (key && h) {
      try {
        localStorage.setItem(key, JSON.stringify({ w, h }));
      } catch {
        /* private window */
      }
    }
  }

  function resetSize() {
    w = width;
    h = height;
    if (key)
      try {
        localStorage.removeItem(key);
      } catch {
        /* private window */
      }
  }

  /**
   * Tab stays in the dialog: from the last control back to the first, and Shift+Tab the other way
   * (a modal <dialog> would otherwise hand focus to the browser's own toolbar, or drop it).
   */
  function trapTab(e: KeyboardEvent) {
    if (e.key !== "Tab" || !dialog || e.defaultPrevented) return;
    // A menu or picker opened from the dialog handles its own keys.
    if ((e.target as HTMLElement).closest("[popover]")) return;
    const stops = [...dialog.querySelectorAll<HTMLElement>("button, a[href], input, select, textarea, summary, [tabindex]")].filter(
      (el) =>
        el.tabIndex >= 0 &&
        !el.matches(":disabled") &&
        !el.closest("[inert], [hidden], [popover]:not(:popover-open)") &&
        el.checkVisibility({ visibilityProperty: true }),
    );
    if (!stops.length) return;
    const first = stops[0]!,
      last = stops.at(-1)!;
    const at = document.activeElement;
    if (e.shiftKey ? at === first || !dialog.contains(at) : at === last) {
      e.preventDefault();
      (e.shiftKey ? last : first).focus();
    }
  }
</script>

<dialog
  use:open
  out:popOut|global
  bind:this={dialog}
  class:fixed={!!h}
  class:resizable
  class:corner-active={cornerActive}
  class:corner-tracking={hoverCorner && !dragging}
  style:width="min({w}px, calc(100vw - 32px))"
  style:height={h ? `min(${h}px, calc(100vh - 48px))` : undefined}
  oncancel={(e) => {
    e.preventDefault();
    onclose();
  }}
  onkeydown={trapTab}
  onclick={(e) => e.target === e.currentTarget && !justResized && onclose()}
>
  <header>
    <h2>
      {#if icon}<Icon name={icon} size={22} />{/if}{title}
    </h2>
    <button class="btn icon" onclick={onclose} aria-label={t("common.close")}><Icon name="close" /></button>
  </header>
  <div class="body"><div class="scroll">{@render children()}</div></div>
  {#if footer}<footer>{@render footer()}</footer>{/if}
  {#if resizable}
    <!-- Resize grip -->
    <svg class="grip-arcs" width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
      <path d="M11.6 3.1A12 12 0 0 1 3.1 11.6M6.8 1.8A7 7 0 0 1 1.8 6.8" />
    </svg>
    <!-- Shown instead of the pointer while hovering or dragging the corner. -->
    <svg class="corner-arc" style:translate="{lean.x}px {lean.y}px" width="36" height="36" viewBox="0 0 36 36" aria-hidden="true">
      <path d="M32.1 2.8A32.25 32.25 0 0 1 2.8 32.1" />
    </svg>
    <span
      class="grip"
      role="separator"
      aria-label={t("modal.resize")}
      title={t("modal.resizeTip")}
      onpointerenter={() => (hoverCorner = true)}
      onpointerleave={leaveCorner}
      onpointerdown={startResize}
      onpointermove={moveResize}
      onpointerup={endResize}
      onpointercancel={endResize}
      ondblclick={resetSize}
    ></span>
  {/if}
</dialog>

<style>
  /* Frosted tray, with the content on a solid sheet inside it. */
  dialog {
    padding: 6px;
    border: 1px solid var(--glass-border);
    border-radius: 28px;
    background: rgb(var(--card-rgb) / 0.62);
    backdrop-filter: blur(32px) saturate(1.6);
    color: var(--fg);
    box-shadow: var(--glass-highlight), var(--shadow-lg);
    max-height: calc(100vh - 48px);
    display: flex;
    flex-direction: column;
  }
  dialog[open] {
    animation: pop-in 0.22s var(--ease);
  }
  dialog::backdrop {
    background: rgb(0 0 0 / 0.32);
    backdrop-filter: blur(6px);
    animation: fade-in 0.2s;
    /* Fades out with the dialog (popOut sets --out while it leaves). */
    opacity: var(--out, 1);
  }
  header {
    display: flex;
    align-items: center;
    /* The close button (radius 18) sits 10px from the 28px corner: concentric. */
    padding: 3px 3px 17px 18px;
  }
  h2 {
    flex: 1;
    display: flex;
    align-items: center;
    gap: 10px;
    margin: 0;
    font-size: 17px;
    font-weight: 600;
    letter-spacing: -0.015em;
  }
  header .btn {
    background: rgb(var(--card-rgb) / 0.7);
  }
  /* The rounded sheet stays put; an inner area scrolls, inset so the scrollbar clears the corners. */
  .body {
    display: flex;
    flex-direction: column;
    min-height: 0;
    padding: 8px 4px 8px 0;
    overflow: hidden;
    /* 28px sheet − 7px gap (6px padding + 1px border). */
    border-radius: 21px;
    background: rgb(var(--card-rgb));
    box-shadow:
      0 0 0 1px var(--border),
      0 1px 3px rgb(0 0 0 / 0.06);
  }
  .scroll {
    flex: 1;
    min-height: 0;
    /* Content starts the sheet's own radius (21px) in from every edge, so cards in its corners never fight the curve. */
    padding: 13px 17px 13px 21px;
    overflow: auto;
  }
  /* Stop the scrollbar short of the corner grip. */
  .resizable .scroll::-webkit-scrollbar-track {
    margin-bottom: 18px;
  }
  /* Fixed-size dialog: the sheet takes the space left between header and footer. */
  dialog.fixed .body {
    flex: 1;
  }
  /* Resize corner */
  /* The browser's dialog:modal style clips overflow. Unclip it, so the resize arc and the hover glow of
     buttons near the edge can draw past it; the inner sheet (.body) still clips its own content. */
  dialog {
    overflow: visible;
  }
  /* Hit area for resizing. Reaches outside the dialog, to cover the arc. */
  .grip {
    position: absolute;
    right: -21px;
    bottom: -21px;
    width: 56px;
    height: 56px;
    border-radius: 50%;
    cursor: none;
    touch-action: none;
    z-index: 2;
  }
  .grip-arcs {
    position: absolute;
    right: 11px;
    bottom: 11px;
    fill: none;
    stroke: var(--fg);
    stroke-width: 1.8;
    stroke-linecap: round;
    opacity: 0.5;
    pointer-events: none;
    z-index: 1;
    transition: opacity 0.15s;
  }
  /* Same centre as the dialog's 28px corner, 6px further out. White in both themes, because it's drawn on the dimmed backdrop. */
  .corner-arc {
    position: absolute;
    right: -9px;
    bottom: -9px;
    fill: none;
    stroke: rgb(255 255 255 / 0.9);
    stroke-width: 3.5;
    stroke-linecap: round;
    pointer-events: none;
    opacity: 0;
    scale: 0.85;
    transform-origin: 0 0;
    filter: drop-shadow(0 1px 3px rgb(0 0 0 / 0.45));
    transition:
      opacity 0.28s,
      scale 0.2s var(--ease),
      translate 0.42s cubic-bezier(0.3, 1.6, 0.5, 1);
  }
  .corner-tracking .corner-arc {
    transition:
      opacity 0.15s,
      scale 0.2s var(--ease),
      translate 0.09s ease-out;
  }
  .corner-active .corner-arc {
    opacity: 1;
    scale: 1;
  }
  .corner-active .grip-arcs {
    opacity: 0;
  }
  footer {
    display: flex;
    justify-content: flex-end;
    gap: 8px;
    /* Buttons (radius 17) end 11px from the 28px corner: concentric. */
    padding: 10px 4px 4px;
  }
  footer :global(.btn:not(.primary):not(.accent)) {
    background: rgb(var(--card-rgb) / 0.7);
  }
</style>

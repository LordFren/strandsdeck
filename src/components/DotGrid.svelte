<script lang="ts">
  import type { Box } from "@/lib/layouts";

  let {
    columns,
    rowHeight,
    show,
    active,
  }: {
    columns: number;
    rowHeight: number;
    show: boolean;
    /** The widget being dragged or resized, and the cells it would land on. */
    active: { el: HTMLElement; target: Box } | null;
  } = $props();

  /** Padding, so the dots on the edges aren't cut off. */
  const PAD = 8;
  /** How far beyond the widget the dots still light up. */
  const REACH = 90;

  const id = $props.id();
  let node: HTMLDivElement;
  let width = $state(0);
  const cell = $derived(width / columns);

  /** Mask for the lit dots around the widget. Kept after a drop, so they fade out in place. */
  const light = $derived.by(() => {
    if (!active) return null;
    const o = node.getBoundingClientRect();
    const r = active.el.getBoundingClientRect();
    const x = r.left - o.left + PAD,
      y = r.top - o.top + PAD;
    const band = (dir: string, from: number, to: number) =>
      `linear-gradient(${dir}, transparent ${from - REACH}px, #000 ${from}px, #000 ${to}px, transparent ${to + REACH}px)`;
    return `${band("to right", x, x + r.width)}, ${band("to bottom", y, y + r.height)}`;
  });
  let mask = $state("");
  $effect(() => {
    if (light) mask = light;
  });
</script>

<!-- One dot at every crossing of a column line and a row line. -->
<div class="dots" class:show class:active={!!active} bind:this={node} bind:clientWidth={width} aria-hidden="true">
  {#if width}
    {#each ["rest", "lit"] as layer (layer)}
      <svg class={layer} style:mask-image={layer === "lit" ? mask : undefined}>
        <!-- Lines run through the pattern cells' centres, so no dot is cut by a cell's edge. -->
        <pattern id="{id}-{layer}" patternUnits="userSpaceOnUse" x={PAD - cell / 2} y={PAD - rowHeight / 2} width={cell} height={rowHeight}>
          <circle cx={cell / 2} cy={rowHeight / 2} r={layer === "lit" ? 2.25 : 1.5} />
        </pattern>
        <rect width="100%" height="100%" fill="url(#{id}-{layer})" />
      </svg>
    {/each}
    {#if active}
      {@const b = active.target}
      <div
        class="target"
        style:left="{b.x * cell + 6}px"
        style:top="{b.y * rowHeight + 6}px"
        style:width="{b.w * cell - 12}px"
        style:height="{b.h * rowHeight - 12}px"
      ></div>
    {/if}
  {/if}
</div>

<style>
  .dots {
    position: absolute;
    inset: 0;
    pointer-events: none;
    opacity: 0;
    visibility: hidden;
    transition:
      opacity 0.25s var(--ease-out),
      visibility 0s 0.25s;
  }
  .dots.show {
    opacity: 1;
    visibility: visible;
    transition: opacity 0.25s var(--ease-out);
  }
  svg {
    position: absolute;
    /* PAD */
    inset: -8px;
    width: calc(100% + 16px);
    height: calc(100% + 16px);
  }
  /* The outline keeps dots visible where the wallpaper matches their colour. */
  .rest circle {
    fill: color-mix(in srgb, var(--on-bg) 55%, transparent);
    stroke: color-mix(in srgb, var(--on-bg-edge) 60%, transparent);
    stroke-width: 1;
  }
  .lit circle {
    fill: var(--hf-color);
  }
  .lit {
    mask-composite: intersect;
    opacity: 0;
    transition: opacity 0.3s var(--ease-out);
  }
  .active .lit {
    opacity: 1;
    transition-duration: 0.12s;
  }
  .target {
    position: absolute;
    box-sizing: border-box;
    border: 2px dashed var(--hf-color);
    border-radius: var(--radius);
    background: color-mix(in srgb, var(--hf-color) 12%, transparent);
  }
  @media (prefers-reduced-motion: reduce) {
    .dots,
    .dots.show,
    .lit {
      transition: none;
    }
  }
</style>

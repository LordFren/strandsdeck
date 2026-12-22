<script lang="ts">
  import { untrack, type Snippet } from "svelte";
  import Icon from "./Icon.svelte";
  import { hsvToRgb, parseColour, rgbToHsv, toHex, type RGB } from "@/lib/colour";
  import { placePopover } from "@/lib/popover";
  import { t } from "@/lib/i18n.svelte";

  /**
   * Our own colour picker (the browser's native one can't be styled). The caller draws the trigger,
   * so its own styles apply: `{#snippet trigger(toggle)}<button onclick={toggle}>…{/snippet}`.
   * `onchange` fires live while dragging, coalesced to one call per frame.
   */
  let { value, onchange, trigger }: { value: string; onchange: (hex: string) => void; trigger: Snippet<[(e: MouseEvent) => void]> } =
    $props();

  // Hue/saturation are kept separately so they survive passing through black, white or grey.
  let h = $state(0);
  let s = $state(0);
  let v = $state(0);
  let hexDraft = $state("");
  let open = $state(false);
  let pop = $state<HTMLDivElement>();
  let anchor: HTMLElement | null = null;

  const rgb = $derived(hsvToRgb(h, s, v).map(Math.round) as RGB);
  const hex = $derived(toHex(rgb));
  const hasEyeDropper = typeof window !== "undefined" && "EyeDropper" in window;

  /** Last colour we reported; when it comes back as `value` it isn't an outside change. */
  let lastEmitted = "";

  function adopt(input: string) {
    const c = parseColour(input);
    if (!c || toHex(c) === hex) return; // already showing it; keep hue/saturation as they are
    [h, s, v] = rgbToHsv(c);
  }

  // Follow outside changes (another control or tab), but not our own updates echoing back mid-drag.
  $effect(() => {
    const incoming = value.toLowerCase();
    untrack(() => {
      if (incoming !== lastEmitted) adopt(incoming);
    });
  });
  $effect(() => {
    hexDraft = hex.toUpperCase();
  });

  let frame = 0;
  function emit() {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      if (hex !== value.toLowerCase()) {
        lastEmitted = hex;
        onchange(hex);
      }
    });
  }

  function toggle(e: MouseEvent) {
    anchor = e.currentTarget as HTMLElement;
    if (open) pop?.hidePopover();
    else {
      adopt(value);
      pop?.showPopover();
    }
  }

  function ontoggle(e: ToggleEvent) {
    open = e.newState === "open";
    if (open) {
      if (pop && anchor) placePopover(pop, anchor.getBoundingClientRect(), { align: "center", gap: 8 });
      // Opened from the keyboard: straight into the picker (its colour field), like a menu.
      if (anchor?.matches(":focus-visible")) pop?.querySelector<HTMLElement>("[tabindex='0'], button, input")?.focus();
    } else if (pop?.contains(document.activeElement)) {
      anchor?.focus(); // closed with focus inside: back to the swatch that opened it
    }
  }

  // Saturation/value square and hue slider (pointer + keyboard)

  function dragOn(node: HTMLElement, apply: (fx: number, fy: number) => void) {
    const at = (e: PointerEvent) => {
      const r = node.getBoundingClientRect();
      apply(Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)));
      emit();
    };
    const down = (e: PointerEvent) => {
      if (e.button !== 0) return;
      node.setPointerCapture(e.pointerId);
      node.focus();
      at(e);
    };
    const move = (e: PointerEvent) => {
      if (node.hasPointerCapture(e.pointerId)) at(e);
    };
    node.addEventListener("pointerdown", down);
    node.addEventListener("pointermove", move);
    return {
      destroy() {
        node.removeEventListener("pointerdown", down);
        node.removeEventListener("pointermove", move);
      },
    };
  }

  const svDrag = (node: HTMLElement) => dragOn(node, (fx, fy) => ((s = fx), (v = 1 - fy)));
  const hueDrag = (node: HTMLElement) => dragOn(node, (fx) => (h = fx * 360));

  function svKey(e: KeyboardEvent) {
    const step = e.shiftKey ? 0.1 : 0.01;
    const d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] }[e.key];
    if (!d) return;
    e.preventDefault();
    s = Math.min(1, Math.max(0, s + d[0]!));
    v = Math.min(1, Math.max(0, v + d[1]!));
    emit();
  }

  function hueKey(e: KeyboardEvent) {
    const step = e.shiftKey ? 10 : 1;
    const d = { ArrowLeft: -step, ArrowDown: -step, ArrowRight: step, ArrowUp: step }[e.key];
    if (d === undefined) return;
    e.preventDefault();
    h = (h + d + 360) % 360;
    emit();
  }

  function setHex(input: string) {
    const c = parseColour(input);
    if (!c) {
      hexDraft = hex.toUpperCase();
      return;
    }
    [h, s, v] = rgbToHsv(c);
    emit();
  }

  function setChannel(i: 0 | 1 | 2, raw: string) {
    const n = Math.round(Number(raw));
    if (!Number.isFinite(n)) return;
    const c = [...rgb] as RGB;
    c[i] = Math.min(255, Math.max(0, n));
    [h, s, v] = rgbToHsv(c);
    emit();
  }

  async function pick() {
    try {
      // @ts-expect-error EyeDropper is Chromium-only and not in TS's DOM lib yet.
      const { sRGBHex } = await new window.EyeDropper().open();
      setHex(sRGBHex);
    } catch {
      /* cancelled */
    }
  }
</script>

{@render trigger(toggle)}

<div class="cp" popover="auto" bind:this={pop} {ontoggle} role="dialog" aria-label={t("colour.dialog")}>
  <div
    class="sv"
    use:svDrag
    style:--hue="hsl({h} 100% 50%)"
    role="slider"
    tabindex="0"
    aria-label={t("colour.area")}
    aria-valuetext={t("colour.areaValue", { s: Math.round(s * 100), v: Math.round(v * 100) })}
    aria-valuenow={Math.round(s * 100)}
    onkeydown={svKey}
  >
    <span class="thumb" style:left="{s * 100}%" style:top="{(1 - v) * 100}%" style:background={hex}></span>
  </div>

  <div class="row">
    {#if hasEyeDropper}
      <button class="hf tool" title={t("colour.eyedropper")} aria-label={t("colour.eyedropperLabel")} onclick={pick}>
        <Icon name="pipette" />
      </button>
    {/if}
    <span class="preview" style:background={hex}></span>
    <div
      class="hue"
      use:hueDrag
      role="slider"
      tabindex="0"
      aria-label={t("colour.hue")}
      aria-valuemin={0}
      aria-valuemax={360}
      aria-valuenow={Math.round(h)}
      onkeydown={hueKey}
    >
      <span class="thumb" style:left="{(h / 360) * 100}%" style:background="hsl({h} 100% 50%)"></span>
    </div>
  </div>

  <div class="fields">
    <label class="f hex">
      <input
        class="input mono"
        value={hexDraft}
        maxlength="7"
        spellcheck="false"
        onchange={(e) => setHex(e.currentTarget.value)}
        onkeydown={(e) => e.key === "Enter" && setHex(e.currentTarget.value)}
      />
      <span class="meta">{t("colour.hex")}</span>
    </label>
    {#each ["R", "G", "B"] as ch, i (ch)}
      <label class="f">
        <input
          class="input mono"
          type="number"
          min="0"
          max="255"
          value={rgb[i]}
          onchange={(e) => setChannel(i as 0 | 1 | 2, e.currentTarget.value)}
        />
        <span class="meta">{ch}</span>
      </label>
    {/each}
  </div>
</div>

<style>
  .cp {
    position: fixed;
    inset: auto;
    margin: 0;
    width: 260px;
    padding: 10px;
    border: 1px solid var(--glass-border);
    border-radius: 20px;
    background: rgb(var(--card-rgb) / 0.82);
    backdrop-filter: blur(28px) saturate(1.6);
    box-shadow: var(--glass-highlight), var(--shadow-lg);
    color: var(--fg);
    text-shadow: none;
  }
  .cp:popover-open {
    animation: pop-in 0.16s var(--ease);
  }
  .cp {
    transition:
      opacity 0.12s var(--ease-out),
      translate 0.12s var(--ease-out),
      display 0.12s allow-discrete,
      overlay 0.12s allow-discrete;
  }
  .cp:not(:popover-open) {
    opacity: 0;
    translate: 0 4px;
  }

  .sv {
    position: relative;
    height: 150px;
    /* 20px popover − 11px gap. */
    border-radius: 9px;
    background: linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, var(--hue));
    box-shadow: inset 0 0 0 1px rgb(0 0 0 / 0.08);
    cursor: crosshair;
    touch-action: none;
  }
  .thumb {
    position: absolute;
    width: 18px;
    height: 18px;
    border-radius: 50%;
    border: 3px solid #fff;
    box-shadow:
      0 0 0 1px rgb(0 0 0 / 0.15),
      0 2px 6px rgb(0 0 0 / 0.35);
    translate: -50% -50%;
    pointer-events: none;
  }

  .row {
    display: flex;
    align-items: center;
    gap: 10px;
    margin: 12px 2px 10px;
  }
  .tool {
    display: grid;
    place-items: center;
    flex-shrink: 0;
    width: 30px;
    height: 30px;
    border: 0;
    border-radius: 50%;
    background: var(--input-bg);
    color: var(--fg);
    cursor: pointer;
  }
  .tool:hover {
    background: var(--hover);
  }
  .preview {
    flex-shrink: 0;
    width: 30px;
    height: 30px;
    border-radius: 50%;
    box-shadow: inset 0 0 0 1px rgb(0 0 0 / 0.12);
  }
  .hue {
    position: relative;
    flex: 1;
    height: 12px;
    border-radius: 999px;
    background: linear-gradient(to right, #f00, #ff0 17%, #0f0 33%, #0ff 50%, #00f 67%, #f0f 83%, #f00);
    box-shadow: inset 0 0 0 1px rgb(0 0 0 / 0.08);
    cursor: pointer;
    touch-action: none;
  }
  .hue .thumb {
    top: 50%;
  }
  .sv:focus-visible,
  .hue:focus-visible {
    outline-offset: 3px;
  }

  .fields {
    display: grid;
    grid-template-columns: 1.6fr 1fr 1fr 1fr;
    gap: 6px;
  }
  .f {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 5px;
    min-width: 0;
  }
  .f .input {
    min-height: 32px;
    padding: 5px 4px;
    border-radius: 9px;
    text-align: center;
    font-size: 15px;
    -moz-appearance: textfield;
    appearance: textfield;
  }
  .f .input::-webkit-inner-spin-button,
  .f .input::-webkit-outer-spin-button {
    appearance: none;
    margin: 0;
  }
  .f .meta {
    font-size: 15px;
  }
</style>

<!--
  Our dropdown, in place of the browser's native <select> (whose open list can't be styled).
  Usage: <Select bind:value={x} options={[{ value: "a", label: "A" }]} label="What it picks" />
  or     <Select value={x} options={…} onchange={(v) => …} />
  The list opens in the top layer (so dialogs can't clip it), below the field or above it when
  there's no room, and works with the keyboard: arrows, Home/End, Enter/Space, Escape, Tab, and
  typing a letter jumps to the next option starting with it.
-->
<script lang="ts" module>
  interface SelectOption<V> {
    value: V;
    label: string;
    /** Language of the label, for options named in their own language. */
    lang?: string;
  }
  let seq = 0;
</script>

<script lang="ts" generics="V extends string | number">
  import type { Snippet } from "svelte";
  import Icon from "./Icon.svelte";
  import { placePopover } from "@/lib/popover";

  let {
    value = $bindable(),
    options,
    onchange,
    label,
    width,
    variant = "field",
    class: cls,
    side = "below",
    tip,
    children,
  }: {
    /** Undefined shows an empty field until something is picked. */
    value: V | undefined;
    options: SelectOption<V>[];
    onchange?: (value: V) => void;
    /** Accessible name, when no visible caption names the field. */
    label?: string;
    /** Fixed field width (e.g. "110px"); by default the field fills its container. */
    width?: string;
    /** "pill": the active page-tab look (ink pill), for the collapsed page tabs. */
    variant?: "field" | "pill";
    /** Replaces the variant's look (with children: a fully custom trigger, e.g. a rail button). */
    class?: string;
    /** Where the list opens: below the trigger (above when there's no room), or beside it. */
    side?: "below" | "right" | "left";
    /** Text for the action bar's shared tooltip (data-tip). */
    tip?: string;
    /** Custom trigger content in place of the value and caret. */
    children?: Snippet;
  } = $props();

  const id = `select-${++seq}`;
  let trigger = $state<HTMLButtonElement>();
  let pop = $state<HTMLDivElement>();
  let open = $state(false);
  /** The option with keyboard focus while the list is open. */
  let active = $state(0);

  const current = $derived(options.find((o) => o.value === value));

  function rows() {
    return pop ? [...pop.querySelectorAll<HTMLButtonElement>("[role=option]")] : [];
  }
  function focusRow(i: number) {
    active = (i + options.length) % options.length;
    const row = rows()[active];
    row?.focus({ preventScroll: true });
    row?.scrollIntoView({ block: "nearest" });
  }

  function show() {
    pop?.showPopover();
  }
  function hide(refocus = true) {
    pop?.hidePopover();
    if (refocus) trigger?.focus();
  }
  function choose(o: SelectOption<V>) {
    if (o.value !== value) {
      value = o.value;
      onchange?.(o.value);
    }
    hide();
  }

  function position() {
    if (!pop || !trigger) return;
    const a = trigger.getBoundingClientRect();
    pop.style.minWidth = side === "below" ? `${a.width}px` : "";
    // Beside a side bar: 14px away, like the bar's tooltips.
    placePopover(pop, a, { side, gap: side === "below" ? 6 : 14 });
  }

  function ontoggle(e: ToggleEvent) {
    open = e.newState === "open";
    if (open) {
      position();
      focusRow(
        Math.max(
          0,
          options.findIndex((o) => o.value === value),
        ),
      );
    } else if (pop?.contains(document.activeElement)) {
      trigger?.focus();
    }
  }

  function onTriggerKey(e: KeyboardEvent) {
    if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) {
      e.preventDefault();
      show();
    }
  }

  function onListKey(e: KeyboardEvent) {
    const keys: Record<string, () => void> = {
      ArrowDown: () => focusRow(active + 1),
      ArrowUp: () => focusRow(active - 1),
      Home: () => focusRow(0),
      End: () => focusRow(options.length - 1),
      Enter: () => options[active] && choose(options[active]!),
      " ": () => options[active] && choose(options[active]!),
      Tab: () => hide(false),
    };
    if (keys[e.key]) {
      if (e.key !== "Tab") e.preventDefault();
      keys[e.key]!();
      return;
    }
    // Type-ahead: jump to the next option starting with this letter.
    if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const k = e.key.toLocaleLowerCase();
      for (let n = 1; n <= options.length; n++) {
        const i = (active + n) % options.length;
        if (options[i]!.label.toLocaleLowerCase().startsWith(k)) return focusRow(i);
      }
    }
  }
</script>

<button
  type="button"
  class="hf select {cls ?? (variant === 'pill' ? 'pill' : 'input')}"
  class:custom={!!children}
  bind:this={trigger}
  title={variant === "pill" && !tip ? current?.label : undefined}
  data-tip={tip}
  style:width
  aria-haspopup="listbox"
  aria-expanded={open}
  aria-controls={id}
  aria-label={label}
  onclick={() => (open ? hide() : show())}
  onkeydown={onTriggerKey}
>
  {#if children}{@render children()}{:else}
    <span class="value" lang={current?.lang}>{current?.label ?? ""}</span>
    <span class="caret"><Icon name="caret-down" /></span>
  {/if}
</button>
<!-- Clicks on the list's padding must not reach a wrapping <label>, which would re-click the field. -->
<div
  class="list"
  {id}
  popover="auto"
  role="listbox"
  aria-label={label}
  bind:this={pop}
  {ontoggle}
  onkeydown={onListKey}
  onclick={(e) => e.target === pop && e.preventDefault()}
  tabindex="-1"
>
  {#each options as o, i (o.value)}
    <button
      type="button"
      role="option"
      class="hf-in option"
      class:selected={o.value === value}
      aria-selected={o.value === value}
      lang={o.lang}
      tabindex={i === active ? 0 : -1}
      onclick={() => choose(o)}
      onpointermove={() => (active = i)}
    >
      <span class="check">
        {#if o.value === value}<Icon name="check" />{/if}
      </span>
      <span class="label">{o.label}</span>
    </button>
  {/each}
</div>

<style>
  .select {
    display: flex;
    align-items: center;
    gap: 8px;
    padding-right: 10px;
    font: inherit;
    color: inherit;
    text-align: left;
    cursor: pointer;
  }
  /* The field's own focus ring would double up with the hover frame; the frame shows focus instead. */
  .select.input:focus {
    border-color: transparent;
    box-shadow: none;
    background: var(--input-bg);
  }
  .select[aria-expanded="true"] {
    outline-color: var(--hf-color);
    --hf-glow-c: var(--hf-glow-lit);
  }
  .select.custom {
    display: grid;
    place-items: center;
    padding: 0;
    text-align: center;
  }
  .pill {
    height: 38px;
    max-width: 100%;
    padding: 0 12px 0 18px;
    border: 0;
    border-radius: 999px;
    background: var(--ink);
    color: var(--ink-fg);
    font-weight: 500;
  }
  .pill:focus {
    background: var(--ink);
  }
  .pill .caret {
    color: inherit;
    opacity: 0.7;
  }
  .value {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .caret {
    display: flex;
    color: var(--muted);
    flex-shrink: 0;
    /* Lexend's x-height sits 0.075em below the middle of the line box, so text looks too low without this. */
    translate: 0 0.075em;
  }

  /* Same sheet as the right-click and search menus. */
  .list {
    position: fixed;
    inset: auto;
    margin: 0;
    /* Ten 36px rows + 6px padding top and bottom + 1px borders, so up to ten options never scroll by a sliver. */
    max-height: min(calc(10 * 36px + 2 * 6px + 2px), 70vh);
    overflow: auto;
    padding: 6px;
    border: 1px solid var(--border);
    border-radius: 12px;
    background: rgb(var(--card-rgb));
    color: var(--fg);
    box-shadow: var(--shadow-lg);
    text-shadow: none;
    animation: fade-in 0.12s;
    transition:
      opacity 0.11s var(--ease-out),
      translate 0.11s var(--ease-out),
      display 0.11s allow-discrete,
      overlay 0.11s allow-discrete;
  }
  .list:not(:popover-open) {
    opacity: 0;
    translate: 0 -3px;
  }
  .option {
    display: flex;
    align-items: center;
    gap: 8px;
    width: 100%;
    padding: 7px 12px 7px 8px;
    border: 0;
    /* 12px sheet − 7px gap (6px padding + 1px border). */
    border-radius: 5px;
    background: none;
    color: inherit;
    font: inherit;
    font-size: 15px;
    text-align: left;
    white-space: nowrap;
    cursor: pointer;
  }
  .option:hover,
  .option:focus-visible {
    background: var(--input-bg);
  }
  .option.selected {
    background: color-mix(in srgb, var(--hf-color) 16%, transparent);
  }
  .check {
    display: flex;
    align-items: center;
    width: 20px;
    flex-shrink: 0;
    color: var(--accent-text);
  }
</style>

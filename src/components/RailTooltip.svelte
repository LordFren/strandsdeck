<script lang="ts">
  import { tick } from "svelte";
  import { motionTime } from "@/lib/motion";

  type Placement = "left" | "right" | "top" | "bottom";

  /**
   * One tooltip shared by all `[data-tip]` buttons in the bar. It moves from button to button instead of being
   * re-created, and is positioned with CSS anchor positioning.
   */
  let { container, placement }: { container: HTMLElement; placement: Placement } = $props();

  const HIDE_DELAY = 400;
  const FADE = 180;
  const ANCHOR = "--bar-tip";

  let text = $state("");
  let shown = $state(false);
  /** Size/position changes animate only once the tooltip is on screen (or still fading out). */
  let moving = $state(false);
  /** The text's natural width: measured, because a width can only glide between numbers. */
  let w = $state(0);
  let tip = $state<HTMLSpanElement>();
  let measure = $state<HTMLSpanElement>();
  let glide: Animation | undefined;

  let target: HTMLElement | null = null;
  /** The button with the anchor's name. It keeps it after `target` is let go, so the tooltip fades out in place. */
  let anchor: HTMLElement | null = null;
  let observer: MutationObserver | null = null;
  let hideTimer: ReturnType<typeof setTimeout> | undefined;
  let doneTimer: ReturnType<typeof setTimeout> | undefined;

  function tipOf(node: EventTarget | null): HTMLElement | null {
    const t = (node as Element | null)?.closest?.("[data-tip]") as HTMLElement | null;
    if (!t || !container.contains(t)) return null;
    // Page buttons that show their name need no tooltip (narrow windows hide the names: then they do).
    if (t.classList.contains("page") && t.querySelector(".pname")?.checkVisibility()) return null;
    return t;
  }

  async function place() {
    if (!target || !measure || !tip) return;
    const from = moving ? tip.getBoundingClientRect() : null;
    text = target.dataset.tip ?? "";
    await tick();
    if (!target) return;
    w = Math.ceil(measure.getBoundingClientRect().width);
    if (anchor !== target) {
      anchor?.style.removeProperty("anchor-name");
      anchor = target;
      anchor.style.setProperty("anchor-name", ANCHOR);
    }
    glide?.cancel();
    if (!from) return;
    // Glide from where it was. Not a CSS transition: Firefox doesn't run one when only the anchor changes.
    await tick();
    const to = tip.getBoundingClientRect();
    const dx = placement === "right" ? from.right - to.right : from.left - to.left;
    glide = tip.animate(
      { translate: [`${dx}px ${from.top - to.top}px`, "0px 0px"] },
      { duration: motionTime(220), easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" },
    );
  }

  async function show(t: HTMLElement) {
    clearTimeout(hideTimer);
    clearTimeout(doneTimer);
    // Still visible, or still fading out: glide from where it is. Otherwise appear in place.
    const onScreen = shown || moving;
    if (t !== target) {
      observer?.disconnect();
      target = t;
      // Live text: e.g. "Edit layout" → "Done editing".
      observer = new MutationObserver(() => void place());
      observer.observe(t, { attributes: true, attributeFilter: ["data-tip"] });
    }
    await place();
    // Let go or hidden meanwhile.
    if (target !== t) return;
    shown = true;
    if (!onScreen) requestAnimationFrame(() => requestAnimationFrame(() => (moving = shown)));
  }

  function release() {
    observer?.disconnect();
    observer = null;
    target = null;
  }

  function scheduleHide() {
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => {
      shown = false;
      release();
      doneTimer = setTimeout(() => (moving = false), FADE + 20);
    }, HIDE_DELAY);
  }

  function hideNow() {
    clearTimeout(hideTimer);
    clearTimeout(doneTimer);
    shown = false;
    moving = false;
    release();
  }

  /** The last thing pressed was Tab. */
  let tabbed = false;

  $effect(() => {
    const pressed = (e: Event) => (tabbed = e instanceof KeyboardEvent && e.key === "Tab" && !e.altKey);
    // Focus only counts when Tab brought it: a dialog that closes hands it back to its button, and the tooltip would stay.
    const focus = (e: Event) => tabbed && over(e);
    const over = (e: Event) => {
      const t = tipOf(e.target);
      if (t) void show(t);
    };
    const out = (e: Event) => {
      if (!tipOf((e as PointerEvent | FocusEvent).relatedTarget)) scheduleHide();
    };
    container.addEventListener("pointerover", over);
    container.addEventListener("focusin", focus);
    container.addEventListener("pointerout", out);
    container.addEventListener("focusout", out);
    addEventListener("keydown", pressed, true);
    addEventListener("pointerdown", pressed, true);
    addEventListener("resize", hideNow);
    addEventListener("scroll", hideNow, true);
    return () => {
      container.removeEventListener("pointerover", over);
      container.removeEventListener("focusin", focus);
      container.removeEventListener("pointerout", out);
      container.removeEventListener("focusout", out);
      removeEventListener("keydown", pressed, true);
      removeEventListener("pointerdown", pressed, true);
      removeEventListener("resize", hideNow);
      removeEventListener("scroll", hideNow, true);
      clearTimeout(hideTimer);
      clearTimeout(doneTimer);
      release();
    };
  });

  // A bar that moves to another edge starts fresh.
  $effect(() => {
    void placement;
    hideNow();
  });
</script>

<span bind:this={tip} class="rail-tip p-{placement}" class:shown class:moving aria-hidden="true" style:--w="{w}px">
  {#key text}<span class="txt">{text}</span>{/key}
</span>
<span class="rail-tip-measure" bind:this={measure} aria-hidden="true">{text}</span>

<style>
  .rail-tip,
  .rail-tip-measure {
    font-size: 15px;
    font-weight: 500;
    line-height: 1.3;
    letter-spacing: 0;
    white-space: pre;
  }
  .txt,
  .rail-tip-measure {
    padding: 5px 10px;
  }
  .rail-tip {
    position: fixed;
    z-index: 6;
    display: flex;
    /* The text has its final width at once; while the box still grows, the end facing the bar is in view. */
    justify-content: center;
    position-anchor: --bar-tip;
    /* Beside the bar: 14px from the button, level with it. Above or below: 12px away and centred, 8px clear of
       the window's edges. --room is what the window leaves for it; a longer text ends in "…". */
    --h: 30px;
    --width: min(var(--w), var(--room));
    width: var(--width);
    height: var(--h);
    border-radius: 8px;
    background: var(--ink);
    color: var(--ink-fg);
    overflow: hidden;
    pointer-events: none;
    opacity: 0;
    transition:
      opacity 0.18s,
      transform 0.18s var(--ease);
  }
  /* Already on screen: resize to the next button's text (while gliding there, see place()). */
  .rail-tip.moving {
    transition:
      opacity 0.18s,
      transform 0.18s var(--ease),
      width 0.22s var(--ease);
  }
  .p-left,
  .p-right {
    /* The bar's 16px margin, its button's far edge 49px on, the 14px gap and 8px at the other end. */
    --room: calc(100vw - 87px);
    top: calc(anchor(center) - var(--h) / 2);
  }
  .p-top,
  .p-bottom {
    --room: calc(100vw - 16px);
    left: clamp(8px, anchor(center) - var(--width) / 2, 100% - var(--width) - 8px);
  }
  .p-left {
    left: calc(anchor(right) + 14px);
    justify-content: flex-start;
    transform: translateX(-4px);
  }
  .p-right {
    right: calc(anchor(left) + 14px);
    justify-content: flex-end;
    transform: translateX(4px);
  }
  .p-top {
    top: calc(anchor(bottom) + 12px);
    transform: translateY(-4px);
  }
  .p-bottom {
    bottom: calc(anchor(top) + 12px);
    transform: translateY(4px);
  }
  .rail-tip.shown {
    opacity: 1;
    transform: none;
  }
  .txt {
    width: var(--width);
    flex-shrink: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    animation: fade-in 0.12s;
  }
  .rail-tip-measure {
    position: fixed;
    left: -9999px;
    top: 0;
    visibility: hidden;
    pointer-events: none;
  }
</style>

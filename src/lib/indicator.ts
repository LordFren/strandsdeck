/**
 * One highlight that slides between the items of a list (tabs, a sidebar).
 *
 * Usage: `<nav use:slidingIndicator={{ active: ".active" }}>`. It is a `<span class="slide-ind">` added at the
 * start of the container. Set its background and radius in the component (`:global(.slide-ind)`) and leave the
 * active item's own background transparent. Items need `position: relative` to be drawn above it.
 */
interface IndicatorOptions {
  /** Selector for the active item, inside the container. */
  active: string;
}

export function slidingIndicator(node: HTMLElement, options: IndicatorOptions) {
  let opts = options;
  const pill = document.createElement("span");
  pill.className = "slide-ind";
  pill.setAttribute("aria-hidden", "true");
  node.prepend(pill);
  if (getComputedStyle(node).position === "static") node.style.position = "relative";

  let placed = false;
  let frame = 0;
  let watched: Element | null = null;

  const place = () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      const el = node.querySelector<HTMLElement>(opts.active);
      if (el !== watched) {
        if (watched) ro.unobserve(watched);
        if (el) ro.observe(el);
        watched = el;
      }
      if (!el || !el.offsetWidth) {
        pill.style.opacity = "0";
        return;
      }
      pill.style.opacity = "1";
      pill.style.width = `${el.offsetWidth}px`;
      pill.style.height = `${el.offsetHeight}px`;
      pill.style.transform = `translate(${el.offsetLeft}px, ${el.offsetTop}px)`;
      // The first placement (and one after being hidden) jumps; after that it glides.
      if (!placed) {
        placed = true;
        requestAnimationFrame(() => pill.classList.add("glide"));
      }
    });
  };

  const ro = new ResizeObserver(place);
  ro.observe(node);
  // The active class moving, or items coming and going.
  const mo = new MutationObserver(place);
  mo.observe(node, { subtree: true, childList: true, attributes: true, attributeFilter: ["class", "aria-selected", "aria-current"] });
  place();

  return {
    update(next: IndicatorOptions) {
      opts = next;
      place();
    },
    destroy() {
      cancelAnimationFrame(frame);
      ro.disconnect();
      mo.disconnect();
      pill.remove();
    },
  };
}

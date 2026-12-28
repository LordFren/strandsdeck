<script lang="ts">
  import { onMount, untrack } from "svelte";
  import { GridStack, type GridStackNode } from "gridstack";
  import "gridstack/dist/gridstack.min.css";
  import { findPage, type Page } from "@/lib/schema";
  import { store } from "@/lib/dashboard.svelte";
  import { getWidget } from "@/widgets/registry";
  import WidgetFrame from "./WidgetFrame.svelte";
  import { hoverFrame } from "@/lib/hover-frame";
  import { t } from "@/lib/i18n.svelte";
  import {
    columnsFor,
    isCustom,
    layoutFor,
    minWidthFor,
    orderOf,
    orderWidgets,
    snapTop,
    writeLayout,
    type Box,
    type Layout,
    type LayoutSize,
  } from "@/lib/layouts";
  import DotGrid from "./DotGrid.svelte";

  let {
    page,
    columns: wideColumns,
    size,
    rowHeight,
    editing,
    onconfigure,
  }: {
    page: Page;
    /** Columns of the wide layout (theme.columns). */
    columns: number;
    /** Which of the page's layouts to show (App picks it from the room there is, or the one being previewed). */
    size: LayoutSize;
    rowHeight: number;
    editing: boolean;
    onconfigure: (id: string) => void;
  } = $props();

  let el: HTMLDivElement;
  let grid: GridStack | undefined;

  /** Widget corners follow the theme's card radius; the hover frame wraps them concentrically. */
  const radius = $derived(store.dashboard?.theme.radius ?? 14);

  /**
   * gridstack works in steps of a twelfth of a row, so a widget that fits its content ends within a few
   * pixels of it instead of rounding up to a whole row. Saved positions stay in rows (h and y may then
   * be fractional); other widgets still resize by whole rows.
   */
  const STEPS = 12;
  const toSteps = (rows: number) => Math.round(rows * STEPS);
  const toRows = (steps: number) => Math.round((steps / STEPS) * 1000) / 1000;
  const fits = (type: string) => !!getWidget(type)?.fitContent;

  const columns = $derived(columnsFor(size, wideColumns));
  /** An automatic layout: nothing about it is saved until the user moves or resizes something. */
  const auto = $derived(size !== "wide" && !isCustom(page, size));
  /** Heights of widgets that fit their content, as measured in the automatic layouts (which stack around them). */
  const fitted = $state<Record<LayoutSize, Record<string, number>>>({ wide: {}, medium: {}, narrow: {} });
  const layout = $derived(
    layoutFor(page, size, { columns: wideColumns, minW: (type) => getWidget(type)?.minSize?.w, heights: fitted[size] }),
  );

  /**
   * Widgets in the order they are read at this size, which is the order Tab visits them. Automatic layouts keep
   * the wide one's. Held while editing: moving a focused element in the page drops its focus.
   */
  let order: string[] = [];
  const shown = $derived.by(() => {
    const byId = new Map(page.widgets.map((w) => [w.id, w]));
    if (!editing || !order.length) order = auto || size === "wide" ? page.widgets.map((w) => w.id) : orderOf(layout);
    const known = new Set(order);
    return [...order.flatMap((id) => byId.get(id) ?? []), ...page.widgets.filter((w) => !known.has(w.id))];
  });

  /** Set while the user drags or resizes: gridstack owns the positions until they let go. */
  let gesture = false;
  /** Set while we position widgets, so gridstack's reports about it aren't taken for edits. */
  let applying = false;
  /** The widget being dragged or resized, and where it would land: lights the dots around it. */
  let lit = $state<{ el: HTMLElement; target: Box } | null>(null);

  onMount(() => {
    const g = GridStack.init(
      {
        column: columns,
        cellHeight: rowHeight / STEPS,
        margin: 6,
        mode: "float",
        animate: true,
        staticGrid: !editing,
        resizable: { handles: "se,e,s,sw,w" },
      },
      el,
    )!;
    grid = g;
    // Widgets pushed aside by one that was added. The other layouts only take what the user does.
    g.on("change", (_e: Event, nodes: GridStackNode[]) => {
      if (!gesture && !applying && size === "wide") save(nodes);
    });
    onTheDots(g);
    const start = (_e: Event, item: HTMLElement) => {
      gesture = true;
      track(item);
    };
    g.on("dragstart", start);
    g.on("resizestart", start);
    g.on("drag", (_e: Event, item: HTMLElement) => track(item));
    g.on("resize", (_e: Event, item: HTMLElement) => track(item));
    // After gridstack's own dragstop handling.
    const stop = (_e: Event, item: HTMLElement) => queueMicrotask(() => finish(item));
    g.on("dragstop", stop);
    g.on("resizestop", stop);
    return () => {
      g.destroy(false);
      grid = undefined;
    };
  });

  type Item = HTMLElement & { gridstackNode?: GridStackNode };

  /** A node's place in rows. Widgets that don't fit their content are whole rows tall. */
  function boxOf(n: GridStackNode): Box {
    const type = page.widgets.find((w) => w.id === String(n.id))?.type ?? "";
    const h = n.h ?? STEPS;
    return { x: n.x ?? 0, y: toRows(n.y ?? 0), w: n.w ?? 1, h: fits(type) ? toRows(h) : Math.max(1, Math.round(h / STEPS)) };
  }

  /**
   * Drags and resizes go from dot to dot. gridstack looks for collisions at a twelfth of a row, where drifting a few
   * pixels into a neighbour blocks the whole move although the dots aimed at are free.
   *
   * gridstack is pinned to 14.0.0: from 14.1 on, covering half of a neighbour pushes it away instead of stopping there.
   * Before updating, try dragging a widget partly over another.
   */
  function onTheDots(g: GridStack) {
    const engine = g.engine;
    const check = engine.moveNodeCheck.bind(engine);
    engine.moveNodeCheck = (n, o) => {
      if (!gesture) return check(n, o);
      const to = { x: o.x ?? n.x ?? 0, y: o.y ?? n.y ?? 0, w: o.w ?? n.w ?? 1, h: o.h ?? n.h ?? STEPS };
      if (o.resizing) {
        const whole = !fits(page.widgets.find((w) => w.id === String(n.id))?.type ?? "");
        if (whole) to.h = Math.max(1, Math.round(to.h / STEPS)) * STEPS;
      } else {
        to.y = toSteps(landing({ ...n, ...to }).y);
      }
      if (check(n, { ...o, ...to })) return true;
      // Something is in the way there: follow the pointer in the one direction that is free.
      const now = { x: n.x ?? 0, y: n.y ?? 0, w: n.w ?? 1, h: n.h ?? STEPS };
      const ways = o.resizing
        ? [
            { ...to, y: now.y, h: now.h },
            { ...to, x: now.x, w: now.w },
          ]
        : [
            { ...to, y: now.y },
            { ...to, x: now.x },
          ];
      return ways.some((way) => !engine.collide(n, way) && check(n, { ...o, ...way }));
    };
  }

  /** Where a widget lands if it is let go now. */
  function landing(n: GridStackNode): Box {
    const b = boxOf(n);
    const others = (grid?.engine.nodes ?? []).filter((o) => o !== n && o.id !== n.id).map(boxOf);
    return { ...b, y: snapTop(b, others) };
  }

  function track(item: Item) {
    if (item.gridstackNode) lit = { el: item, target: landing(item.gridstackNode) };
  }

  /** Snaps the dropped widget to the dots and saves the layout. */
  function finish(item: Item) {
    const g = grid;
    const n = item.gridstackNode;
    lit = null;
    if (g && n) {
      const y = toSteps(landing(n).y);
      if (y !== n.y) g.update(item, { y });
      const same = g.engine.nodes.every((o) => {
        const was = layout[String(o.id)];
        const now = boxOf(o);
        return was && was.x === now.x && was.w === now.w && toSteps(was.y) === toSteps(now.y) && toSteps(was.h) === toSteps(now.h);
      });
      if (!same) save(g.engine.nodes);
    }
    gesture = false;
    apply();
  }

  /** Puts every widget where the layout has it. In place: no widget is rebuilt, so embeds and half-typed notes stay. */
  function apply() {
    const g = grid;
    if (!g || gesture) return;
    const at = (n: GridStackNode) => {
      const b = layout[String(n.id)];
      const min = getWidget(page.widgets.find((w) => w.id === String(n.id))?.type ?? "")?.minSize;
      return b && steps({ ...b, minW: minWidthFor(min?.w, size, wideColumns), minH: min?.h });
    };
    const off = g.engine.nodes.some((n) => {
      const p = at(n);
      return p && (p.x !== n.x || p.y !== n.y || p.w !== n.w || p.h !== n.h);
    });
    const from = g.getColumn();
    if (!off && from === columns) return;
    applying = true;
    const place = (_c: number, _p: number, placed: GridStackNode[], rest: GridStackNode[]) => {
      for (const n of rest) placed.push(Object.assign(n, at(n)));
    };
    // gridstack restores the positions it cached for a column count. Clear the cache so our layout is used.
    // (_layouts and columnChanged are internal, so they're missing from gridstack's types.)
    const engine = g.engine as unknown as { _layouts?: unknown; columnChanged(from: number, to: number, layout: typeof place): void };
    engine._layouts = undefined;
    if (from !== columns) g.column(columns, place);
    else engine.columnChanged(columns + 1, columns, place);
    engine._layouts = undefined;
    applying = false;
  }
  $effect(() => {
    void [layout, columns];
    untrack(apply);
  });

  /** Writes gridstack's positions back to the page, in rows, as the layout for the size shown. */
  function save(nodes: GridStackNode[]) {
    const g = grid;
    if (!g || g.getColumn() !== columns) return;
    const moved: Layout = {};
    // A smaller size is saved whole: from then on it no longer follows the wide layout.
    for (const n of size === "wide" ? nodes : g.engine.nodes) moved[String(n.id)] = boxOf(n);
    store.update((d) => {
      const p = findPage(d, page.id);
      if (p) writeLayout(p, size, moved);
    });
    // Widgets that don't fit their content resize by whole rows: snap one left between rows.
    for (const n of nodes) {
      const w = page.widgets.find((x) => x.id === String(n.id));
      if (w && n.el && n.h !== undefined && !fits(w.type) && n.h % STEPS)
        g.update(n.el, { h: Math.max(1, Math.round(n.h / STEPS)) * STEPS });
    }
  }

  $effect(() => {
    grid?.setStatic(!editing);
  });
  // Leaving edit mode: the widgets go back into reading order, so Tab follows the new layout.
  // (Not while editing: moving a focused element in the page drops its focus.)
  $effect(() => {
    if (editing) return;
    untrack(() => {
      const ids = page.widgets.map((w) => w.id).join();
      const sorted = [...page.widgets]
        .sort((a, b) => a.y - b.y || a.x - b.x)
        .map((w) => w.id)
        .join();
      if (ids !== sorted) store.update((d) => void orderWidgets(d));
    });
  });

  /**
   * The page never gets shorter while editing: the browser would scroll up to fit it, and everything would move
   * under the pointer. It grows as needed, and shrinks to its widgets when editing ends.
   */
  let field: HTMLDivElement;
  let held = $state(0);
  /** Derived, so that saving the dashboard (after every drop) doesn't count as a change. */
  const heldFor = $derived(page.widgets.length ? `${size} ${rowHeight}` : "");
  $effect(() => {
    const key = heldFor; // another layout: start again from its own height
    held = 0;
    // An empty page has nothing to move, and its message should stay in view.
    if (!editing || !key) return;
    const ro = new ResizeObserver(() => (held = Math.max(held, field.getBoundingClientRect().height)));
    ro.observe(field, { box: "border-box" });
    return () => ro.disconnect();
  });

  /** What the last keyboard move did, for screen readers. */
  let announce = $state("");

  /**
   * Keyboard moving in edit mode (from the widget's edit card): arrows move it a column or a row,
   * Shift + arrows resize it. gridstack makes room the same way as for a drag; the result is saved.
   */
  function nudge(id: string, e: KeyboardEvent) {
    const dx = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0;
    const dy = e.key === "ArrowUp" ? -1 : e.key === "ArrowDown" ? 1 : 0;
    const g = grid;
    if ((!dx && !dy) || !g || g.getColumn() !== columns) return;
    const item = el.querySelector<HTMLElement & { gridstackNode?: GridStackNode }>(`.grid-stack-item[gs-id="${CSS.escape(id)}"]`);
    const n = item?.gridstackNode;
    const w = page.widgets.find((x) => x.id === id);
    if (!item || !n || !w) return;
    e.preventDefault();
    const x = n.x ?? 0,
      y = n.y ?? 0,
      wd = n.w ?? 1,
      ht = n.h ?? STEPS;
    if (e.shiftKey) {
      if (dy && fits(w.type)) return void (announce = t("widget.heightFollows"));
      const minW = n.minW ?? 1,
        minH = n.minH ?? STEPS;
      g.update(item, {
        w: Math.min(columns - x, Math.max(minW, wd + dx)),
        h: Math.max(minH, ht + dy * STEPS),
      });
    } else {
      // Up and down go to the next row of dots, also from between two.
      const row = dy > 0 ? Math.floor(y / STEPS) + 1 : dy < 0 ? Math.ceil(y / STEPS) - 1 : y / STEPS;
      g.update(item, { x: Math.min(columns - wd, Math.max(0, x + dx)), y: Math.max(0, Math.round(row * STEPS)) });
    }
    // Changes made in code fire no "change" event: save every widget (neighbours may have made room).
    save(g.engine.nodes);
    const m = item.gridstackNode!;
    announce = t("widget.moved", {
      x: (m.x ?? 0) + 1,
      y: Math.round((m.y ?? 0) / STEPS) + 1,
      w: m.w ?? 1,
      h: Math.round((m.h ?? 0) / STEPS),
    });
  }
  $effect(() => {
    grid?.cellHeight(rowHeight / STEPS);
  });

  interface Pos {
    x: number;
    y: number;
    w: number;
    h: number;
    minW?: number;
    minH?: number;
  }

  /** gridstack reads its initial layout from gs-* attributes. */
  function gsAttrs(p: Pos): Record<string, string | number | undefined> {
    const s = steps(p);
    return { "gs-x": s.x, "gs-y": s.y, "gs-w": s.w, "gs-h": s.h, "gs-min-w": s.minW, "gs-min-h": s.minH };
  }

  /** A position in rows, as gridstack's steps. */
  function steps(p: Pos): Pos {
    return { x: p.x, y: toSteps(p.y), w: p.w, h: toSteps(p.h), minW: p.minW, minH: p.minH === undefined ? undefined : toSteps(p.minH) };
  }

  /**
   * Fit-content widgets: the item's rows follow the content's natural height, so nothing is cut off
   * or scrolls. rows = ceil((frame chrome + content extent + gridstack's inset) / cell height).
   * Re-measured whenever the item or its content changes size (new links, narrower column, font load).
   */
  function fitContent(node: HTMLElement, enabled: boolean) {
    let on = enabled;
    let frame = 0;
    const fit = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const n = (node as HTMLElement & { gridstackNode?: GridStackNode }).gridstackNode;
        const content = node.querySelector<HTMLElement>(".grid-stack-item-content");
        const widget = content?.querySelector<HTMLElement>(".widget");
        const body = widget?.querySelector<HTMLElement>(".body");
        if (!on || !grid || !n || !content || !widget || !body) return;
        // The content's natural extent: from the body's top to the lowest child, plus the body's bottom padding.
        const inner = body.firstElementChild as HTMLElement | null;
        const kids = inner ? [...inner.children] : [];
        const top = body.getBoundingClientRect().top;
        // A child that is stretched or scrolls (a list with flex: 1) is measured by its own content:
        // its lowest child, plus what it has scrolled and its bottom padding. Otherwise by its box.
        const natural = (k: Element) => {
          const rows = [...k.children];
          if (!rows.length) return k.getBoundingClientRect().bottom;
          const low = Math.max(...rows.map((r) => r.getBoundingClientRect().bottom));
          return low + k.scrollTop + parseFloat(getComputedStyle(k).paddingBottom);
        };
        const low = Math.max(inner?.getBoundingClientRect().top ?? top, ...kids.map(natural));
        const extent = low - top + parseFloat(getComputedStyle(body).paddingBottom);
        // Exact sizes: offsetHeight is rounded, which at 125% or 150% display scaling changed the result with the
        // widget's own height, so it kept jumping between two.
        const height = (e: Element) => e.getBoundingClientRect().height;
        const chrome = height(widget) - height(body);
        const inset = height(node) - height(content);
        const need = (chrome + extent + inset) / grid.getCellHeight();
        // A height that fits within a fraction of a pixel stays.
        const now = n.h ?? 0;
        const rows = Math.max(n.minH ?? 1, need < now + 0.1 && need > now - 1.1 ? now : Math.ceil(need));
        if (rows === n.h || gesture) return;
        if (auto) {
          // Measured only: the automatic layout is worked out again around it, and nothing is saved.
          fitted[size][String(n.id)] = toRows(rows);
          return;
        }
        // Widgets below it, in the columns it spans, move with its bottom edge, so the gap under it stays
        // the same whether it grows or shrinks (the grid floats, so nothing would follow a shrink).
        const bottom0 = (n.y ?? 0) + (n.h ?? 0);
        const x0 = n.x ?? 0,
          x1 = x0 + (n.w ?? 1);
        const delta = rows - (n.h ?? 0);
        const below = grid.engine.nodes.filter((o) => o !== n && (o.y ?? 0) >= bottom0 && (o.x ?? 0) < x1 && (o.x ?? 0) + (o.w ?? 1) > x0);
        grid.batchUpdate();
        if (delta > 0)
          for (const o of below.sort((p, q) => (q.y ?? 0) - (p.y ?? 0))) if (o.el) grid.update(o.el, { y: (o.y ?? 0) + delta });
        grid.update(node, { h: rows });
        if (delta < 0)
          for (const o of below.sort((p, q) => (p.y ?? 0) - (q.y ?? 0)))
            if (o.el) grid.update(o.el, { y: Math.max(0, (o.y ?? 0) + delta) });
        grid.batchUpdate(false);
        // gridstack reports no change for updates made in code, so save them here.
        save([n, ...below]);
      });
    };
    const ro = new ResizeObserver(fit);
    const watch = () => {
      ro.disconnect();
      ro.observe(node);
      const inner = node.querySelector(".body")?.firstElementChild;
      if (inner) ro.observe(inner);
      // Children and their rows (a list's items grow when their images load).
      for (const k of inner?.children ?? []) {
        ro.observe(k);
        for (const row of k.children) ro.observe(row);
      }
    };
    // Children come and go (links added or removed): re-attach the observer.
    const mo = new MutationObserver(() => (watch(), fit()));
    mo.observe(node, { childList: true, subtree: true });
    watch();
    return {
      update(next: boolean) {
        on = next;
        fit();
      },
      destroy() {
        cancelAnimationFrame(frame);
        ro.disconnect();
        mo.disconnect();
      },
    };
  }

  /** Registers late-added items with gridstack (apply() above pushes position changes). */
  function gridItem(node: HTMLElement) {
    const gs = () => (node as HTMLElement & { gridstackNode?: GridStackNode }).gridstackNode;
    if (grid && !gs()) grid.makeWidget(node);
    return {
      destroy() {
        if (grid && gs()) grid.removeWidget(node, false, false);
      },
    };
  }
</script>

<div class="field" class:editing style:--row="{rowHeight}px" style:min-height="{held}px" bind:this={field}>
  <DotGrid {columns} {rowHeight} show={editing} active={lit} />
  <div class="grid-stack" class:editing bind:this={el}>
    {#each shown as w (w.id)}
      {@const min = getWidget(w.type)?.minSize}
      {@const pos = { ...(layout[w.id] ?? w), minW: minWidthFor(min?.w, size, wideColumns), minH: min?.h }}
      <div class="grid-stack-item" {...gsAttrs(pos)} {...{ "gs-id": w.id }} use:gridItem use:fitContent={!!getWidget(w.type)?.fitContent}>
        <div
          class="grid-stack-item-content"
          use:hoverFrame={{ enabled: editing, arcs: true, radius: () => radius, reach: 44, surface: "main" }}
        >
          <WidgetFrame instance={w} pageId={page.id} {editing} onconfigure={() => onconfigure(w.id)} onmove={(e) => nudge(w.id, e)} />
        </div>
      </div>
    {/each}
  </div>
</div>
<div class="sr-only" aria-live="polite">{announce}</div>

<style>
  .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
  .field {
    position: relative;
    /* Leaving edit mode: the space that was kept closes in a glide. */
    transition: min-height 0.25s var(--ease-out);
  }
  .grid-stack {
    min-height: 200px;
  }
  /* Edit mode: down to the bottom of the screen, with three spare rows under everything to drag into. */
  .field.editing {
    padding-bottom: calc(3 * var(--row));
    transition: none;
  }
  .editing .grid-stack {
    min-height: max(200px, calc(100vh - var(--pt, 16px) - var(--pb, 44px) - 3 * var(--row)));
    /* gridstack animates the height, and the kept height would be taken from halfway. */
    transition: none;
  }
  :global(.grid-stack-item-content) {
    overflow: visible !important;
  }
  /* gridstack's own corner handles stay as invisible hit areas over our arcs (no arrow images). */
  .grid-stack :global(.grid-stack-item > .ui-resizable-se),
  .grid-stack :global(.grid-stack-item > .ui-resizable-sw) {
    width: 30px;
    height: 30px;
    background-image: none;
    transform: none;
  }
  .grid-stack :global(.grid-stack-item > .ui-resizable-se) {
    right: calc(var(--gs-item-margin-right) - 10px);
    bottom: calc(var(--gs-item-margin-bottom) - 10px);
  }
  .grid-stack :global(.grid-stack-item > .ui-resizable-sw) {
    left: calc(var(--gs-item-margin-left) - 10px);
    bottom: calc(var(--gs-item-margin-bottom) - 10px);
  }

  /* gridstack's own marker moves in steps of a twelfth of a row; DotGrid shows where the widget really lands. */
  :global(.grid-stack-placeholder > .placeholder-content) {
    visibility: hidden;
  }
</style>

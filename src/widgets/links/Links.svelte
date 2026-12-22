<script lang="ts">
  import Favicon from "@/components/Favicon.svelte";
  import { store } from "@/lib/dashboard.svelte";
  import { addFavourite, makeFavourite, moveFavourite, type LinkRef } from "@/lib/favourites";
  import { siteIcons } from "@/lib/site-icons.svelte";
  import { ui } from "@/lib/ui.svelte";
  import { hostname, safeLink } from "@/lib/util";
  import type { WidgetProps } from "../types";
  import { findSpot, giveWay, staysPut, type Box, type Spot } from "./drop";
  import type { LinksSettings } from "./schema";
  import { t } from "@/lib/i18n.svelte";
  import Icon from "@/components/Icon.svelte";
  import { flip } from "svelte/animate";
  import { scale } from "svelte/transition";
  import { cubicOut } from "svelte/easing";
  import { settle, motionTime } from "@/lib/motion";

  let { instance, pageId, settings, editing }: WidgetProps<LinksSettings> = $props();

  const DRAG_TYPE = "application/x-strandsdeck-link";
  let list = $state<HTMLDivElement>();
  /** Where the dragged favourite would land, and the tiles' places at rest; null while nothing is held over here. */
  let drop = $state.raw<{ spot: Spot; boxes: Box[] } | null>(null);
  let draggingId = $state<string | null>(null);
  const vertical = $derived(settings.layout === "list");
  const own = $derived(settings.links.findIndex((l) => l.id === draggingId));
  /** The spot to show: none where dropping would change nothing. */
  const shown = $derived(drop && !staysPut(drop.spot, own) ? drop : null);

  // Dropped into another widget, the tile is gone before its dragend: forget it, or it would come back faded.
  $effect(() => {
    if (draggingId && own < 0) draggingId = null;
  });

  /** How far a tile steps aside to open the landing spot: px sideways, or down in a list. */
  function aside(i: number): number {
    return shown ? giveWay(shown.boxes, shown.spot, i, vertical, vertical ? 5 : 10, vertical ? 2 : 4) : 0;
  }
  const shiftBy = (px: number) => (px ? (vertical ? `0 ${px}px` : `${px}px 0`) : undefined);

  const refOf = (linkId: string): LinkRef => ({ pageId, widgetId: instance.id, linkId });
  const addNew = () => (ui.linkEditor = { mode: "add", target: { pageId, widgetId: instance.id } });

  function ondragstart(e: DragEvent, linkId: string, url: string) {
    if (!e.dataTransfer) return;
    draggingId = linkId;
    // The browser takes its picture of the tile right after this: with corner pips (see the styles), just for that.
    const tile = e.currentTarget as HTMLElement;
    tile.dataset.lifting = "";
    requestAnimationFrame(() => delete tile.dataset.lifting);
    e.dataTransfer.effectAllowed = "copyMove";
    e.dataTransfer.setData(DRAG_TYPE, JSON.stringify(refOf(linkId)));
    // Dropping a favourite into the address bar or another app still works.
    e.dataTransfer.setData("text/uri-list", url);
    e.dataTransfer.setData("text/plain", url);
  }

  const accepts = (e: DragEvent) => {
    const types = e.dataTransfer?.types ?? [];
    return types.includes(DRAG_TYPE) || types.includes("text/uri-list") || types.includes("text/x-moz-url");
  };

  function spotAt(e: DragEvent) {
    const tiles = [...(list?.querySelectorAll<HTMLElement>(".tile") ?? [])];
    // Where the tiles belong, not where they are while stepping aside, or they would move the target themselves.
    const at = list!.getBoundingClientRect();
    const boxes = tiles.map((el) => ({
      x: at.left + el.offsetLeft - list!.offsetLeft,
      y: at.top + el.offsetTop - list!.offsetTop,
      w: el.offsetWidth,
      h: el.offsetHeight,
    }));
    return { spot: findSpot(boxes, settings.links.length, e.clientX, e.clientY, vertical), boxes };
  }

  function ondragover(e: DragEvent) {
    if (editing || !accepts(e)) return;
    e.preventDefault();
    if (e.dataTransfer) e.dataTransfer.dropEffect = e.dataTransfer.types.includes(DRAG_TYPE) ? "move" : "copy";
    drop = spotAt(e);
  }

  function ondragleave(e: DragEvent) {
    if (!list?.contains(e.relatedTarget as Node)) drop = null;
  }

  function ondrop(e: DragEvent) {
    if (editing || !accepts(e) || !e.dataTransfer) return;
    e.preventDefault();
    const { index } = spotAt(e).spot;
    drop = null;
    const internal = e.dataTransfer.getData(DRAG_TYPE);
    if (internal) {
      try {
        const from = JSON.parse(internal) as LinkRef;
        store.update((d) => void moveFavourite(d, from, { pageId, widgetId: instance.id }, index));
      } catch {
        // Not something we put there.
      }
      return;
    }
    // A link or tab dragged in from elsewhere. Firefox's text/x-moz-url is "url\ntitle".
    const moz = e.dataTransfer.getData("text/x-moz-url").split("\n");
    const uri = e.dataTransfer
      .getData("text/uri-list")
      .split("\n")
      .map((l) => l.trim())
      .find((l) => l && !l.startsWith("#"));
    const url = uri || moz[0] || "";
    if (!safeLink(url)) return;
    const fav = makeFavourite({ url, title: moz[1] });
    siteIcons.withOffer(() => store.update((d) => void addFavourite(d, fav, { pageId, widgetId: instance.id }, index)));
  }
</script>

<div class="links {settings.layout}" style:--icon="{settings.iconSize}px" bind:this={list} role="list" {ondragover} {ondragleave} {ondrop}>
  {#each settings.links as link, i (link.id)}
    <!-- Tiles slide to their new place when reordered, added or removed; a new one pops in. -->
    <div
      animate:flip={{ duration: motionTime(320), easing: settle }}
      in:scale={{ start: 0.85, duration: 200, easing: cubicOut }}
      class="tile"
      class:drop-before={shown?.spot.after === i}
      class:drop-after={shown?.spot.after === -1 && shown.spot.before === i}
      class:lean-back={aside(i) < 0}
      class:lean-on={aside(i) > 0}
      style:--lean={Math.abs(aside(i)) / (vertical ? 5 : 10)}
      style:translate={shiftBy(aside(i))}
      class:dragging={draggingId === link.id}
      data-link-id={link.id}
      data-widget-id={instance.id}
      data-page-id={pageId}
      draggable={!editing}
      role="listitem"
      ondragstart={(e) => ondragstart(e, link.id, link.url)}
      ondragend={() => ((draggingId = null), (drop = null))}
    >
      <a
        class="hf"
        href={safeLink(link.url)}
        target={settings.newTab ? "_blank" : "_self"}
        rel="noreferrer"
        title={link.url}
        draggable="false"
      >
        <Favicon
          url={link.url}
          icon={link.icon}
          bg={link.bg}
          label={link.title}
          size={settings.layout === "list" ? 22 : settings.iconSize}
        />
        <span class="label">{link.title || hostname(link.url)}</span>
      </a>
    </div>
  {/each}
  {#if settings.showAdd && !editing}
    <button
      class="hf tile add"
      class:drop-before={shown?.spot.after === settings.links.length}
      class:lean-on={aside(settings.links.length) > 0}
      style:--lean={Math.abs(aside(settings.links.length)) / (vertical ? 5 : 10)}
      style:translate={shiftBy(aside(settings.links.length))}
      onclick={addNew}
      title={t("links.addFavourite")}
    >
      <span
        class="plus"
        style:width="{settings.layout === 'list' ? 22 : settings.iconSize}px"
        style:height="{settings.layout === 'list' ? 22 : settings.iconSize}px"
      >
        <Icon name="plus" />
      </span>
      <span class="label">{t("common.add")}</span>
    </button>
  {/if}
</div>
{#if settings.links.length === 0 && !settings.showAdd}
  <p class="empty muted">{t("links.empty")}</p>
{/if}

<style>
  .links {
    /* Natural height: the widget fits itself to it (fitContent). */
    min-height: 0;
    /* Rounding steps down inward. A tile's hover frame (3px out from it) has to round less than the card
       it sits in, so the tile takes the card's radius less 6px (frame: card less 3px). Its icon takes the
       tile's less the 10px it sits in, with a 4px floor (and at most a squircle's 22%). List rows: the
       same, with the icon 6px in. */
    --tile-r: max(4px, calc(var(--radius) - 6px));
    --fav-r: clamp(4px, calc(var(--tile-r) - 10px), calc(var(--icon) * 0.22));
  }
  .links.list {
    --fav-r: clamp(3px, calc(var(--tile-r) - 6px), calc(22px * 0.22));
  }
  .links.tiles {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(calc(var(--icon) + 40px), 1fr));
    gap: var(--hf-gap);
    align-content: start;
  }
  .links.list {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  /* List rows frame just inside their edge (like menu rows), so the tight row gap is fine. */
  .list a,
  .list .add {
    outline-offset: calc(-1 * var(--hf-width));
  }
  .tile {
    position: relative;
    border-radius: var(--tile-r);
    min-width: 0;
  }
  .tile:not(.add) {
    transition: translate 0.5s var(--wobble);
  }
  .tile.add {
    --t-own: background-color 0.15s var(--ease-out), color 0.15s var(--ease-out), translate 0.5s var(--wobble);
  }
  /* Tiles rock while they make room, less the further away they are (--lean). Applied to the content, so the
     landing line stays straight. */
  .lean-back:not(.add) a,
  .lean-back .plus {
    animation: lean-back 0.5s ease-out;
  }
  .lean-on:not(.add) a,
  .lean-on .plus {
    animation: lean-on 0.5s ease-out;
  }
  .links {
    --tilt: 5deg;
  }
  .links.list {
    --tilt: 0.5deg;
  }
  @keyframes lean-back {
    25% {
      rotate: calc(-1 * var(--tilt) * var(--lean));
    }
    55% {
      rotate: calc(0.5 * var(--tilt) * var(--lean));
    }
    80% {
      rotate: calc(-0.2 * var(--tilt) * var(--lean));
    }
  }
  @keyframes lean-on {
    25% {
      rotate: calc(var(--tilt) * var(--lean));
    }
    55% {
      rotate: calc(-0.5 * var(--tilt) * var(--lean));
    }
    80% {
      rotate: calc(0.2 * var(--tilt) * var(--lean));
    }
  }
  .tile.dragging {
    opacity: 0.35;
  }
  /* The drag image. The browser clips it to the tile, so the corner marks are drawn inside the edges. */
  .tile:global([data-lifting]) {
    opacity: 1;
  }
  .tile:global([data-lifting]) a {
    outline-color: transparent;
    transition: none;
  }
  .tile:global([data-lifting])::after {
    --pip: 14px;
    content: "";
    position: absolute;
    inset: 0;
    border: var(--hf-width) solid var(--hf-color);
    border-radius: var(--tile-r);
    --corner: linear-gradient(#000 0 0) no-repeat;
    mask:
      var(--corner) 0 0 / var(--pip) var(--pip),
      var(--corner) 100% 0 / var(--pip) var(--pip),
      var(--corner) 0 100% / var(--pip) var(--pip),
      var(--corner) 100% 100% / var(--pip) var(--pip);
  }
  .list .tile:global([data-lifting])::after {
    --pip: 10px;
  }
  /* The landing line, in the middle of the gap: half the gap plus the step aside (10px, 5px in a list) from the tile. */
  .tile.drop-before::before,
  .tile.drop-after::after {
    content: "";
    position: absolute;
    background: var(--hf-color);
    border-radius: 2px;
    z-index: 2;
  }
  .tiles .tile.drop-before::before {
    left: calc(-1 * (var(--hf-gap) / 2 + 10px) - 1.5px);
    top: 10%;
    bottom: 10%;
    width: 3px;
  }
  .tiles .tile.drop-after::after {
    right: calc(-1 * (var(--hf-gap) / 2 + 10px) - 1.5px);
    top: 10%;
    bottom: 10%;
    width: 3px;
  }
  .list .tile.drop-before::before {
    top: calc(-1 * (1px + 5px) - 1.5px);
    left: 6px;
    right: 6px;
    height: 3px;
  }
  .list .tile.drop-after::after {
    bottom: calc(-1 * (1px + 5px) - 1.5px);
    left: 6px;
    right: 6px;
    height: 3px;
  }
  a,
  .add {
    display: flex;
    align-items: center;
    gap: 10px;
    width: 100%;
    padding: 6px 8px;
    border-radius: var(--tile-r);
    text-decoration: none;
    min-width: 0;
  }
  .tiles a,
  .tiles .add {
    flex-direction: column;
    gap: 6px;
    padding: 10px 4px;
    text-align: center;
  }
  a:hover,
  .add:hover {
    background: var(--input-bg);
  }
  .add {
    border: 0;
    background: none;
    cursor: pointer;
    color: var(--muted);
  }
  .add:hover {
    opacity: 1;
  }
  .plus {
    display: grid;
    place-items: center;
    border-radius: var(--fav-r);
    border: 1.5px dashed currentColor;
  }
  .label {
    font-size: 15px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    max-width: 100%;
  }
  /* The one exception to the 15px floor (by request): short captions under favourite tiles. */
  .tiles .label {
    font-size: 13px;
  }
  .list .label {
    font-size: 15px;
  }
  .empty {
    margin: 0;
  }
</style>

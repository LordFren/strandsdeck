<script lang="ts">
  import { onMount } from "svelte";
  import { slidingIndicator } from "@/lib/indicator";
  import { riseIn } from "@/lib/motion";
  import { escapeHtml } from "@/lib/util";
  import Favicon from "@/components/Favicon.svelte";
  import Icon from "@/components/Icon.svelte";
  import { store } from "@/lib/dashboard.svelte";
  import { ui } from "@/lib/ui.svelte";
  import { tOr } from "@/lib/i18n/core";
  import type { WidgetProps } from "../types";
  import AddSourceDialog from "./AddSourceDialog.svelte";
  import { selectItems, timeAgo, type ShownItem } from "./items";
  import type { NewsSettings } from "./schema";
  import { news } from "./state.svelte";
  import { t } from "@/lib/i18n.svelte";

  let { instance, pageId, settings, editing, update }: WidgetProps<NewsSettings> = $props();

  let tab = $state<string>("all");
  let adding = $state(false);
  let now = $state(Date.now());

  // Named after the widget until the user titles it; "" is a title hidden on purpose.
  const name = $derived(tOr("widgets.news.name", "News"));
  const title = $derived(instance.title ?? name);

  const enabled = $derived(settings.sources.filter((s) => s.enabled));
  const itemsByUrl = $derived(Object.fromEntries(Object.entries(news.cache).map(([u, e]) => [u, e.items])));
  const shown = $derived(
    selectItems(
      settings.sources,
      itemsByUrl,
      {
        maxAgeHours: settings.maxAgeHours,
        muted: settings.muted,
        limit: settings.limit,
        perSource: settings.perSource,
        sourceId: tab === "all" ? undefined : tab,
      },
      now,
    ),
  );
  const problems = $derived(
    enabled.flatMap((s) => {
      const p = news.problems[s.url];
      return p ? [{ source: s, problem: p }] : [];
    }),
  );
  const anyLoading = $derived(enabled.some((s) => news.loading[s.url]));
  const unread = $derived(shown.filter((i) => !news.read[i.key]).length);

  const cards = $derived(settings.layout === "cards");
  /** Covers only when some article has a picture; one without gets its source's icon, so the row stays even. */
  const covers = $derived(cards && settings.showImages && shown.some((i) => i.image));
  /** The list style to go back to from cards. */
  let listLayout: NewsSettings["layout"] = "list";
  function toggleCards() {
    if (!cards) listLayout = settings.layout;
    update({ ...settings, layout: cards ? listLayout : "cards" });
  }

  function refreshStale(force = false) {
    const maxAge = settings.refreshMinutes * 60_000;
    for (const s of enabled) if (force || news.isStale(s.url, maxAge)) void news.refresh(s.url);
  }

  onMount(() => {
    void news.load().then(() => {
      refreshStale();
      // Drop cached feeds that no News widget on any page uses any more.
      const inUse = new Set(
        (store.dashboard?.pages ?? []).flatMap((p) =>
          p.widgets
            .filter((w) => w.type === "news")
            .flatMap((w) => ((w.settings.sources as { url: string }[] | undefined) ?? []).map((s) => s.url)),
        ),
      );
      if (inUse.size) news.prune(inUse);
    });
    // Hidden tabs do nothing: no re-render of the "5 min ago" times, no fetches (caught up on return).
    const timer = setInterval(() => {
      if (document.visibilityState !== "visible") return;
      now = Date.now();
      refreshStale();
    }, 60_000);
    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      now = Date.now();
      refreshStale();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  });

  // Newly added sources are fetched straight away.
  $effect(() => {
    for (const s of enabled) if (!news.cache[s.url] && !news.loading[s.url] && !news.problems[s.url]) void news.refresh(s.url);
  });

  // A tab for a source that was removed or disabled falls back to "All".
  $effect(() => {
    if (tab !== "all" && !enabled.some((s) => s.id === tab)) tab = "all";
  });

  async function allow(origin: string, url: string) {
    if (await news.requestAccess(origin)) await news.refresh(url);
  }

  function open(item: ShownItem) {
    news.setRead([item.key], true);
  }
</script>

<div class="news {settings.layout}">
  <div class="head">
    <div class="heading">
      {#if title}<span class="widget-title">{title}</span>{/if}
      {#if settings.sources.length}<span class="count muted">{unread ? t("news.newCount", { n: unread }) : t("news.allRead")}</span>{/if}
    </div>
    <div class="actions">
      {#if settings.sources.length}
        {@const view = t(cards ? "news.showList" : "news.showCards")}
        <button class="hf widget-action" title={view} aria-label={view} onclick={toggleCards}>
          <Icon name={cards ? "view-list" : "view-cards"} />
        </button>
        <button
          class="hf widget-action"
          title={t("news.refresh")}
          aria-label={t("news.refresh")}
          class:spin={anyLoading}
          onclick={() => refreshStale(true)}
        >
          <Icon name="refresh" />
        </button>
        <button
          class="hf widget-action"
          title={t("news.markAllRead")}
          aria-label={t("news.markAllRead")}
          onclick={() =>
            news.setRead(
              shown.map((i) => i.key),
              true,
            )}
        >
          <Icon name="check" />
        </button>
        <button
          class="hf widget-action"
          title={t("news.addSourceShort")}
          aria-label={t("news.addSourceShort")}
          onclick={() => (adding = true)}
        >
          <Icon name="plus" />
        </button>
      {/if}
      <button
        class="hf widget-action"
        title={t("widget.settingsTitle", { name })}
        aria-label={t("widget.settingsTitle", { name })}
        onclick={() => (ui.configuringId = instance.id)}
      >
        <Icon name="settings" />
      </button>
    </div>
  </div>
  {#if settings.sources.length === 0}
    <div class="empty">
      <p class="muted">{t("news.emptyIntro")}</p>
      <button class="btn primary" onclick={() => (adding = true)} disabled={editing}><Icon name="plus" /> {t("news.addSource")}</button>
    </div>
  {:else}
    {#if settings.groupBySource && enabled.length > 1}
      <div class="tabs" use:slidingIndicator={{ active: "button.active" }}>
        <button class="hf-in" class:active={tab === "all"} onclick={() => (tab = "all")}>{t("news.all")}</button>
        {#each enabled as s (s.id)}
          <button class="hf-in" class:active={tab === s.id} onclick={() => (tab = s.id)}>
            <span class="dot" style:background={s.color}></span>{s.title}
          </button>
        {/each}
      </div>
    {/if}

    {#each problems as { source, problem } (source.id)}
      <div class="problem">
        {#if problem.kind === "needs-permission"}
          <span>{@html t("news.needsPermission", { source: escapeHtml(source.title) })}</span>
          <button class="btn" onclick={() => allow(problem.origin, source.url)}>{t("news.allow")}</button>
        {:else}
          <span><strong>{source.title}</strong>: {problem.message}</span>
          <button class="btn" onclick={() => news.refresh(source.url)}>{t("news.retry")}</button>
        {/if}
      </div>
    {/each}

    <ul class="items">
      {#each shown as item, i (item.key)}
        {@const read = !!news.read[item.key]}
        <!-- New articles (after a refresh or a new source) rise in, a few at a time. -->
        <li class:read in:riseIn={{ delay: Math.min(i, 8) * 30, duration: 200 }}>
          <a
            class="hf-in"
            href={item.link}
            target={settings.newTab ? "_blank" : "_self"}
            rel="noreferrer"
            onclick={() => open(item)}
            onauxclick={() => open(item)}
            data-news-key={item.key}
            data-news-link={item.link}
            data-news-source={item.source.id}
            data-widget-id={instance.id}
            data-page-id={pageId}
          >
            {#if covers}
              <span class="cover">
                <span class="stand-in"><Favicon url={item.source.siteUrl ?? item.link} label={item.source.title} size={36} /></span>
                {#if item.image}
                  <img
                    src={item.image}
                    alt=""
                    loading="lazy"
                    referrerpolicy="no-referrer"
                    onerror={(e) => ((e.currentTarget as HTMLElement).style.display = "none")}
                  />
                {/if}
              </span>
            {:else if settings.showImages && item.image && settings.layout === "list"}
              <img
                class="thumb"
                src={item.image}
                alt=""
                loading="lazy"
                referrerpolicy="no-referrer"
                onerror={(e) => ((e.currentTarget as HTMLElement).style.display = "none")}
              />
            {/if}
            <span class="body">
              <span class="title">{item.title}</span>
              {#if settings.showSummary && item.summary && settings.layout !== "compact"}<span class="summary">{item.summary}</span>{/if}
              <span class="meta">
                {#if item.source.siteUrl}
                  <Favicon url={item.source.siteUrl} label={item.source.title} size={20} />
                {:else}
                  <span class="dot" style:background={item.source.color}></span>
                {/if}
                <span class="facts">
                  <span class="from">{item.source.title}</span>
                  {#if item.categories[0]}<span class="topic">{item.categories[0]}</span>{/if}
                  {#if item.published}<span class="ago">{timeAgo(item.published, now)}</span>{/if}
                </span>
              </span>
            </span>
          </a>
        </li>
      {:else}
        <li class="muted none">
          {anyLoading ? t("common.loading") : settings.maxAgeHours ? t("news.nothingInWindow") : t("news.noItems")}
        </li>
      {/each}
    </ul>
  {/if}
</div>

{#if adding}
  <AddSourceDialog
    existing={settings.sources}
    onadd={(sources) => update({ ...settings, sources: [...settings.sources, ...sources] })}
    onclose={() => (adding = false)}
  />
{/if}

<style>
  .news {
    display: flex;
    flex-direction: column;
    height: 100%;
    min-height: 0;
  }
  .empty {
    margin: auto;
    text-align: center;
  }
  /* Wraps on the narrowest widgets, so the buttons drop below the title instead of squeezing it out. */
  .head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    margin-bottom: 14px;
  }
  /* Text starts where the rows' content does (inside their 6px hover padding), mirroring the icons'
     6px inset in their buttons on the right. */
  .heading {
    flex: 1 1 110px;
    min-width: 0;
    display: flex;
    align-items: baseline;
    gap: 12px;
    padding-left: 6px;
    color: var(--muted);
  }
  .count {
    flex-shrink: 0;
    font-size: 15px;
  }
  .tabs {
    flex: none;
    margin-bottom: 8px;
    display: flex;
    gap: 4px;
    overflow-x: auto;
    scrollbar-width: none;
  }
  .tabs button {
    display: flex;
    align-items: center;
    gap: 5px;
    padding: 3px 10px;
    border: 1px solid var(--border);
    border-radius: 999px;
    background: none;
    font-size: 15px;
    white-space: nowrap;
    cursor: pointer;
  }
  .tabs button {
    position: relative;
  }
  /* The selected source's pill slides between them (lib/indicator.ts). */
  .tabs button.active {
    background: transparent;
    border-color: transparent;
    font-weight: 600;
  }
  .tabs :global(.slide-ind) {
    border-radius: 999px;
    background: color-mix(in srgb, var(--hf-color) 22%, transparent);
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: var(--hf-gap);
  }
  /* Only the icon turns, so the button's hover frame stays put. */
  .spin :global(svg) {
    animation: spin 1s linear infinite;
  }
  @keyframes spin {
    to {
      transform: rotate(360deg);
    }
  }
  .problem > span {
    flex: 1 1 120px;
    min-width: 0;
  }
  .problem {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    justify-content: space-between;
    /* A pill around the pill button, 6px from it on every side: concentric. */
    padding: 6px 6px 6px 14px;
    margin-bottom: 6px;
    border-radius: 23px;
    font-size: 15px;
    background: color-mix(in srgb, var(--warn) 15%, transparent);
  }
  .items {
    list-style: none;
    margin: 0;
    padding: 0;
    min-height: 0;
    flex: 1;
  }
  /* Rounding steps down inward: the row's hover frame (3px out) rounds less than the card (row: card
     less 4px), and the thumbnail, 6px in, is concentric with the row. */
  li a {
    --row-r: max(6px, calc(var(--radius) - 4px));
    display: flex;
    gap: 10px;
    padding: 6px;
    border-radius: var(--row-r);
    text-decoration: none;
  }
  li a:hover {
    background: var(--input-bg);
  }
  li {
    transition: opacity 0.25s var(--ease-out);
  }
  li.read {
    opacity: 0.55;
  }
  .none {
    padding: 12px 6px;
    font-size: 15px;
  }
  .body {
    display: flex;
    flex-direction: column;
    gap: 3px;
    min-width: 0;
  }
  .title {
    font-size: 15px;
    font-weight: 600;
    line-height: 1.3;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }
  li.read .title {
    font-weight: 500;
  }
  .summary {
    font-size: 15px;
    color: var(--muted);
    display: -webkit-box;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }
  .meta {
    display: flex;
    align-items: center;
    gap: 5px;
    font-size: 15px;
    color: var(--muted);
    white-space: nowrap;
    overflow: hidden;
  }
  /* Source · topic · time. Short of room, the topic gives way first and the time always shows. */
  .facts {
    display: flex;
    min-width: 0;
  }
  .from,
  .topic {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .topic {
    flex-shrink: 20;
  }
  .ago {
    flex-shrink: 0;
  }
  .topic::before,
  .ago::before {
    content: "·";
    margin: 0 0.4em;
  }
  .dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    flex-shrink: 0;
  }
  /* As tall as the row's text (54px at least), so it sits 6px from the row's edge on every side. */
  .thumb {
    width: 72px;
    min-height: 54px;
    align-self: stretch;
    object-fit: cover;
    border-radius: max(3px, calc(var(--row-r) - 6px));
    flex-shrink: 0;
    background: var(--input-bg);
  }
  /* Cards: as many columns as the widget's own width holds (one on narrow widgets), equal heights per row. */
  .cards .items {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 210px), 1fr));
    /* Never stretched to the widget: it measures this height to fit itself, so it could not shrink again. */
    align-content: start;
    gap: 12px;
  }
  .cards li {
    container-type: inline-size;
  }
  .cards .none {
    grid-column: 1 / -1;
  }
  .cards li a {
    box-sizing: border-box;
    height: 100%;
    flex-direction: column;
    gap: 0;
    padding: 0;
    background: var(--input-bg);
    overflow: hidden;
    isolation: isolate;
  }
  /* Under the row's own content, so the row's hover line is drawn over the picture. */
  .cover {
    position: relative;
    z-index: -1;
    flex-shrink: 0;
    aspect-ratio: 16 / 9;
    background: var(--input-bg);
  }
  .cover img {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  .stand-in {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    opacity: 0.6;
  }
  .cards .body {
    flex: 1;
    gap: 6px;
    padding: 10px 12px 12px;
  }
  .cards .title,
  .cards .summary {
    overflow-wrap: anywhere;
    -webkit-line-clamp: 3;
    line-clamp: 3;
  }
  /* At the foot of the card, so it lines up along a row whatever the headlines' lengths. */
  .cards .meta {
    margin-top: auto;
  }
  @container (max-width: 270px) {
    .cards .topic {
      display: none;
    }
  }
  /* Too narrow for the source's name: its icon or colour stands for it. */
  @container (max-width: 160px) {
    .cards .from,
    .cards .ago::before {
      display: none;
    }
  }
  .compact li a {
    padding: 4px;
  }
  .compact .thumb {
    border-radius: max(3px, calc(var(--row-r) - 4px));
  }
  .compact .title {
    -webkit-line-clamp: 1;
    line-clamp: 1;
    font-weight: 500;
  }
</style>

<script lang="ts">
  import { newId } from "@/lib/schema";
  import Favicon from "@/components/Favicon.svelte";
  import Modal from "@/components/Modal.svelte";
  import { escapeHtml } from "@/lib/util";
  import { discoverFeeds, type Candidate, type Discovery } from "./discover";
  import { originPattern } from "./fetcher";
  import { SOURCE_COLORS, SUGGESTED_FEEDS, type NewsSource } from "./schema";
  import { browserDeps, news } from "./state.svelte";
  import { t } from "@/lib/i18n.svelte";

  let { existing, onadd, onclose }: { existing: NewsSource[]; onadd: (sources: NewsSource[]) => void; onclose: () => void } = $props();

  let input = $state("");
  let busy = $state(false);
  let result = $state<Discovery | null>(null);
  let picked = $state<Record<string, boolean>>({});

  // svelte-ignore state_referenced_locally
  const have = new Set(existing.map((s) => s.url));
  const suggestions = Object.entries(
    Object.groupBy(
      SUGGESTED_FEEDS.filter((s) => !have.has(s.url)),
      (s) => s.topic,
    ),
  );
  const hostOf = (u: string) => new URL(u.replace("/*", "/")).hostname;

  /** "Example RSS: Latest" → "Example: Latest"; suggested feeds keep their short name. */
  function sourceTitle(c: { url: string; title: string }): string {
    const suggested = SUGGESTED_FEEDS.find((s) => s.url === c.url);
    if (suggested) return suggested.title;
    const cleaned = c.title
      .replace(/\bRSS\b\s*/i, "")
      .replace(/\s+:/, ":")
      .replace(/^[:\s–-]+|[:\s–-]+$/g, "")
      .trim();
    return cleaned || c.title;
  }

  async function find(value = input) {
    input = value;
    if (!value.trim()) return;
    busy = true;
    result = null;
    try {
      result = await discoverFeeds(value, browserDeps);
      picked = Object.fromEntries(result.candidates.map((c) => [c.url, c.status === "ok" && !have.has(c.url)]));
    } finally {
      busy = false;
    }
  }

  /** Clicked "Allow access": ask the browser, then look again. */
  async function allow(origin: string) {
    if (await news.requestAccess(origin)) await find();
  }

  function add() {
    const chosen = (result?.candidates ?? []).filter(
      (c): c is Extract<Candidate, { status: "ok" }> => c.status === "ok" && !!picked[c.url],
    );
    let colour = existing.length;
    onadd(
      chosen.map((c) => ({
        id: newId("src"),
        url: c.url,
        title: sourceTitle(c),
        siteUrl: c.siteUrl,
        color: SOURCE_COLORS[colour++ % SOURCE_COLORS.length]!,
        enabled: true,
        categories: [],
      })),
    );
    onclose();
  }

  const chosenCount = $derived(Object.values(picked).filter(Boolean).length);
</script>

<Modal title={t("news.dialogTitle")} {onclose} width={560}>
  <form
    class="row"
    onsubmit={(e) => {
      e.preventDefault();
      void find();
    }}
  >
    <!-- svelte-ignore a11y_autofocus -->
    <input class="input grow" placeholder={t("news.inputPlaceholder")} bind:value={input} autofocus />
    <button class="btn primary" type="submit" disabled={busy || !input.trim()}>{busy ? t("news.looking") : t("news.findFeeds")}</button>
  </form>

  {#if !result && !busy && suggestions.length}
    <h3 class="section">{t("news.suggestions")}</h3>
    <div class="topics">
      {#each suggestions as [topic, feeds] (topic)}
        <span class="topic muted" id="topic-{topic}">{t(`news.topic.${feeds[0]!.topic}`)}</span>
        <div class="chips" role="group" aria-labelledby="topic-{topic}">
          {#each feeds as s (s.url)}
            <button class="btn" onclick={() => find(s.url)}>{s.title}</button>
          {/each}
        </div>
      {/each}
    </div>
    <p class="hint muted">{t("news.tip")}</p>
  {/if}

  {#if result?.blocked}
    <div class="notice">
      <p>{@html t("news.permissionToLook", { host: escapeHtml(hostOf(result.blocked)) })}</p>
      <button class="btn primary" onclick={() => allow(result!.blocked!)}>
        {t("news.allowAccessTo", { host: hostOf(result.blocked) })}
      </button>
    </div>
  {:else if result?.error}
    <p class="error">{result.error}</p>
  {/if}

  {#if result?.candidates.length}
    <h3 class="section">{t("news.feedsFound")}</h3>
    <div class="list">
      {#each result.candidates as c (c.url)}
        {#if c.status === "ok"}
          <label class="cand" class:dim={have.has(c.url)}>
            <input type="checkbox" bind:checked={picked[c.url]} disabled={have.has(c.url)} />
            <Favicon live url={c.siteUrl ?? c.url} label={c.title} size={22} />
            <span class="grow text">
              <strong>{c.title}</strong>
              <span class="muted small">
                {t("news.itemCount", { n: c.itemCount })}{c.categories.length
                  ? ` · ${t("news.categoryCount", { n: c.categories.length })}`
                  : ""}{have.has(c.url) ? ` · ${t("news.alreadyAdded")}` : ""}
              </span>
              {#if c.newest}<span class="small newest">{t("news.latest", { title: c.newest })}</span>{/if}
              <span class="muted small url">{c.url}</span>
            </span>
          </label>
        {:else}
          <div class="cand">
            <span class="grow text">
              <strong>{hostOf(c.origin)}</strong>
              <span class="muted small url">{c.url}</span>
            </span>
            <button class="btn" onclick={() => allow(originPattern(c.url))}>{t("news.allowAccess")}</button>
          </div>
        {/if}
      {/each}
    </div>
  {/if}

  {#snippet footer()}
    <button class="btn" onclick={onclose}>{t("common.cancel")}</button>
    <button class="btn primary" disabled={!chosenCount} onclick={add}>
      {chosenCount ? t("news.addFeeds", { n: chosenCount }) : t("news.addFeedsNone")}
    </button>
  {/snippet}
</Modal>

<style>
  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  .topics {
    display: grid;
    grid-template-columns: max-content 1fr;
    gap: 8px 16px;
    align-items: baseline;
    margin-bottom: 12px;
  }
  @media (max-width: 480px) {
    .topics {
      grid-template-columns: 1fr;
    }
    .topic:not(:first-child) {
      margin-top: 8px;
    }
  }
  .hint {
    font-size: 15px;
  }
  .notice {
    margin-top: 14px;
    padding: 12px;
    border-radius: 10px;
    background: color-mix(in srgb, var(--hf-color) 12%, transparent);
  }
  .notice p {
    margin: 0 0 10px;
  }
  .list {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .cand {
    display: flex;
    align-items: flex-start;
    gap: 10px;
    padding: 10px;
    border: 1px solid var(--border);
    border-radius: 10px;
    cursor: pointer;
  }
  .cand.dim {
    opacity: 0.6;
  }
  .cand input {
    margin-top: 4px;
  }
  .text {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }
  .small {
    font-size: 15px;
  }
  .newest,
  .url {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
</style>

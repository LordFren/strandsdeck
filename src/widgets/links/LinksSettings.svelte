<script lang="ts">
  import Icon from "@/components/Icon.svelte";
  import { browser } from "wxt/browser";
  import { newId } from "@/lib/schema";
  import { moveItem, normalizeUrl, safeLink } from "@/lib/util";
  import type { LinksSettings } from "./schema";
  import { t } from "@/lib/i18n.svelte";
  import Select from "@/components/Select.svelte";

  let { settings = $bindable() }: { settings: LinksSettings } = $props();

  interface Folder {
    id: string;
    path: string;
    links: { title: string; url: string }[];
  }
  let folders = $state<Folder[] | null>(null);
  let bookmarkError = $state("");

  function add() {
    settings.links.push({ id: newId("l"), title: "", url: "" });
  }

  async function loadBookmarks() {
    bookmarkError = "";
    try {
      const granted = await browser.permissions.request({ permissions: ["bookmarks"] });
      if (!granted) {
        bookmarkError = t("links.noBookmarkAccess");
        return;
      }
      const tree = await browser.bookmarks.getTree();
      const out: Folder[] = [];
      const walk = (node: (typeof tree)[number], path: string) => {
        const children = node.children ?? [];
        const links = children.filter((c) => safeLink(c.url)).map((c) => ({ title: c.title, url: c.url! }));
        if (links.length) out.push({ id: node.id, path: path || t("links.bookmarks"), links });
        for (const c of children) if (!c.url) walk(c, path ? `${path} / ${c.title}` : c.title);
      };
      for (const root of tree) walk(root, "");
      folders = out;
    } catch (err) {
      bookmarkError = (err as Error).message;
    }
  }

  function importFolder(f: Folder) {
    const existing = new Set(settings.links.map((l) => l.url));
    for (const l of f.links) {
      if (!existing.has(l.url)) settings.links.push({ id: newId("l"), title: l.title, url: l.url });
    }
    folders = null;
  }
</script>

<div class="row" style="margin-bottom: 12px">
  <label class="field grow">
    <span>{t("links.layout")}</span>
    <Select
      bind:value={settings.layout}
      label={t("links.layout")}
      options={[
        { value: "tiles" as const, label: t("links.tiles") },
        { value: "list" as const, label: t("links.list") },
      ]}
    />
  </label>
  <label class="field grow">
    <span>{t("links.iconSize", { size: settings.iconSize })}</span>
    <input type="range" min="20" max="96" step="4" bind:value={settings.iconSize} />
  </label>
</div>
<label class="check"><input type="checkbox" bind:checked={settings.newTab} /> {t("links.newTab")}</label>
<label class="check"><input type="checkbox" bind:checked={settings.showAdd} /> {t("links.showAdd")}</label>

<h3 class="section">{t("links.count", { n: settings.links.length })}</h3>
<div class="list">
  {#each settings.links as link, i (link.id)}
    <div class="row item">
      <input class="input icon" placeholder="Emoji" title={t("links.iconTitle")} bind:value={link.icon} />
      <input class="input title" placeholder={t("common.title")} bind:value={link.title} />
      <input class="input grow" placeholder="https://…" bind:value={link.url} onblur={() => (link.url = normalizeUrl(link.url))} />
      <button class="btn icon" title={t("common.moveUp")} onclick={() => moveItem(settings.links, i, -1)} disabled={i === 0}>
        <Icon name="arrow-up" />
      </button>
      <button
        class="btn icon"
        title={t("common.moveDown")}
        onclick={() => moveItem(settings.links, i, 1)}
        disabled={i === settings.links.length - 1}
      >
        <Icon name="arrow-down" />
      </button>
      <button class="btn icon danger" title={t("common.remove")} onclick={() => settings.links.splice(i, 1)}><Icon name="close" /></button>
    </div>
  {/each}
</div>
<div class="row spaced">
  <button class="btn" onclick={add}>{t("links.addLink")}</button>
  <button class="btn" onclick={loadBookmarks}>{t("links.importBookmarks")}</button>
</div>
{#if bookmarkError}<p class="error">{bookmarkError}</p>{/if}
{#if folders}
  <div class="folders card">
    <div class="row">
      <strong class="grow">{t("links.pickFolder")}</strong><button class="btn" onclick={() => (folders = null)}>{t("common.close")}</button>
    </div>
    {#each folders as f (f.id)}
      <button class="hf folder" onclick={() => importFolder(f)}>
        <span class="grow row-icon"><Icon name="folder" />{f.path}</span><span class="muted">{f.links.length}</span>
      </button>
    {:else}
      <p class="muted">{t("links.noBookmarks")}</p>
    {/each}
  </div>
{/if}

<style>
  .list {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .icon {
    width: 56px;
    text-align: center;
    flex-shrink: 0;
  }
  .title {
    width: 150px;
    flex-shrink: 0;
  }
  .folders {
    margin-top: 10px;
    padding: 10px;
    max-height: 260px;
    overflow: auto;
  }
  .row-icon {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .folder {
    display: flex;
    align-items: center;
    width: 100%;
    padding: 6px 8px;
    border: 0;
    background: none;
    border-radius: 6px;
    cursor: pointer;
    text-align: left;
  }
  .folder:hover {
    background: var(--input-bg);
  }
</style>

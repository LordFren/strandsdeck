<script lang="ts">
  import { onMount } from "svelte";
  import { browser } from "wxt/browser";
  import type { LinkTarget } from "@/lib/favourites";
  import Favicon from "@/components/Favicon.svelte";
  import { readLocal } from "@/lib/dashboard-io";
  import { startShine } from "@/lib/shine";
  import { currentTargets, isAddable, quickAdd, type QuickAddResult } from "@/lib/quick-add";
  import { applyTheme } from "@/lib/theme";
  import { escapeHtml, normalizeUrl, safeLink } from "@/lib/util";
  import { i18n, t } from "@/lib/i18n.svelte";
  import Select from "@/components/Select.svelte";

  const NEW_LIST = "__new__";

  let url = $state("");
  let title = $state("");
  let targets = $state<LinkTarget[]>([]);
  let firstPageId = $state("");
  let target = $state(NEW_LIST);
  let busy = $state(false);
  let result = $state<QuickAddResult | null>(null);
  let error = $state("");
  let ready = $state(false);
  /** The icon the browser shows for the tab, to keep with the favourite. */
  let tabIcon: { url: string; icon?: string } | undefined;

  onMount(async () => {
    startShine();
    const d = await readLocal();
    applyTheme(d.theme);
    i18n.set(d.language);
    document.documentElement.lang = i18n.locale;
    firstPageId = d.pages[0]!.id;
    targets = await currentTargets();
    target = targets[0] ? `${targets[0].pageId}/${targets[0].widgetId}` : NEW_LIST;

    // ?url=&title= lets other pages (and tests) prefill the form; otherwise use the tab the button was clicked on.
    const params = new URLSearchParams(location.search);
    if (params.has("url")) {
      url = params.get("url") ?? "";
      title = params.get("title") ?? "";
    } else {
      const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
      if (isAddable(tab?.url)) {
        url = tab.url;
        title = tab.title ?? "";
        tabIcon = { url: tab.url, icon: tab.favIconUrl };
      }
    }
    ready = true;
  });

  async function add(e: SubmitEvent) {
    e.preventDefault();
    error = "";
    if (!safeLink(normalizeUrl(url))) {
      error = t("link.enterAddress");
      return;
    }
    busy = true;
    try {
      const [pageId, widgetId] = target === NEW_LIST ? [firstPageId, undefined] : target.split("/");
      result = await quickAdd(
        { url, title, favIconUrl: url === tabIcon?.url ? tabIcon.icon : undefined },
        { pageId: pageId!, widgetId, newList: target === NEW_LIST },
      );
      if (result.added) setTimeout(() => window.close(), 1200);
    } catch (err) {
      error = (err as Error).message;
    } finally {
      busy = false;
    }
  }
</script>

<main>
  <header>
    <img src="/icon/32.png" alt="" width="20" height="20" />
    <h1>{t("popup.title")}</h1>
  </header>

  {#if !ready}
    <p class="muted">{t("common.loading")}</p>
  {:else if result}
    <p class="done" class:dup={result.duplicate}>
      {#if result.duplicate}
        {@html t("popup.alreadyIn", { list: escapeHtml(result.label) })}
      {:else}
        {@html t("popup.addedTo", { list: escapeHtml(result.label) })}
      {/if}
    </p>
    <div class="row">
      <button class="btn" onclick={() => (result = null)}>{t("popup.addAnother")}</button>
      <span class="grow"></span>
      <button class="btn" onclick={() => void browser.tabs.create({}).then(() => window.close())}>{t("popup.open")}</button>
    </div>
  {:else}
    <form onsubmit={add}>
      <div class="row preview">
        <Favicon live url={normalizeUrl(url) || "https://example.com"} label={title || url} size={32} />
        <label class="field grow">
          <span>{t("common.title")}</span>
          <input class="input" bind:value={title} placeholder={t("link.titlePlaceholder")} />
        </label>
      </div>
      <label class="field">
        <span>{t("link.address")}</span>
        <input class="input" bind:value={url} placeholder="https://…" />
        {#if !url}<span class="hint muted">{t("popup.cantAdd")}</span>{/if}
      </label>
      <label class="field">
        <span>{t("link.addTo")}</span>
        <Select
          bind:value={target}
          label={t("link.addTo")}
          options={[
            ...targets.map((tg) => ({ value: `${tg.pageId}/${tg.widgetId}`, label: tg.label })),
            { value: NEW_LIST, label: t("popup.newList", { name: t("default.favouritesTitle") }) },
          ]}
        />
      </label>
      {#if error}<p class="error">{error}</p>{/if}
      <button class="btn primary add" type="submit" disabled={busy}>{busy ? t("popup.adding") : t("link.addTitle")}</button>
    </form>
  {/if}
</main>

<style>
  :global(body) {
    width: 340px;
    min-height: 0;
  }
  main {
    padding: 14px 16px 16px;
  }
  header {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 12px;
  }
  h1 {
    margin: 0;
    font-size: 15px;
  }
  .preview {
    align-items: flex-end;
    gap: 12px;
  }
  .preview :global(.fav) {
    margin-bottom: 16px;
  }
  .add {
    width: 100%;
    justify-content: center;
    padding: 8px;
  }
  .done {
    line-height: 1.5;
  }
  .done.dup {
    color: var(--warn);
  }
</style>

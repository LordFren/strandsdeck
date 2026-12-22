<script lang="ts">
  import { store } from "@/lib/dashboard.svelte";
  import { addFavourite, getFavourite, linkTargets, makeFavourite, updateFavourite } from "@/lib/favourites";
  import type { LinkEditorState } from "@/lib/ui.svelte";
  import { siteIcons } from "@/lib/site-icons.svelte";
  import { normalizeUrl, safeLink } from "@/lib/util";
  import ColorPicker from "./ColorPicker.svelte";
  import Favicon from "./Favicon.svelte";
  import Modal from "./Modal.svelte";
  import { t } from "@/lib/i18n.svelte";
  import Select from "@/components/Select.svelte";

  let { editor, currentPageId, onclose }: { editor: LinkEditorState; currentPageId: string; onclose: () => void } = $props();

  const NEW_LIST = "__new__";

  // The editor works on a snapshot taken when it opens.
  // svelte-ignore state_referenced_locally
  const initial = editor;
  const existing = initial.mode === "edit" ? getFavourite(store.dashboard!, initial.ref) : undefined;
  const targets = linkTargets(store.dashboard!);

  let title = $state(existing?.title ?? (initial.mode === "add" ? (initial.initial?.title ?? "") : ""));
  let url = $state(existing?.url ?? (initial.mode === "add" ? (initial.initial?.url ?? "") : ""));
  let icon = $state(existing?.icon ?? "");
  /** Tile background: "" = automatic. */
  let bg = $state(existing?.bg ?? "");
  const PLATES = [
    { value: "", label: "link.bgAuto" },
    { value: "#ffffff", label: "link.bgWhite" },
    { value: "#1c1c21", label: "link.bgDark" },
  ] as const;
  const customBg = $derived(!!bg && !PLATES.some((p) => p.value === bg));
  let target = $state(pickTarget());
  let error = $state("");

  function pickTarget(): string {
    if (initial.mode !== "add") return "";
    const want = initial.target;
    const match =
      targets.find((t) => t.widgetId === want?.widgetId) ?? targets.find((t) => t.pageId === (want?.pageId ?? currentPageId)) ?? targets[0];
    return match ? `${match.pageId}/${match.widgetId}` : NEW_LIST;
  }

  const preview = $derived(normalizeUrl(url));

  function save(e: SubmitEvent) {
    e.preventDefault();
    if (!safeLink(normalizeUrl(url))) {
      error = t("link.enterAddress");
      return;
    }
    if (initial.mode === "edit") {
      siteIcons.withOffer(() => store.update((d) => void updateFavourite(d, initial.ref, { title, url, icon, bg })));
    } else {
      const fav = makeFavourite({ url, title, icon, bg });
      const [pageId, widgetId] = target === NEW_LIST ? [currentPageId, undefined] : target.split("/");
      siteIcons.withOffer(() =>
        store.update((d) => void addFavourite(d, fav, { pageId: pageId!, widgetId, newList: target === NEW_LIST })),
      );
    }
    onclose();
  }
</script>

<Modal title={initial.mode === "edit" ? t("link.editTitle") : t("link.addTitle")} {onclose} width={480}>
  <form id="link-editor" onsubmit={save}>
    <div class="row head">
      <Favicon live url={preview || "https://example.com"} icon={icon || undefined} bg={bg || undefined} label={title || url} size={40} />
      <label class="field grow">
        <span>{t("common.title")}</span>
        <input class="input" placeholder={t("link.titlePlaceholder")} bind:value={title} />
      </label>
    </div>
    <label class="field">
      <span>{t("link.address")}</span>
      <!-- svelte-ignore a11y_autofocus -->
      <input class="input" placeholder={t("link.addressPlaceholder")} bind:value={url} autofocus={initial.mode === "add"} />
    </label>
    <label class="field">
      <span>{t("link.icon")}</span>
      <input class="input" placeholder={t("link.iconPlaceholder")} bind:value={icon} />
    </label>
    <div class="field">
      <span id="tile-bg-label">{t("link.tileBg")}</span>
      <div class="plates" role="radiogroup" aria-labelledby="tile-bg-label">
        {#each PLATES as p (p.value)}
          <button
            type="button"
            class="hf plate"
            class:auto={!p.value}
            class:active={bg === p.value}
            role="radio"
            aria-checked={bg === p.value}
            aria-label={t(p.label)}
            title={t(p.label)}
            style:background={p.value || undefined}
            onclick={() => (bg = p.value)}
          ></button>
        {/each}
        <ColorPicker value={customBg ? bg : "#3b82f6"} onchange={(c) => (bg = c)}>
          {#snippet trigger(toggle)}
            <button
              type="button"
              class="hf plate custom"
              class:active={customBg}
              role="radio"
              aria-checked={customBg}
              aria-label={t("link.bgCustom")}
              title={t("link.bgCustom")}
              style:background={customBg ? bg : undefined}
              onclick={toggle}
            ></button>
          {/snippet}
        </ColorPicker>
        <span class="muted plate-name">{customBg ? bg : t(PLATES.find((p) => p.value === bg)?.label ?? "link.bgAuto")}</span>
      </div>
    </div>
    {#if initial.mode === "add"}
      <label class="field">
        <span>{t("link.addTo")}</span>
        <Select
          bind:value={target}
          label={t("link.addTo")}
          options={[
            ...targets.map((tg) => ({ value: `${tg.pageId}/${tg.widgetId}`, label: tg.label })),
            { value: NEW_LIST, label: t("link.newList", { name: t("default.favouritesTitle") }) },
          ]}
        />
      </label>
    {/if}
    {#if error}<p class="error">{error}</p>{/if}
  </form>

  {#snippet footer()}
    <button class="btn" type="button" onclick={onclose}>{t("common.cancel")}</button>
    <button class="btn primary" type="submit" form="link-editor">{initial.mode === "edit" ? t("common.save") : t("common.add")}</button>
  {/snippet}
</Modal>

<style>
  .head {
    align-items: flex-end;
    gap: 14px;
  }
  .head :global(.fav) {
    margin-bottom: 14px;
  }
  .plates {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: var(--hf-gap);
    margin-bottom: 14px;
  }
  /* Same squircle as the tiles (22% corners), so each swatch previews the plate itself. */
  .plate {
    width: 30px;
    height: 30px;
    padding: 0;
    border: 0;
    border-radius: 22%;
    cursor: pointer;
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--fg) 28%, transparent);
  }
  .plate.auto {
    background: linear-gradient(135deg, #fff 50%, #1c1c21 50%);
  }
  .plate.custom:not(.active) {
    background: conic-gradient(#f43f5e, #f59e0b, #10b981, #06b6d4, #6366f1, #a855f7, #f43f5e);
  }
  .plate.active {
    box-shadow:
      inset 0 0 0 1px color-mix(in srgb, var(--fg) 28%, transparent),
      0 0 0 2px rgb(var(--card-rgb)),
      0 0 0 4px var(--ink);
  }
  .plate-name {
    margin-left: 4px;
  }
</style>

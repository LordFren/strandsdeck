<script lang="ts">
  import { findPage } from "@/lib/schema";
  import { store } from "@/lib/dashboard.svelte";
  import { addPage, duplicatePage, removePage, setStartPage, updatePage } from "@/lib/pages";
  import { PAGE_ICONS } from "@/lib/icons.generated";
  import { pageIconValue } from "@/lib/page-icons";
  import PageGlyph from "./PageGlyph.svelte";
  import { ui } from "@/lib/ui.svelte";
  import Icon from "./Icon.svelte";
  import Modal from "./Modal.svelte";
  import { t } from "@/lib/i18n.svelte";

  let { editor, onclose }: { editor: { mode: "new" } | { mode: "edit"; id: string }; onclose: () => void } = $props();

  const d = $derived(store.dashboard!);
  // svelte-ignore state_referenced_locally
  const existing = editor.mode === "edit" ? findPage(d, editor.id) : undefined;

  let name = $state(existing?.name ?? "");
  let icon = $state(existing?.icon ?? "");
  // svelte-ignore state_referenced_locally
  let isStart = $state(!!existing && d.startPage === existing.id);

  const placeholder = $derived(editor.mode === "new" ? t("page.placeholderNew", { n: d.pages.length + 1 }) : t("page.placeholderName"));

  function save(e?: SubmitEvent) {
    e?.preventDefault();
    let id: string;
    if (editor.mode === "new") {
      id = addPage(name || placeholder);
      updatePage(id, { icon });
    } else {
      id = editor.id;
      updatePage(id, { name, icon });
    }
    if (isStart) setStartPage(id);
    else if (d.startPage === id) setStartPage("");
    onclose();
  }

  function duplicate() {
    if (editor.mode !== "edit") return;
    const id = duplicatePage(editor.id);
    if (id) ui.selectPage(id);
    onclose();
  }

  function remove() {
    if (editor.mode === "edit" && removePage(editor.id)) onclose();
  }
</script>

<Modal title={editor.mode === "new" ? t("page.newTitle") : t("page.editTitle")} width={460} {onclose}>
  <form id="page-form" onsubmit={save}>
    <div class="head">
      <span class="glyph" aria-hidden="true"><PageGlyph page={{ name: name || placeholder, icon }} size={26} /></span>
      <label class="field grow">
        <span>{t("common.name")}</span>
        <!-- svelte-ignore a11y_autofocus -->
        <input class="input" bind:value={name} {placeholder} maxlength="60" autofocus />
      </label>
    </div>

    <div class="field">
      <span>{t("common.icon")}</span>
      <div class="icons">
        <button type="button" class="hf ico" class:active={!icon} title={t("page.useInitials")} onclick={() => (icon = "")}>Aa</button>
        {#each PAGE_ICONS as name (name)}
          {@const value = pageIconValue(name)}
          <button type="button" class="hf ico" class:active={icon === value} aria-label={name} onclick={() => (icon = value)}>
            <Icon {name} />
          </button>
        {/each}
      </div>
    </div>

    <div class="group">
      <label class="setting">
        <span class="text">
          <strong>{t("page.startTitle")}</strong>
          <small>{t("page.startHint")}</small>
        </span>
        <span class="control"><input type="checkbox" class="switch" bind:checked={isStart} /></span>
      </label>
    </div>
  </form>

  {#snippet footer()}
    {#if editor.mode === "edit"}
      <button class="btn danger" disabled={d.pages.length === 1} onclick={remove}><Icon name="trash" /> {t("common.delete")}</button>
      <button class="btn" onclick={duplicate}><Icon name="copy" /> {t("common.duplicate")}</button>
    {/if}
    <span class="grow"></span>
    <button class="btn" onclick={onclose}>{t("common.cancel")}</button>
    <button class="btn primary" type="submit" form="page-form">{editor.mode === "new" ? t("page.create") : t("common.save")}</button>
  {/snippet}
</Modal>

<style>
  .head {
    display: flex;
    align-items: flex-end;
    gap: 14px;
  }
  .glyph {
    display: grid;
    place-items: center;
    flex-shrink: 0;
    width: 52px;
    height: 52px;
    margin-bottom: 14px;
    border-radius: 16px;
    background: var(--ink);
    color: var(--ink-fg);
    font-size: 20px;
    font-weight: 600;
    letter-spacing: 0;
  }
  .icons {
    display: flex;
    flex-wrap: wrap;
    gap: var(--hf-gap);
  }
  .ico {
    display: grid;
    place-items: center;
    width: 36px;
    height: 36px;
    padding: 0;
    border: 0;
    border-radius: 10px;
    background: var(--input-bg);
    color: var(--fg);
    cursor: pointer;
  }
  .ico:first-child {
    font-size: 15px;
    font-weight: 600;
  }
  .ico.active {
    background: rgb(var(--card-rgb));
    box-shadow: 0 0 0 2px var(--ink);
  }
  label.setting {
    cursor: pointer;
  }
</style>

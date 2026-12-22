<script lang="ts">
  import Icon from "@/components/Icon.svelte";
  import { renderMarkdown } from "./markdown";
  import type { WidgetProps } from "../types";
  import { t } from "@/lib/i18n.svelte";

  let { settings, update }: WidgetProps<{ text: string; fontSize: number }> = $props();

  let editing = $state(false);
  let draft = $state("");
  let textarea = $state<HTMLTextAreaElement>();

  const html = $derived(renderMarkdown(settings.text));

  function start() {
    draft = settings.text;
    editing = true;
    queueMicrotask(() => textarea?.focus());
  }

  function save() {
    editing = false;
    if (draft !== settings.text) update({ ...settings, text: draft });
  }

  function onkeydown(e: KeyboardEvent) {
    if (e.key === "Escape") {
      editing = false;
    } else if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
      save();
    }
  }

  // Links inside notes should behave like normal links.
  function onclick(e: MouseEvent) {
    const a = (e.target as HTMLElement).closest("a");
    if (a) a.target = "_blank";
  }
</script>

<div class="notes" style:font-size="{Math.max(15, settings.fontSize)}px">
  {#if editing}
    <textarea bind:this={textarea} bind:value={draft} onblur={save} {onkeydown} placeholder={t("notes.placeholder")}></textarea>
  {:else}
    <!-- svelte-ignore a11y_no_static_element_interactions, a11y_click_events_have_key_events -->
    <div class="md" ondblclick={start} {onclick} title={t("notes.doubleClick")}>
      {#if settings.text.trim()}
        {@html html}
      {:else}
        <p class="muted">{t("notes.empty")}</p>
      {/if}
    </div>
    <button class="edit-btn" onclick={start} title={t("common.edit")}><Icon name="edit" /></button>
  {/if}
</div>

<style>
  .notes {
    position: relative;
    height: 100%;
  }
  textarea {
    width: 100%;
    height: 100%;
    resize: none;
    border: 0;
    outline: none;
    background: transparent;
    font-family: var(--font);
    font-variant-numeric: tabular-nums;
    font-size: max(15px, 0.92em);
  }
  .md {
    height: 100%;
    overflow: auto;
    line-height: 1.5;
  }
  .md :global(:first-child) {
    margin-top: 0;
  }
  .md :global(h1),
  .md :global(h2),
  .md :global(h3) {
    font-size: 1.1em;
    margin: 0.6em 0 0.3em;
  }
  .md :global(ul),
  .md :global(ol) {
    padding-left: 1.3em;
  }
  .md :global(code) {
    background: var(--input-bg);
    padding: 1px 4px;
    border-radius: 4px;
  }
  .md :global(a) {
    color: var(--accent-text);
  }
  .edit-btn {
    position: absolute;
    top: 0;
    right: 0;
    border: 0;
    background: none;
    opacity: 0;
    cursor: pointer;
    color: var(--muted);
  }
  .notes:hover .edit-btn {
    opacity: 1;
  }
</style>

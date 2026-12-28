<script lang="ts">
  import type { WidgetProps } from "../types";
  import type { EmbedSettings } from "./index";
  import { t } from "@/lib/i18n.svelte";
  import { normalizeUrl, webUrl } from "@/lib/util";

  /** Everything an embedded page normally does (scripts, forms, pop-ups, downloads), except taking over the whole tab. */
  const SANDBOX = "allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox allow-downloads allow-presentation";
  const OWN_STORAGE = " allow-same-origin allow-storage-access-by-user-activation";
  /**
   * Without cookies, Chromium gives the page a throwaway storage and sends none of the user's cookies. Firefox can't:
   * there the page only loses its own origin, so its scripts have no cookies or storage, but its server still gets cookies.
   */
  const THROWAWAY = "credentialless" in HTMLIFrameElement.prototype;

  let { settings }: WidgetProps<EmbedSettings> = $props();
  let nonce = $state(0);

  // Reloads only while the tab is visible: a background tab doesn't reload the page every few minutes,
  // and one that was hidden past its time reloads as soon as it is shown again.
  $effect(() => {
    if (!settings.refreshMinutes) return;
    const every = settings.refreshMinutes * 60_000;
    let last = Date.now();
    const due = () => {
      if (document.visibilityState !== "visible" || Date.now() - last < every) return;
      last = Date.now();
      nonce++;
    };
    const timer = setInterval(due, Math.min(every, 60_000));
    document.addEventListener("visibilitychange", due);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", due);
    };
  });

  /** Web pages only, whatever an imported backup says. */
  const src = $derived(webUrl(normalizeUrl(settings.url)));

  // Spread, because Svelte's types don't know the attribute. It has to be there before the address is.
  const privacy = $derived(THROWAWAY && !settings.cookies ? { credentialless: true } : {});

  const inv = $derived(100 / settings.zoom);
  const background = $derived(settings.background === "theme" ? "rgb(var(--card-rgb))" : settings.background);
</script>

{#if src}
  {#key `${nonce} ${settings.cookies}`}
    <iframe
      {...privacy}
      {src}
      sandbox={settings.cookies || THROWAWAY ? SANDBOX + OWN_STORAGE : SANDBOX}
      title={t("embed.frameTitle")}
      style:width="{inv}%"
      style:height="{inv}%"
      style:transform="scale({settings.zoom})"
      style:background-color={background}
      referrerpolicy="no-referrer"
    ></iframe>
  {/key}
{:else}
  <p class="muted">{t("embed.noUrl")}</p>
{/if}

<style>
  iframe {
    border: 0;
    transform-origin: 0 0;
    border-radius: calc(var(--radius) - 6px);
    color-scheme: var(--frame-scheme);
  }
</style>

<script lang="ts">
  import { siteIcons } from "@/lib/site-icons.svelte";
  import { colorFor, hostname, iconFit, isImageRef, logoIsLight, type IconFit } from "@/lib/util";

  let {
    url,
    icon,
    label,
    size: sizeProp = 40,
    round = false,
    bg,
    live = false,
  }: {
    url: string;
    icon?: string;
    label: string;
    size?: number;
    /** Circle badge: logos with their own background fill it or keep their shape; bare glyphs get a plate. */
    round?: boolean;
    /** Tile background (square tiles); unset = white, or dark when the logo itself is light. */
    bg?: string;
    /** The user is looking this site up now, so its icon may come straight from it. */
    live?: boolean;
  } = $props();

  void siteIcons.load();

  /** Like UI icons, logos are never drawn smaller than 20px. */
  const size = $derived(Math.max(20, sizeProp));
  const src = $derived(siteIcons.srcFor(url, icon, size > 32 ? 64 : 32, live));
  const letter = $derived((label || hostname(url) || "?").trim().charAt(0).toUpperCase());
  // Results are keyed by src so a changed icon starts fresh.
  let failedSrc = $state("");
  let measured = $state<{ src: string; fit: IconFit } | null>(null);
  const failed = $derived(!src || failedSrc === src);
  const fit = $derived(measured?.src === src ? measured.fit : null);
  const kind = $derived(fit?.kind);
  let lightSrc = $state("");
  // (No src at all, as for an emoji in Firefox, is not a light logo.)
  const darkPlate = $derived(!round && !bg && !!src && lightSrc === src);
</script>

<span
  class="fav"
  class:round
  class:fit-fill={round && kind === "fill"}
  class:fit-square={round && kind === "fill" && !!fit?.bg}
  class:fit-shape={round && kind === "shape"}
  class:dark-plate={darkPlate}
  style:background={round && fit?.bg ? fit.bg : !round && bg ? bg : undefined}
  class:pending={round && !fit && !failed && !(icon && !isImageRef(icon))}
  style:width="{size}px"
  style:height="{size}px"
  style:font-size="{Math.max(15, size * 0.5)}px"
>
  {#if icon && !isImageRef(icon)}
    <span class="emoji">{icon}</span>
  {:else if !siteIcons.ready}
    <!-- Still loading the saved icons: draw nothing, or the letter would flash first. -->
  {:else if failed}
    <span class="letter" style:background={colorFor(hostname(url))}>{letter}</span>
  {:else}
    <img
      {src}
      alt=""
      loading="lazy"
      referrerpolicy="no-referrer"
      class:own={isImageRef(icon)}
      onload={(e) => {
        const img = e.currentTarget as HTMLImageElement;
        if (round) measured = { src, fit: iconFit(img) };
        else if (logoIsLight(img)) lightSrc = src;
      }}
      onerror={() => (failedSrc = src)}
    />
  {/if}
</span>

<style>
  .fav {
    position: relative;
    display: inline-grid;
    place-items: center;
    flex-shrink: 0;
    /* A squircle by default; favourites set theirs from the card radius. */
    border-radius: var(--fav-r, 22%);
    overflow: hidden;
    background: rgb(255 255 255 / 0.9);
  }
  /* A light logo on the default white plate would vanish: it gets a dark one instead. */
  .fav.dark-plate {
    background: #1c1c21;
  }
  img {
    width: 62%;
    height: 62%;
    object-fit: contain;
  }
  /* Explicit icons (bundled engine logos, user image URLs) are already padded squares. */
  img.own {
    width: 86%;
    height: 86%;
  }
  .letter {
    width: 100%;
    height: 100%;
    display: grid;
    place-items: center;
    color: white;
    font-weight: 700;
  }
  .emoji {
    line-height: 1;
  }

  /* Round badges */
  .round {
    border-radius: 50%;
    background: #fff;
  }
  /* Hairline edge so white badges don't vanish on white surfaces. */
  .round::after {
    content: "";
    position: absolute;
    inset: 0;
    border-radius: inherit;
    box-shadow: inset 0 0 0 1px rgb(0 0 0 / 0.08);
    pointer-events: none;
  }
  .round.pending::after,
  .round.fit-shape::after {
    display: none;
  }
  .round img,
  .round img.own {
    width: 64%;
    height: 64%;
  }
  .round.pending {
    background: none;
  }
  /* Logo brings its own square/round background: let it fill the circle. */
  .round.fit-fill {
    background: none;
  }
  .round.fit-fill img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  /* Logo has its own solid shape (shield, play button): show it untouched. */
  /* Square-backed logo: paint the circle in its colour and inset the logo so nothing is clipped. */
  .round.fit-square img {
    width: 82%;
    height: 82%;
    object-fit: contain;
  }
  .round.fit-shape {
    background: none;
    border-radius: 0;
    overflow: visible;
  }
  .round.fit-shape img {
    width: 100%;
    height: 100%;
  }
  .round .emoji {
    font-size: max(15px, 0.95em);
  }
</style>

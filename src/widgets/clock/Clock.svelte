<script lang="ts">
  import type { WidgetProps } from "../types";
  import type { ClockSettings } from "./schema";
  import { intlLocale, t } from "@/lib/i18n.svelte";

  let { settings }: WidgetProps<ClockSettings> = $props();
  let now = $state(new Date());

  $effect(() => {
    const tick = settings.showSeconds ? 1000 : 10_000;
    const timer = setInterval(() => (now = new Date()), tick);
    return () => clearInterval(timer);
  });

  const tz = $derived.by(() => {
    if (!settings.timeZone) return undefined;
    try {
      new Intl.DateTimeFormat(undefined, { timeZone: settings.timeZone });
      return settings.timeZone;
    } catch {
      return undefined;
    }
  });

  const time = $derived(
    now.toLocaleTimeString(intlLocale(), {
      hour: "2-digit",
      minute: "2-digit",
      second: settings.showSeconds ? "2-digit" : undefined,
      hour12: settings.hour12,
      timeZone: tz,
    }),
  );
  const date = $derived(now.toLocaleDateString(intlLocale(), { weekday: "long", month: "long", day: "numeric", timeZone: tz }));
  const greeting = $derived.by(() => {
    const h = Number(now.toLocaleTimeString("en-GB", { hour: "2-digit", hour12: false, timeZone: tz }).slice(0, 2));
    const part = t(h < 5 ? "clock.night" : h < 12 ? "clock.morning" : h < 18 ? "clock.afternoon" : "clock.evening");
    return settings.name ? t("clock.greetingName", { greeting: part, name: settings.name }) : part;
  });
</script>

<div class="clock">
  {#if settings.label}<div class="sub">{settings.label}</div>{/if}
  <div class="time">{time}</div>
  {#if settings.showDate}<div class="sub">{date}</div>{/if}
  {#if settings.greeting}<div class="sub">{greeting}</div>{/if}
</div>

<style>
  .clock {
    container-type: size;
    height: 100%;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    text-align: center;
  }
  .time {
    font-size: min(45cqh, 20cqi);
    font-weight: 600;
    letter-spacing: -0.02em;
    line-height: 1;
    font-variant-numeric: tabular-nums;
  }
  .sub {
    font-size: max(15px, min(11cqh, 5cqi));
    opacity: 0.8;
    margin-top: 4px;
  }
</style>

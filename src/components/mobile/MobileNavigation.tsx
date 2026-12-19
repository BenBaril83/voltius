import type { CSSProperties, RefObject } from "react";
import { Icon } from "@iconify/react";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import { useMobileNavStore } from "@/stores/mobileNavStore";
import { useMobileSessionCount } from "./useMobileSessions";
import type { MobileTab } from "@/stores/mobileNavCore";
import type { SlidePhase } from "@/hooks/pageTransition";
import { transition } from "@/lib/motion";
import { haptic } from "@/lib/haptics";
import { SFTP_TAB_ICON } from "@/lib/conceptIcons";

function getTabs(t: TFunction): { id: MobileTab; label: string; icon: string }[] {
  return [
    { id: "hosts",    label: t("common.entity.hosts"),  icon: "lucide:server" },
    { id: "terminal", label: t("mobile.tabBar.terminal"), icon: "lucide:square-terminal" },
    { id: "snippets", label: t("common.entity.snippets"), icon: "lucide:braces" },
    { id: "sftp",     label: t("mobile.tabBar.sftp"),    icon: SFTP_TAB_ICON },
    { id: "more",     label: t("mobile.tabBar.more"),    icon: "lucide:layout-grid" },
  ];
}

/** M3 active indicator: tinted from the theme accent, grows from the centre. */
export const INDICATOR_BG = "color-mix(in srgb, var(--t-accent) 24%, transparent)";
const INDICATOR_TRANSITION = [transition("transform", "medium1", "emphasized"), transition("opacity", "short3", "standard")].join(", ");

/** Width of the M3 navigation rail; MobileShell insets its content by it. */
export const NAV_RAIL_WIDTH = 80;

/**
 * Material 3 navigation: a bar along the bottom (80 dp + the bottom safe area, labels
 * always on) on a phone, or with `rail` a column along the left edge (iPad, tablets,
 * landscape phones), with a pill indicator behind the active icon. `slide` comes from
 * MobileShell's useSlideAway, which also lays the content out around it: while hidden
 * (pushed page, immersive terminal) or sliding, nothing is rendered or it floats.
 */
export default function MobileNavigation({ slide: { phase, ref }, rail = false }: {
  slide: { phase: SlidePhase; ref: RefObject<HTMLElement | null> };
  rail?: boolean;
}) {
  const { t } = useTranslation();
  const TABS = getTabs(t);
  const tab = useMobileNavStore((s) => s.tab);
  const setTab = useMobileNavStore((s) => s.setTab);
  const sessionCount = useMobileSessionCount();
  if (phase === "hidden") return null;
  // While the bar slides it floats over the shell's bottom edge (above pushed pages, under
  // sheets), so the content resizes once instead of following the bar every frame. The
  // rail always floats: the shell pads its content by the rail's width instead.
  const sliding = phase === "hiding" || phase === "showing";
  const layout: CSSProperties = rail
    ? {
      position: "absolute", top: "var(--vt-safe-top)", bottom: 0, left: "var(--vt-safe-left)", zIndex: 35,
      width: NAV_RAIL_WIDTH, paddingTop: 12, paddingBottom: "var(--vt-safe-bottom)",
    }
    : {
      height: "calc(80px + var(--vt-safe-bottom))",
      paddingBottom: "var(--vt-safe-bottom)",
      ...(sliding && { position: "absolute", left: "var(--vt-safe-left)", right: "var(--vt-safe-right)", bottom: 0, zIndex: 35 }),
    };

  return (
    <nav
      ref={ref}
      {...(rail ? { "data-mobile-nav-rail": phase } : { "data-mobile-tab-bar": phase })}
      className={rail ? "flex flex-col items-stretch gap-3" : "shrink-0 flex"}
      style={{
        background: "var(--t-bg-chrome)",
        ...layout,
        ...(phase === "hiding" && { pointerEvents: "none" }),
      }}
    >
      {TABS.map((t) => {
        const active = tab === t.id;
        return (
          <button
            key={t.id}
            data-mobile-tab={t.id}
            data-active={active || undefined}
            aria-current={active ? "page" : undefined}
            onClick={() => { if (!active) haptic("tick"); setTab(t.id); }}
            className={`${rail ? "h-14" : "flex-1"} min-w-0 flex flex-col items-center justify-center gap-1 relative`}
            style={{ color: active ? "var(--t-text-bright)" : "var(--t-text-dim)" }}
          >
            {/* M3: the press ripple and state layer live in the pill, the whole item takes the tap. */}
            <span className={`relative ${rail ? "w-14" : "w-16"} h-8 rounded-full flex items-center justify-center`} data-ripple-target>
              <span
                aria-hidden
                className="absolute inset-0 rounded-full"
                data-mobile-tab-indicator
                style={{
                  background: INDICATOR_BG,
                  transform: active ? "none" : "scaleX(0)",
                  opacity: active ? 1 : 0,
                  transition: INDICATOR_TRANSITION,
                }}
              />
              <span className="relative" style={{ color: active ? "var(--t-accent)" : undefined }}>
                <Icon icon={t.icon} width={24} />
                {t.id === "terminal" && sessionCount > 0 && (
                  <span
                    className="absolute -top-1.5 -right-2.5 min-w-4 h-4 px-1 rounded-full text-3xs font-semibold flex items-center justify-center"
                    style={{ background: "var(--t-accent)", color: "var(--t-on-accent)" }}
                  >
                    {sessionCount}
                  </span>
                )}
              </span>
            </span>
            <span className={`text-[12px] leading-4 truncate max-w-full px-1 ${active ? "font-semibold" : "font-medium"}`}>{t.label}</span>
          </button>
        );
      })}
    </nav>
  );
}

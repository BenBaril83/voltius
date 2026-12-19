import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { TerminalSession } from "@/types";
import BottomSheet from "./BottomSheet";
import { SheetActionRow } from "./SheetActionRow";
import { sessionLabel } from "@/utils/sessionLabel";
import { closeSessionTabs } from "@/services/closeSession";
import { tabFlagActions } from "@/utils/tabFlagMenuItems";
import { useMobileNavStore } from "@/stores/mobileNavStore";
import { useSessionStore } from "@/stores/sessionStore";
import { useMobileSessions } from "../useMobileSessions";
import { useSideBySide } from "../useSideBySide";
import { useExpandedLayout } from "../useWideLayout";

export default function TabActionsSheet({ session, onClose }: { session: TerminalSession; onClose: () => void }) {
  const { t } = useTranslation();
  const locked = session.locked === true;
  const run = (fn: () => void) => () => { fn(); onClose(); };
  const flags = tabFlagActions(t, { pinKey: `session:${session.id}`, lockTarget: { kind: "session", id: session.id }, locked, scope: "tab" });
  const others = useMobileSessions().filter((s) => s.id !== session.id);
  const expanded = useExpandedLayout();
  const paired = useSideBySide()?.includes(session.id) === true;
  const setSideBySide = useMobileNavStore((s) => s.setSideBySide);
  // Second step of "Show side by side": the same sheet lists the session to put beside this one.
  const [picking, setPicking] = useState(false);

  if (picking) {
    return (
      <BottomSheet title={t("mobile.sideBySide.show")} onClose={onClose}>
        {others.map((other) => (
          <SheetActionRow key={other.id} attr="side-by-side-pick" it={{
            icon: "lucide:square-terminal",
            label: sessionLabel(other),
            slug: other.id,
            onTap: run(() => {
              setSideBySide([session.id, other.id]);
              useSessionStore.getState().setActive(session.id);
            }),
          }} />
        ))}
      </BottomSheet>
    );
  }

  return (
    <BottomSheet title={sessionLabel(session)} onClose={onClose}>
      {expanded && (paired
        ? <SheetActionRow attr="tab-action" it={{ icon: "lucide:panel-right-close", label: t("mobile.sideBySide.close"), slug: "side-by-side-close", onTap: run(() => setSideBySide(null)) }} />
        : others.length > 0 && (
          <SheetActionRow attr="tab-action" it={{ icon: "lucide:columns-2", label: t("mobile.sideBySide.show"), slug: "side-by-side", onTap: () => setPicking(true) }} />
        ))}
      {flags.map((flag) => (
        <SheetActionRow key={flag.id} attr="tab-action" it={{ icon: flag.icon, label: flag.label, slug: flag.id, onTap: run(flag.run) }} />
      ))}
      <SheetActionRow attr="tab-action" it={{
        icon: "lucide:x",
        label: t("layout.titleBar.closeTab"),
        slug: "close",
        danger: true,
        disabled: locked,
        disabledReason: locked ? t("layout.titleBar.lock.closeBlocked") : undefined,
        onTap: run(() => closeSessionTabs([session.id])),
      }} />
    </BottomSheet>
  );
}

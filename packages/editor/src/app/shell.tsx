import type { Store } from "@keepcv/schema";
import { Outlet, useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Icon } from "../components/icon/icon.js";
import { Button } from "../components/ui/button.js";
import { Kbd } from "../components/ui/kbd.js";
import { CommandPalette } from "../features/search/ui/command-palette.js";
import { cn } from "../lib/cn.js";
import { HostHeaderLink } from "../lib/host.js";
import { useTheme } from "../lib/theme.js";
import { Brand, Navigation } from "./navigation.js";
import { ThemeToggle } from "./theme-toggle.js";

const RAIL_KEY = "keepcv.rail";

function isMac(): boolean {
  return typeof navigator !== "undefined" && navigator.platform.startsWith("Mac");
}

function PaletteTrigger({ onOpen }: { onOpen: () => void }) {
  return (
    // At 390 this was about fifty pixels wide and "Search or jump to..."
    // wrapped to four lines out through the bottom of an `h-8` control.
    <button
      type="button"
      onClick={onOpen}
      className="flex h-8 w-full min-w-0 max-w-md items-center gap-2 rounded-lg border border-line bg-surface-sunken px-2.5 text-sm text-text-subtle transition-colors hover:border-line-strong hover:text-text-muted"
    >
      <Icon name="search" size="sm" />
      <span className="min-w-0 flex-1 truncate text-left">Search or jump to...</span>
      <span className="hidden sm:block">
        <Kbd>{isMac() ? "cmd K" : "ctrl K"}</Kbd>
      </span>
    </button>
  );
}

export function Shell({
  store,
  onSignOut,
  assistant = true,
  home = "assistant",
}: {
  assistant?: boolean;
  home?: "assistant" | "overview";
  store: Store;
  onSignOut?: (() => void) | undefined;
}) {
  const path = useRouterState({ select: (state) => state.location.pathname });
  const conversationPage = path === "/" || path === "/assistant" || path === "/conversations";
  const [palette, setPalette] = useState(false);
  // Keyed by the path it was opened on rather than closed by an effect watching
  // one: reaching a destination is what closes it, and that is a derivation.
  const [openedAt, setOpenedAt] = useState<string | null>(null);
  const drawer = openedAt === path;
  const { choice, choose } = useTheme();
  const [collapsed, setCollapsed] = useState(
    () => globalThis.localStorage?.getItem(RAIL_KEY) === "collapsed",
  );

  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      const target = event.target as HTMLElement | null;
      const typing = target?.tagName === "INPUT" || target?.tagName === "TEXTAREA";

      if (event.key.toLowerCase() === "k" && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        setPalette(true);
        return;
      }
      // `/` is the older habit and still works, but not while typing into a
      // field.
      if (event.key === "/" && !typing) {
        event.preventDefault();
        setPalette(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  function toggleRail(): void {
    const next = !collapsed;
    setCollapsed(next);
    globalThis.localStorage?.setItem(RAIL_KEY, next ? "collapsed" : "open");
  }

  return (
    <div className="flex h-full min-h-0 overflow-hidden bg-canvas text-text">
      <aside
        className={cn(
          "hidden shrink-0 flex-col gap-4 border-r border-line bg-surface px-3 py-4 lg:flex",
          collapsed ? "w-16 items-center" : "w-64",
        )}
      >
        <Brand collapsed={collapsed} />
        <div className="min-h-0 flex-1 overflow-y-auto">
          <Navigation
            assistant={assistant}
            home={home}
            store={store}
            collapsed={collapsed}
            onSignOut={onSignOut}
          />
        </div>
        {/* Both controls sit here in both states: the scheme used to be
            reachable only by widening the rail again. */}
        <div
          className={cn(
            "flex shrink-0 items-center gap-2 border-t border-line-subtle pt-3",
            collapsed ? "flex-col" : "justify-between",
          )}
        >
          <ThemeToggle choice={choice} choose={choose} stacked={collapsed} />
          <Button
            tone="ghost"
            size="sm"
            icon={collapsed ? "expand" : "collapse"}
            label={collapsed ? "Expand the navigation" : "Collapse the navigation"}
            expanded={!collapsed}
            onClick={toggleRail}
          />
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header
          className={cn(
            "z-20 shrink-0 border-b border-line bg-surface",
            conversationPage && "lg:hidden",
          )}
        >
          <div className="flex h-14 w-full items-center gap-3 px-4 lg:px-6">
            <Button
              tone="ghost"
              icon="menu"
              label="Browse"
              className="lg:hidden"
              onClick={() => {
                setOpenedAt(path);
              }}
            />
            <span className="lg:hidden">
              <Brand />
            </span>
            <PaletteTrigger
              onOpen={() => {
                setPalette(true);
              }}
            />
            {conversationPage ? null : (
              <HostHeaderLink className="ml-auto hidden max-w-56 lg:inline-flex" />
            )}
          </div>
        </header>

        <main
          className={cn(
            "relative min-h-0 w-full flex-1 overscroll-contain",
            conversationPage ? "overflow-hidden" : "overflow-y-auto px-4 py-6 lg:px-6",
          )}
        >
          <Outlet />
        </main>
      </div>

      {/* A sheet rather than a disclosure above the content: at 390px the rail
            costs more than the content does, and pushing the page down to browse
            hides what was being browsed. */}
      {drawer ? (
        <div className="fixed inset-0 z-40 lg:hidden">
          {/* Presentational: the drawer already has a close button, and a second
              control announcing the same name is one a screen reader reads
              twice. */}
          <div
            aria-hidden
            onClick={() => {
              setOpenedAt(null);
            }}
            className="absolute inset-0 bg-ink-950/50 backdrop-blur-sm"
          />
          <div className="absolute inset-y-0 left-0 flex w-72 flex-col gap-4 border-r border-line bg-surface px-3 py-4 shadow-overlay">
            <div className="flex items-center justify-between">
              <Brand />
              <Button
                tone="ghost"
                size="sm"
                icon="close"
                label="Close the navigation"
                onClick={() => {
                  setOpenedAt(null);
                }}
              />
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto">
              <Navigation
                assistant={assistant}
                home={home}
                store={store}
                onSignOut={onSignOut}
                onHostSelect={() => setOpenedAt(null)}
              />
            </div>
            <ThemeToggle choice={choice} choose={choose} />
          </div>
        </div>
      ) : null}

      {palette ? (
        <CommandPalette
          store={store}
          onClose={() => {
            setPalette(false);
          }}
        />
      ) : null}
    </div>
  );
}

import type { Problem, Uuid } from "@keepcv/schema";
import { type ComponentType, createContext, useContext } from "react";
import type { GlyphName } from "../components/icon/glyphs.js";
import { Icon } from "../components/icon/icon.js";
import type { DataPagePresentation } from "../features/data/model/presentation.js";
import { cn } from "./cn.js";

export type HostAction = { id: string; label: string } & (
  | { href: string; onSelect?: never }
  | { onSelect: () => void; href?: never }
);
export interface EditorFailure {
  message: string;
  problem?: Problem;
  retryAfter?: string;
}
export interface ResumeHistoryPanelProps {
  resumeId: Uuid;
  versions: readonly { id: Uuid; seq: number; when: string; label: string | null }[];
}

export interface ResumeTab {
  id: string;
  label: string;
  icon?: GlyphName;
  panel: ComponentType<ResumeHistoryPanelProps>;
}

export interface EditorPresentation {
  sizing?: "viewport" | "container" | undefined;
  headerLink?: { label: string; href: string; icon?: GlyphName } | undefined;
  hostActions?: readonly HostAction[] | undefined;
  recoveryActions?: ((failure: EditorFailure) => readonly HostAction[]) | undefined;
  signOut?: (() => void) | undefined;
  dataPage?: DataPagePresentation | undefined;
  resumeHistoryPanel?: ComponentType<ResumeHistoryPanelProps> | undefined;
  resumeTab?: ResumeTab | undefined;
}
export const HostContext = createContext<EditorPresentation>({});
export const useHost = () => useContext(HostContext);

export function actionHref(value: string): string | undefined {
  try {
    const url = new URL(value, window.location.origin);
    return ["https:", "http:"].includes(url.protocol) && !url.username && !url.password
      ? url.href
      : undefined;
  } catch {
    return undefined;
  }
}

export function HostHeaderLink({
  className,
  onSelect,
}: {
  className: string;
  onSelect?: () => void;
}) {
  const link = useHost().headerLink;
  const href = link && actionHref(link.href);
  if (!link || !href) return null;

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`${link.label} (opens in a new tab)`}
      className={cn(
        "group/host-link min-h-8 items-center gap-1.5 rounded-full border border-line-subtle bg-surface-sunken px-2.5 text-xs font-medium text-text hover:border-line hover:bg-surface-hover focus-visible:outline",
        className,
      )}
      onClick={onSelect}
    >
      <Icon
        name={link.icon ?? "external"}
        size="sm"
        className={cn(
          "text-brand-text",
          link.icon === "support" &&
            "group-hover/host-link:fill-current group-focus-visible/host-link:fill-current",
        )}
      />
      <span className="truncate">{link.label}</span>
    </a>
  );
}
export function HostActions({
  actions,
  collapsed = false,
  onSelect,
}: {
  actions: readonly HostAction[];
  collapsed?: boolean;
  onSelect?: (() => void) | undefined;
}) {
  return (
    <>
      {actions
        .filter((action, index) => actions.findIndex((other) => other.id === action.id) === index)
        .map((action) => {
          const className =
            "block w-full rounded-lg px-3 py-2 text-left text-sm text-text-muted hover:bg-surface-hover focus-visible:outline";
          const label = collapsed ? (
            <span aria-hidden>{action.label.slice(0, 1)}</span>
          ) : (
            action.label
          );
          if (action.href !== undefined) {
            const href = actionHref(action.href);
            return href === undefined ? null : (
              <a
                key={action.id}
                href={href}
                className={className}
                aria-label={action.label}
                title={action.label}
                onClick={onSelect}
              >
                {label}
              </a>
            );
          }
          return (
            <button
              key={action.id}
              type="button"
              className={className}
              aria-label={action.label}
              title={action.label}
              onClick={() => {
                onSelect?.();
                action.onSelect();
              }}
            >
              {label}
            </button>
          );
        })}
    </>
  );
}

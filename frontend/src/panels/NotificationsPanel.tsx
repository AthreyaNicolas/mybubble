import { CheckCheck, Inbox, Sparkles, UserPlus } from "lucide-react";
import { useAuth } from "../lib/auth";
import { api } from "../lib/api";
import type { Notification } from "../lib/types";

interface Props {
  notifications: Notification[];
  onRead: () => void;
  onNavigate?: (link: string) => void;
}

const ICON: Record<Notification["kind"], JSX.Element> = {
  review: <Sparkles size={14} />,
  invite_redeemed: <UserPlus size={14} />,
  visitor_request: <UserPlus size={14} />,
  shared_planet: <UserPlus size={14} />,
  system: <Inbox size={14} />,
};

export function NotificationsPanel({ notifications, onRead, onNavigate }: Props) {
  const { session } = useAuth();
  const unread = notifications.filter((n) => !n.read_at);

  async function markAll() {
    if (!session) return;
    await Promise.all(
      unread.map((n) => api.markRead(session.token, n._id).catch(() => {})),
    );
    onRead();
  }

  async function markOne(n: Notification) {
    if (!session || n.read_at) return;
    await api.markRead(session.token, n._id).catch(() => {});
    onRead();
  }

  if (notifications.length === 0) {
    return (
      <div className="text-center py-12 text-sm text-ink-400">
        <Inbox size={28} className="mx-auto mb-2 opacity-50" />
        Nothing here yet.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="text-[10px] uppercase tracking-widest text-ink-400 font-bold">
          {unread.length > 0
            ? `${unread.length} unread of ${notifications.length}`
            : `${notifications.length} total`}
        </div>
        {unread.length > 0 && (
          <button
            onClick={markAll}
            className="inline-flex items-center gap-1 text-xs text-ink-300 hover:text-white"
          >
            <CheckCheck size={12} />
            Mark all read
          </button>
        )}
      </div>
      <ul className="space-y-2">
        {notifications.map((n) => {
          const isUnread = !n.read_at;
          return (
            <li
              key={n._id}
              className={`hairline rounded-xl p-3 flex items-start gap-3 cursor-pointer transition ${
                isUnread ? "bg-white/[0.03]" : "opacity-70"
              } hover:bg-white/5`}
              onClick={() => {
                markOne(n);
                if (n.link && onNavigate) onNavigate(n.link);
              }}
            >
              <div
                className="w-7 h-7 rounded-full grid place-items-center shrink-0"
                style={{
                  background: isUnread
                    ? "var(--c-primary-soft)"
                    : "rgba(255,255,255,0.05)",
                  color: isUnread ? "var(--c-primary)" : "#7a7f96",
                }}
              >
                {ICON[n.kind]}
              </div>
              <div className="flex-1 min-w-0">
                <div className={`text-sm leading-snug ${isUnread ? "text-white" : "text-ink-300"}`}>
                  {n.text}
                </div>
                <div className="mt-1 text-[10px] text-ink-500 uppercase tracking-widest">
                  {n.kind.replace(/_/g, " ")} ·{" "}
                  {new Date(n.created_at).toLocaleString(undefined, {
                    month: "short",
                    day: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </div>
              </div>
              {isUnread && (
                <span
                  className="w-2 h-2 rounded-full mt-1.5 shrink-0"
                  style={{ background: "var(--c-primary)" }}
                />
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

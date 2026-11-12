import { useEffect, useRef, useState } from 'react';
import { Bell, CheckCheck, Clock3 } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useNotifications } from '@/context/NotificationContext';
import { useRouter } from '@/context/RouterContext';
import { LoadingSpinner } from '@/components/LoadingIndicator';

function formatNotificationDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}

export function NotificationBell({ tone = 'dark' }: { tone?: 'dark' | 'light' }) {
  const { user } = useAuth();
  const { notifications, unreadCount, loading, error, refresh, markRead, markAllRead } = useNotifications();
  const { navigate } = useRouter();
  const [open, setOpen] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const isSupportedRole = Boolean(user);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) setOpen(false);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        containerRef.current?.querySelector<HTMLButtonElement>('[aria-label^="Notifications"]')?.focus();
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  if (!user || !isSupportedRole) return null;

  const openNotification = (notificationId: string, orderNumber: string, orderId: string) => {
    setOpen(false);
    void markRead(notificationId);
    const orderReference = orderNumber || orderId;
    const destination = user.role === 'customer'
      ? '/orders'
      : user.role === 'delivery_partner'
        ? '/delivery_partner'
        : user.role === 'stock_manager'
          ? '/stock_manager'
          : '/admin';
    navigate(orderReference
      ? `${destination}?orderNumber=${encodeURIComponent(orderReference)}`
      : destination);
  };

  const handleMarkAllRead = async () => {
    setActionLoading(true);
    try {
      await markAllRead();
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ''}`}
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen((isOpen) => !isOpen)}
        className={`relative flex h-10 w-10 items-center justify-center rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-[#9de8e1] ${
          tone === 'light' ? 'text-gray-800 hover:bg-gray-200' : 'text-white hover:bg-white/10'
        }`}
      >
        <Bell size={21} aria-hidden="true" />
        {unreadCount > 0 && (
          <span aria-hidden="true" className="absolute -right-0.5 -top-0.5 flex min-w-5 h-5 items-center justify-center rounded-full bg-[#f08804] px-1 text-[10px] font-bold text-white">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
        <span className="sr-only" aria-live="polite" aria-atomic="true">
          {unreadCount ? `${unreadCount} unread notifications` : 'No unread notifications'}
        </span>
      </button>

      {open && (
        <section
          role="dialog"
          aria-label="Notifications"
          className="absolute right-0 top-full z-[70] mt-2 flex max-h-[min(80vh,34rem)] w-[min(24rem,calc(100vw-1rem))] flex-col overflow-hidden rounded-md border border-gray-200 bg-white text-gray-900 shadow-xl"
        >
          <div className="flex items-center justify-between gap-3 border-b border-gray-200 px-4 py-3">
            <div>
              <h2 className="text-base font-semibold">Notifications</h2>
              <p className="text-xs text-gray-500" aria-live="polite">{unreadCount} unread</p>
            </div>
            <button
              type="button"
              disabled={unreadCount === 0 || actionLoading}
              onClick={() => void handleMarkAllRead()}
              className="inline-flex items-center gap-1 rounded px-2 py-1.5 text-xs font-medium text-gray-600 hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-40 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#f08804]"
            >
              {actionLoading ? <LoadingSpinner className="h-3.5 w-3.5" /> : <CheckCheck size={15} aria-hidden="true" />}
              {actionLoading ? 'Updating...' : 'Mark all read'}
            </button>
          </div>

          {error && (
            <div role="alert" className="flex items-center justify-between gap-3 border-b border-red-100 bg-red-50 px-4 py-2 text-xs text-red-700">
              <span>Could not refresh notifications.</span>
              <button type="button" onClick={() => void refresh()} className="shrink-0 font-semibold underline">Retry</button>
            </div>
          )}

          <div className="overflow-y-auto">
            {loading && notifications.length === 0 ? (
              <div role="status" className="flex items-center gap-2 px-4 py-8 text-sm text-gray-500">
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-gray-300 border-t-[#f08804]" />
                Loading notifications...
              </div>
            ) : notifications.length === 0 ? (
              <div className="px-5 py-9 text-center">
                <Bell size={25} className="mx-auto text-gray-300" aria-hidden="true" />
                <p className="mt-3 text-sm font-medium text-gray-700">You’re all caught up</p>
                <p className="mt-1 text-xs text-gray-500">New updates will appear here.</p>
              </div>
            ) : (
              <ul aria-label="Recent notifications" className="divide-y divide-gray-100">
                {notifications.map((notification) => {
                  const isUnread = !notification.readAt;
                  return (
                    <li key={notification.id}>
                      <button
                        type="button"
                        onClick={() => openNotification(notification.id, notification.orderNumber, notification.orderId)}
                        className={`w-full px-4 py-3 text-left transition-colors hover:bg-gray-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#f08804] ${isUnread ? 'bg-amber-50/70' : 'bg-white'}`}
                      >
                        <span className="flex items-start gap-3">
                          <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${isUnread ? 'bg-[#f08804]' : 'bg-transparent'}`} aria-hidden="true" />
                          <span className="min-w-0 flex-1">
                            <span className={`block text-sm ${isUnread ? 'font-semibold text-gray-900' : 'font-medium text-gray-700'}`}>{notification.title}</span>
                            <span className="mt-0.5 block text-sm leading-5 text-gray-600">{notification.message || `Order ${notification.orderNumber}`}</span>
                            <span className="mt-2 flex items-center gap-1 text-xs text-gray-400">
                              <Clock3 size={12} aria-hidden="true" />
                              <time dateTime={notification.createdAt}>{formatNotificationDate(notification.createdAt) || 'Just now'}</time>
                            </span>
                          </span>
                          {(notification.orderNumber || notification.orderId) && (
                            <span className="shrink-0 pt-0.5 text-xs font-medium text-[#9a4d00]">
                              {notification.orderNumber || notification.orderId}
                            </span>
                          )}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </section>
      )}
    </div>
  );
}

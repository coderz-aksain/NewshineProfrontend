import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { useAuth } from '@/context/AuthContext';
import { api, type AppNotification } from '@/services/api';
import type { UserRole } from '@/types';

interface NotificationContextValue {
  notifications: AppNotification[];
  unreadCount: number;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  markRead: (id: string) => Promise<void>;
  markAllRead: () => Promise<void>;
}

const NotificationContext = createContext<NotificationContextValue | undefined>(undefined);

function getErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : 'Unable to update notifications.';
}

export function NotificationProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const mutationVersion = useRef(0);
  const authGeneration = useRef(0);
  const inFlightRequest = useRef<Promise<void> | null>(null);

  const loadNotifications = useCallback(async (generation: number, role: UserRole) => {
    if (inFlightRequest.current) await inFlightRequest.current;
    if (generation !== authGeneration.current || inFlightRequest.current) return;

    const versionAtRequest = mutationVersion.current;
    const requestTask = Promise.resolve().then(async () => {
      try {
        const result = await api.notifications.list(1, 20);
        if (generation !== authGeneration.current || versionAtRequest !== mutationVersion.current) return;
        const visibleTypes = role === 'super_admin'
          ? ['new_order']
          : role === 'delivery_partner'
            ? ['delivery_assignment']
            : [];
        const visible = result.notifications.filter((notification) => visibleTypes.includes(notification.type));
        setNotifications(visible);
        setUnreadCount(visibleTypes.length ? result.unreadCount : 0);
        setError(null);
      } catch (reason) {
        if (generation === authGeneration.current) setError(getErrorMessage(reason));
      } finally {
        if (inFlightRequest.current === requestTask) inFlightRequest.current = null;
        if (generation === authGeneration.current) setLoading(false);
      }
    });
    inFlightRequest.current = requestTask;
    await requestTask;
  }, []);

  useEffect(() => {
    const generation = ++authGeneration.current;
    if (!user) {
      setNotifications([]);
      setUnreadCount(0);
      setLoading(false);
      setError(null);
      return;
    }

    setLoading(true);
    void loadNotifications(generation, user.role);
    const intervalId = window.setInterval(() => void loadNotifications(generation, user.role), 30_000);
    return () => {
      window.clearInterval(intervalId);
      if (authGeneration.current === generation) authGeneration.current += 1;
    };
  }, [user, loadNotifications]);

  const markRead = useCallback(async (id: string) => {
    try {
      await api.notifications.markRead(id);
      mutationVersion.current += 1;
      const wasUnread = notifications.some((notification) => notification.id === id && !notification.readAt);
      setNotifications((current) => current.map((notification) => notification.id === id
        ? { ...notification, readAt: new Date().toISOString() }
        : notification));
      if (wasUnread) setUnreadCount((count) => Math.max(0, count - 1));
      setError(null);
    } catch (reason) {
      setError(getErrorMessage(reason));
    }
  }, [notifications]);

  const markAllRead = useCallback(async () => {
    try {
      await api.notifications.markAllRead();
      mutationVersion.current += 1;
      const readAt = new Date().toISOString();
      setNotifications((current) => current.map((notification) => notification.readAt
        ? notification
        : { ...notification, readAt }));
      setUnreadCount(0);
      setError(null);
    } catch (reason) {
      setError(getErrorMessage(reason));
    }
  }, []);

  const refresh = useCallback(async () => {
    if (!user) return;
    const generation = authGeneration.current;
    setLoading(true);
    await loadNotifications(generation, user.role);
  }, [user, loadNotifications]);

  return (
    <NotificationContext.Provider value={{ notifications, unreadCount, loading, error, refresh, markRead, markAllRead }}>
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const context = useContext(NotificationContext);
  if (!context) throw new Error('useNotifications must be used within NotificationProvider');
  return context;
}

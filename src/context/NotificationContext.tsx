import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode, type SetStateAction } from 'react';
import { useAuth } from '@/context/AuthContext';
import { api, normalizeNotification, type AppNotification } from '@/services/api';
import { useSocket, useSocketReconnect } from '@/context/SocketContext';
import { upsertById } from '@/services/realtimeSocket';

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
  const notificationsRef = useRef<AppNotification[]>([]);
  const processedReadIds = useRef(new Set<string>());
  const notificationUserId = useRef<string | null>(null);
  const mutationVersion = useRef(0);
  const authGeneration = useRef(0);
  const inFlightRequest = useRef<Promise<void> | null>(null);
  const { socket } = useSocket();

  const commitNotifications = useCallback((next: SetStateAction<AppNotification[]>) => {
    const resolved = typeof next === 'function' ? next(notificationsRef.current) : next;
    notificationsRef.current = resolved;
    setNotifications(resolved);
  }, []);

  const loadNotifications = useCallback(async (generation: number) => {
    if (inFlightRequest.current) await inFlightRequest.current;
    if (generation !== authGeneration.current || inFlightRequest.current) return;

    const versionAtRequest = mutationVersion.current;
    const requestTask = Promise.resolve().then(async () => {
      try {
        const result = await api.notifications.list(1, 20);
        if (generation !== authGeneration.current || versionAtRequest !== mutationVersion.current) return;
        commitNotifications(result.notifications);
        setUnreadCount(result.unreadCount);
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
  }, [commitNotifications]);

  useEffect(() => {
    const generation = ++authGeneration.current;
    if (notificationUserId.current !== (user?.id || null)) {
      processedReadIds.current.clear();
      notificationUserId.current = user?.id || null;
    }
    if (!user) {
      commitNotifications([]);
      setUnreadCount(0);
      setLoading(false);
      setError(null);
      return;
    }

    setLoading(true);
    void loadNotifications(generation);
    const intervalId = window.setInterval(() => void loadNotifications(generation), 30_000);
    return () => {
      window.clearInterval(intervalId);
      if (authGeneration.current === generation) authGeneration.current += 1;
    };
  }, [user, loadNotifications, commitNotifications]);

  const markRead = useCallback(async (id: string) => {
    try {
      await api.notifications.markRead(id);
      mutationVersion.current += 1;
      const wasUnread = notificationsRef.current.some((notification) => notification.id === id && !notification.readAt);
      processedReadIds.current.add(id);
      commitNotifications((current) => current.map((notification) => notification.id === id
        ? { ...notification, readAt: notification.readAt || new Date().toISOString() }
        : notification));
      if (wasUnread) setUnreadCount((count) => Math.max(0, count - 1));
      setError(null);
    } catch (reason) {
      setError(getErrorMessage(reason));
    }
  }, [commitNotifications]);

  const markAllRead = useCallback(async () => {
    try {
      await api.notifications.markAllRead();
      mutationVersion.current += 1;
      const readAt = new Date().toISOString();
      notificationsRef.current.forEach((notification) => processedReadIds.current.add(notification.id));
      commitNotifications((current) => current.map((notification) => notification.readAt
        ? notification
        : { ...notification, readAt }));
      setUnreadCount(0);
      setError(null);
    } catch (reason) {
      setError(getErrorMessage(reason));
    }
  }, [commitNotifications]);

  const refresh = useCallback(async () => {
    if (!user) return;
    const generation = authGeneration.current;
    setLoading(true);
    await loadNotifications(generation);
  }, [user, loadNotifications]);

  useEffect(() => {
    if (!socket || !user) return;
    const handleCreated = (payload: { data: unknown }) => {
      try {
        let notification = normalizeNotification(payload.data);
        const rawData = typeof payload.data === 'object' && payload.data !== null
          ? payload.data as Record<string, unknown>
          : {};
        const recipientId = rawData.userId ?? rawData.recipientId;
        if (recipientId !== undefined && String(recipientId) !== user.id) return;

        const alreadyPresent = notificationsRef.current.some((item) => item.id === notification.id);
        if (alreadyPresent) return;
        if (!notification.readAt && processedReadIds.current.has(notification.id)) {
          notification = { ...notification, readAt: new Date().toISOString() };
        }
        mutationVersion.current += 1;
        commitNotifications(upsertById(notificationsRef.current, notification));
        if (notification.readAt) processedReadIds.current.add(notification.id);
        if (!notification.readAt) setUnreadCount((count) => count + 1);
        setError(null);
      } catch (reason) {
        setError(getErrorMessage(reason));
      }
    };
    const handleRead = (payload: { data: unknown }) => {
      const data = typeof payload.data === 'object' && payload.data !== null
        ? payload.data as Record<string, unknown>
        : {};
      const id = String(data.id ?? data._id ?? '');
      if (!id) return;
      const existing = notificationsRef.current.find((item) => item.id === id);
      const shouldDecrement = existing
        ? !existing.readAt
        : !processedReadIds.current.has(id);
      processedReadIds.current.add(id);
      mutationVersion.current += 1;
      commitNotifications((current) => current.map((item) => item.id === id
        ? { ...item, readAt: item.readAt || (typeof data.readAt === 'string' ? data.readAt : new Date().toISOString()) }
        : item));
      if (shouldDecrement) setUnreadCount((count) => Math.max(0, count - 1));
    };
    const handleReadAll = () => {
      mutationVersion.current += 1;
      const readAt = new Date().toISOString();
      notificationsRef.current.forEach((notification) => processedReadIds.current.add(notification.id));
      commitNotifications((current) => current.map((item) => item.readAt ? item : { ...item, readAt }));
      setUnreadCount(0);
    };

    socket.on('notification:created', handleCreated);
    socket.on('notification:read', handleRead);
    socket.on('notification:read_all', handleReadAll);
    return () => {
      socket.off('notification:created', handleCreated);
      socket.off('notification:read', handleRead);
      socket.off('notification:read_all', handleReadAll);
    };
  }, [socket, user, commitNotifications]);

  useSocketReconnect(() => { void refresh(); });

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

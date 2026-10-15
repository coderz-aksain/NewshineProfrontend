import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useAuth } from '@/context/AuthContext';
import { AUTH_TOKEN_KEY, normalizeUser } from '@/services/api';
import {
  AuthenticatedSocketClient,
  subscribeToSocketEvent,
  type RealtimeSocket,
  type ServerToClientEvents,
} from '@/services/realtimeSocket';

interface SocketContextValue {
  socket: RealtimeSocket | null;
  connected: boolean;
}

const SocketContext = createContext<SocketContextValue | undefined>(undefined);

export function SocketProvider({ children }: { children: ReactNode }) {
  const { user, sessionVersion } = useAuth();
  const authenticated = Boolean(user?.id);
  const userId = user?.id;
  const clientRef = useRef<AuthenticatedSocketClient | null>(null);
  if (!clientRef.current) clientRef.current = new AuthenticatedSocketClient();
  const [socket, setSocket] = useState<RealtimeSocket | null>(null);
  const [connected, setConnected] = useState(false);

  const expireSession = useCallback(() => {
    window.dispatchEvent(new Event('shinepro:unauthorized'));
  }, []);

  useEffect(() => {
    const token = sessionStorage.getItem(AUTH_TOKEN_KEY);
    const currentSocket = authenticated && token
      ? clientRef.current?.connect(token, expireSession) || null
      : (clientRef.current?.disconnect(), null);
    if (!currentSocket) {
      setSocket(null);
      setConnected(false);
      return;
    }

    const handleConnect = () => setConnected(true);
    const handleDisconnect = () => setConnected(false);
    currentSocket.on('connect', handleConnect);
    currentSocket.on('disconnect', handleDisconnect);
    setSocket(currentSocket);
    setConnected(currentSocket.connected);

    return () => {
      currentSocket.off('connect', handleConnect);
      currentSocket.off('disconnect', handleDisconnect);
      clientRef.current?.disconnect(currentSocket);
      setSocket((activeSocket) => activeSocket === currentSocket ? null : activeSocket);
      setConnected(false);
    };
  }, [authenticated, expireSession, sessionVersion, userId]);

  return (
    <SocketContext.Provider value={{ socket, connected }}>
      <ProfileSocketSync />
      {children}
    </SocketContext.Provider>
  );
}

function ProfileSocketSync() {
  const { user, applyProfileUpdate } = useAuth();
  useSocketEvent('profile:updated', (payload) => {
    const profile = normalizeUser(payload.data);
    if (user && profile.id === user.id) applyProfileUpdate(profile);
  });
  return null;
}

export function useSocket() {
  const context = useContext(SocketContext);
  if (!context) throw new Error('useSocket must be used within SocketProvider');
  return context;
}

export function useSocketEvent<EventName extends keyof ServerToClientEvents>(
  eventName: EventName,
  handler: ServerToClientEvents[EventName],
) {
  const { socket } = useSocket();
  const handlerRef = useRef(handler);

  useEffect(() => {
    handlerRef.current = handler;
  }, [handler]);

  useEffect(() => {
    if (!socket) return;
    const listener = ((...args: unknown[]) => {
      const currentHandler = handlerRef.current as (...values: unknown[]) => void;
      currentHandler(...args);
    }) as ServerToClientEvents[EventName];
    return subscribeToSocketEvent(socket, eventName, listener);
  }, [eventName, socket]);
}

export function useSocketReconnect(handler: () => void) {
  const { socket } = useSocket();
  const handlerRef = useRef(handler);

  useEffect(() => {
    handlerRef.current = handler;
  }, [handler]);

  useEffect(() => {
    if (!socket) return;
    const listener = () => handlerRef.current();
    socket.io.on('reconnect', listener);
    return () => {
      socket.io.off('reconnect', listener);
    };
  }, [socket]);
}

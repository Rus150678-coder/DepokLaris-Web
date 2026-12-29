import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { formatRupiah } from '../lib/format';
import { playOrderNotificationSound } from '../lib/sound';
import { supabase } from '../lib/supabase';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';

type BrowserNotifPermission = NotificationPermission | 'unsupported';

interface SellerAlertsContextValue {
  unreadOrdersCount: number;
  lastIncomingOrderId: string | null;
  notificationPermission: BrowserNotifPermission;
  requestNotificationPermission: () => Promise<void>;
  clearUnreadOrders: () => void;
}

const SellerAlertsContext = createContext<SellerAlertsContextValue | null>(null);

interface OrderInsertPayload {
  id?: string;
  store_id?: string;
  total?: number | string | null;
  nama_penerima?: string | null;
}

function getInitialNotificationPermission(): BrowserNotifPermission {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  return Notification.permission;
}

function showBrowserOrderNotification(title: string, body: string): void {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;
  try {
    const notif = new Notification(title, {
      body,
      icon: '/assets/aistudio/image_5b34c883.png',
      tag: 'depoklaris-new-order',
    });
    notif.onclick = () => {
      window.focus();
      notif.close();
    };
  } catch {
    // Ignore when Notification constructor is restricted (e.g. certain Android WebViews)
  }
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate([200, 100, 200]);
    }
  } catch {
    // Ignore vibration errors
  }
}

export function SellerAlertsProvider({ children }: { children: ReactNode }) {
  const { user, ownedStore } = useAuth();
  const { success } = useToast();

  const [unreadOrdersCount, setUnreadOrdersCount] = useState(0);
  const [lastIncomingOrderId, setLastIncomingOrderId] = useState<string | null>(null);
  const [notificationPermission, setNotificationPermission] = useState<BrowserNotifPermission>(
    getInitialNotificationPermission
  );
  const seenIdsRef = useRef<Set<string>>(new Set());

  const clearUnreadOrders = useCallback(() => {
    setUnreadOrdersCount(0);
  }, []);

  const requestNotificationPermission = useCallback(async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setNotificationPermission('unsupported');
      return;
    }
    try {
      const result = await Notification.requestPermission();
      setNotificationPermission(result);
      if (result === 'granted') {
        success('Notifikasi browser aktif', 'Anda akan menerima pemberitahuan saat order masuk.');
      }
    } catch {
      // Ignore permission prompt errors
    }
  }, [success]);

  useEffect(() => {
    if (!user || !ownedStore?.id) {
      setUnreadOrdersCount(0);
      setLastIncomingOrderId(null);
      seenIdsRef.current.clear();
      return;
    }

    const storeId = ownedStore.id;

    const handleIncomingOrder = (row: OrderInsertPayload) => {
      if (row.id) {
        if (seenIdsRef.current.has(row.id)) return;
        seenIdsRef.current.add(row.id);
        setLastIncomingOrderId(row.id);
      }

      const buyerName =
        typeof row.nama_penerima === 'string' && row.nama_penerima.trim()
          ? row.nama_penerima.trim()
          : 'Pembeli';
      const totalText = formatRupiah(Number(row.total ?? 0));
      const alertTitle = `Order masuk! ${totalText} dari ${buyerName}`;

      setUnreadOrdersCount((prev) => prev + 1);
      playOrderNotificationSound();
      success(alertTitle);
      showBrowserOrderNotification('DepokLaris — Order Masuk!', `${totalText} dari ${buyerName}`);
    };

    const pgChannel = supabase
      .channel(`seller-orders:${storeId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'orders',
          filter: `store_id=eq.${storeId}`,
        },
        (payload) => {
          handleIncomingOrder((payload.new ?? {}) as OrderInsertPayload);
        }
      )
      .subscribe();

    // Instant Realtime Broadcast fallback for web orders even if Postgres Replication isn't enabled
    const broadcastChannel = supabase
      .channel(`seller-orders-ping:${storeId}`)
      .on('broadcast', { event: 'new_order' }, ({ payload }) => {
        handleIncomingOrder((payload ?? {}) as OrderInsertPayload);
      })
      .subscribe();

    return () => {
      supabase.removeChannel(pgChannel);
      supabase.removeChannel(broadcastChannel);
    };
  }, [user, ownedStore?.id, success]);

  return (
    <SellerAlertsContext.Provider
      value={{
        unreadOrdersCount,
        lastIncomingOrderId,
        notificationPermission,
        requestNotificationPermission,
        clearUnreadOrders,
      }}
    >
      {children}
    </SellerAlertsContext.Provider>
  );
}

export function useSellerAlerts(): SellerAlertsContextValue {
  const ctx = useContext(SellerAlertsContext);
  if (!ctx) {
    throw new Error('useSellerAlerts harus digunakan di dalam SellerAlertsProvider');
  }
  return ctx;
}

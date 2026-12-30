import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import {
  createBuyerProfile,
  ensureProfileForOAuthUser,
  getProfileById,
} from '../services/profiles';
import { getStoreByOwner } from '../services/stores';
import type { Profile, Store, UserRole } from '../types/database';

interface SignInResult {
  user: User;
  profile: Profile | null;
  profileMissing: boolean;
  role: UserRole;
  ownedStore: Store | null;
  hasStore: boolean;
}

export interface SignUpPayload {
  nama: string;
  email: string;
  password: string;
  no_wa: string;
  kecamatan: string;
  alamat?: string;
  alamat_detail?: string;
  patokan?: string;
  latitude?: number | null;
  longitude?: number | null;
}

export interface SignUpResult {
  user: User;
  profile: Profile | null;
  profileMissing: boolean;
  role: UserRole;
  needsEmailConfirmation: boolean;
}

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  profileMissing: boolean;
  role: UserRole | null;
  ownedStore: Store | null;
  hasStore: boolean;
  loading: boolean;
  isPasswordRecovery: boolean;
  clearPasswordRecovery: () => void;
  signIn: (email: string, password: string) => Promise<SignInResult>;
  signInWithOAuth: (provider: 'google' | 'facebook', returnTo?: string | null) => Promise<void>;
  setSessionFromTokens: (accessToken: string, refreshToken: string) => Promise<SignInResult>;
  signUp: (payload: SignUpPayload) => Promise<SignUpResult>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<Profile | null>;
  refreshStore: () => Promise<Store | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function normalizeRole(raw: string | null | undefined): UserRole {
  if (raw === 'admin') return 'admin';
  if (raw === 'penjual') return 'penjual';
  return 'pembeli';
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [profileMissing, setProfileMissing] = useState(false);
  const [ownedStore, setOwnedStore] = useState<Store | null>(null);
  const [loading, setLoading] = useState(true);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState(false);

  const clearPasswordRecovery = useCallback(() => {
    setIsPasswordRecovery(false);
  }, []);

  const loadAccountData = useCallback(async (authUser: User) => {
    const [initialProf, storeRes] = await Promise.all([
      getProfileById(authUser.id).catch(() => null),
      getStoreByOwner(authUser.id).catch(() => null),
    ]);

    let profRes = initialProf;

    // After OAuth redirect back, create a pembeli profile row only if missing
    if (!profRes) {
      const provider = String(authUser.app_metadata?.provider || '').toLowerCase();
      const providers = Array.isArray(authUser.app_metadata?.providers)
        ? authUser.app_metadata.providers.map((p) => String(p).toLowerCase())
        : [];
      const isOAuthUser =
        provider === 'google' ||
        provider === 'facebook' ||
        providers.includes('google') ||
        providers.includes('facebook');

      if (isOAuthUser) {
        const meta = authUser.user_metadata ?? {};
        const nama =
          (typeof meta.full_name === 'string' && meta.full_name) ||
          (typeof meta.name === 'string' && meta.name) ||
          null;
        const fotoUrl =
          (typeof meta.avatar_url === 'string' && meta.avatar_url) ||
          (typeof meta.picture === 'string' && meta.picture) ||
          null;

        profRes = await ensureProfileForOAuthUser({
          id: authUser.id,
          nama,
          email: authUser.email ?? null,
          foto_url: fotoUrl,
        }).catch(() => null);
      }
    }

    setProfile(profRes);
    setProfileMissing(!profRes);
    setOwnedStore(storeRes);

    return { profile: profRes, ownedStore: storeRes };
  }, []);

  useEffect(() => {
    let active = true;

    async function init() {
      try {
        const {
          data: { session: currentSession },
        } = await supabase.auth.getSession();

        if (!active) return;
        setSession(currentSession);
        setUser(currentSession?.user ?? null);

        if (currentSession?.user) {
          await loadAccountData(currentSession.user);
        } else {
          setProfile(null);
          setProfileMissing(false);
          setOwnedStore(null);
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    init();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (event, nextSession) => {
      if (!active) return;
      if (event === 'PASSWORD_RECOVERY') {
        setIsPasswordRecovery(true);
      }
      setSession(nextSession);
      setUser(nextSession?.user ?? null);

      if (nextSession?.user) {
        await loadAccountData(nextSession.user);
      } else {
        setProfile(null);
        setProfileMissing(false);
        setOwnedStore(null);
        setIsPasswordRecovery(false);
      }
      if (active) setLoading(false);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [loadAccountData]);

  const signIn = useCallback(async (email: string, password: string): Promise<SignInResult> => {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) throw error;
    if (!data.user) throw new Error('Data pengguna tidak ditemukan.');

    const [profRes, storeRes] = await Promise.all([
      getProfileById(data.user.id).catch(() => null),
      getStoreByOwner(data.user.id).catch(() => null),
    ]);

    setSession(data.session);
    setUser(data.user);
    setProfile(profRes);
    setProfileMissing(!profRes);
    setOwnedStore(storeRes);

    const effectiveRole = normalizeRole(profRes?.role);

    return {
      user: data.user,
      profile: profRes,
      profileMissing: !profRes,
      role: effectiveRole,
      ownedStore: storeRes,
      hasStore: Boolean(storeRes),
    };
  }, []);

  const signInWithOAuth = useCallback(
    async (provider: 'google' | 'facebook', returnTo?: string | null): Promise<void> => {
      const redirectTo = returnTo
        ? `${window.location.origin}${returnTo}`
        : `${window.location.origin}/`;
      const { error } = await supabase.auth.signInWithOAuth({
        provider,
        options: { redirectTo },
      });
      if (error) {
        const msg = (error.message || '').toLowerCase();
        const label = provider === 'google' ? 'Google' : 'Facebook';
        if (msg.includes('not enabled') || msg.includes('unsupported provider')) {
          throw new Error(
            `Login dengan ${label} belum diaktifkan di pengaturan Supabase Auth.`
          );
        }
        throw error;
      }
    },
    []
  );

  const setSessionFromTokens = useCallback(
    async (accessToken: string, refreshToken: string): Promise<SignInResult> => {
      const { data, error } = await supabase.auth.setSession({
        access_token: accessToken,
        refresh_token: refreshToken,
      });
      if (error) throw error;
      if (!data.user || !data.session) {
        throw new Error('Gagal memulihkan sesi dari QR code.');
      }

      const [profRes, storeRes] = await Promise.all([
        getProfileById(data.user.id).catch(() => null),
        getStoreByOwner(data.user.id).catch(() => null),
      ]);

      setSession(data.session);
      setUser(data.user);
      setProfile(profRes);
      setProfileMissing(!profRes);
      setOwnedStore(storeRes);

      return {
        user: data.user,
        profile: profRes,
        profileMissing: !profRes,
        role: normalizeRole(profRes?.role),
        ownedStore: storeRes,
        hasStore: Boolean(storeRes),
      };
    },
    []
  );

  const signUp = useCallback(async (payload: SignUpPayload): Promise<SignUpResult> => {
    const cleanEmail = payload.email.trim();
    const cleanNama = payload.nama.trim();
    const cleanWa = payload.no_wa.trim();
    const cleanKecamatan = payload.kecamatan.trim();

    const cleanAlamat = payload.alamat?.trim() || null;
    const cleanAlamatDetail = payload.alamat_detail?.trim() || cleanAlamat;
    const cleanPatokan = payload.patokan?.trim() || null;
    const cleanLat = typeof payload.latitude === 'number' && Number.isFinite(payload.latitude)
      ? payload.latitude
      : null;
    const cleanLng = typeof payload.longitude === 'number' && Number.isFinite(payload.longitude)
      ? payload.longitude
      : null;

    const { data, error } = await supabase.auth.signUp({
      email: cleanEmail,
      password: payload.password,
      options: {
        data: {
          nama: cleanNama,
          nomor_wa: cleanWa,
          kecamatan: cleanKecamatan,
          alamat: cleanAlamat,
          alamat_detail: cleanAlamatDetail,
          patokan: cleanPatokan,
          latitude: cleanLat,
          longitude: cleanLng,
          role: 'pembeli',
        },
      },
    });

    if (error) {
      const msg = (error.message || '').toLowerCase();
      if (
        msg.includes('user already registered') ||
        msg.includes('already been registered') ||
        msg.includes('already registered')
      ) {
        throw new Error('Email sudah terdaftar, silakan masuk');
      }
      throw error;
    }

    if (!data.user) {
      throw new Error('Pendaftaran gagal, data akun tidak ditemukan.');
    }

    // Supabase returns an empty identities array when email confirmation is on and email exists
    if (Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      throw new Error('Email sudah terdaftar, silakan masuk');
    }

    let activeSession = data.session;
    let activeUser = data.user;

    // Auto-login if signUp did not immediately establish a session
    if (!activeSession) {
      const loginRes = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password: payload.password,
      });
      if (!loginRes.error && loginRes.data.session && loginRes.data.user) {
        activeSession = loginRes.data.session;
        activeUser = loginRes.data.user;
      }
    }

    // Insert buyer profile row (only succeeds when authenticated or RLS permits)
    let savedProfile: Profile | null = null;
    try {
      savedProfile = await createBuyerProfile({
        id: activeUser.id,
        nama: cleanNama,
        nomor_wa: cleanWa,
        kecamatan: cleanKecamatan,
        alamat: cleanAlamat,
        alamat_detail: cleanAlamatDetail,
        patokan: cleanPatokan,
        latitude: cleanLat,
        longitude: cleanLng,
      });
    } catch {
      savedProfile = await getProfileById(activeUser.id).catch(() => null);
    }

    if (activeSession) {
      setSession(activeSession);
      setUser(activeUser);
      setProfile(savedProfile);
      setProfileMissing(!savedProfile);
      setOwnedStore(null);
      return {
        user: activeUser,
        profile: savedProfile,
        profileMissing: !savedProfile,
        role: normalizeRole(savedProfile?.role),
        needsEmailConfirmation: false,
      };
    }

    return {
      user: activeUser,
      profile: savedProfile,
      profileMissing: !savedProfile,
      role: 'pembeli',
      needsEmailConfirmation: true,
    };
  }, []);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    setSession(null);
    setUser(null);
    setProfile(null);
    setProfileMissing(false);
    setOwnedStore(null);
    setIsPasswordRecovery(false);
  }, []);

  const refreshProfile = useCallback(async (): Promise<Profile | null> => {
    if (!user) return null;
    const prof = await getProfileById(user.id).catch(() => null);
    setProfile(prof);
    setProfileMissing(!prof);
    return prof;
  }, [user]);

  const refreshStore = useCallback(async (): Promise<Store | null> => {
    if (!user) return null;
    const store = await getStoreByOwner(user.id).catch(() => null);
    setOwnedStore(store);
    return store;
  }, [user]);

  const effectiveRole: UserRole | null = user ? normalizeRole(profile?.role) : null;

  return (
    <AuthContext.Provider
      value={{
        session,
        user,
        profile,
        profileMissing,
        role: effectiveRole,
        ownedStore,
        hasStore: Boolean(ownedStore),
        loading,
        isPasswordRecovery,
        clearPasswordRecovery,
        signIn,
        signInWithOAuth,
        setSessionFromTokens,
        signUp,
        signOut,
        refreshProfile,
        refreshStore,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth harus digunakan di dalam AuthProvider');
  return ctx;
}

import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { supabase } from '../utils/supabaseClient';
import { authService } from '../services/authService';
import { dedupeAssignments } from '../utils/dodScope';

const AuthContext = createContext(null);

export const ROLE_DASHBOARD_MAP = {
  ADMIN: '/admin/dashboard',
  C_LEVEL: '/c-level/dashboard',
  STAFF: '/staff/dashboard',
  KAPEL: '/oc/dashboard',
  WAKAPEL: '/oc/dashboard',
  DIRECTOR: '/director/dashboard',
  KD: '/kd/dashboard',
  VIEWER: '/director/leaderboard',
};

export const AuthProvider = ({ children }) => {
  const [session, setSession] = useState(() => {
    const pid = localStorage.getItem('profile_id');
    return pid ? { profile_id: pid } : null;
  });
  const [profile, setProfile] = useState(null);
  const [assignments, setAssignments] = useState([]);
  const [registered, setRegistered] = useState(true);
  const [activeRole, setActiveRoleState] = useState(() => localStorage.getItem('active_role'));
  const [loading, setLoading] = useState(true);

  const fetchBackendMe = useCallback(async () => {
    try {
      const res = await authService.getMe();
      const data = res.data;
      const cleanAssignments = dedupeAssignments(data.assignments || []);
      setRegistered(Boolean(data.registered));
      setProfile(data.profile || null);
      setAssignments(cleanAssignments);

      const savedRole = localStorage.getItem('active_role');
      const hasSavedRole = savedRole && cleanAssignments.some((a) => a.role === savedRole);

      if (data.registered && !hasSavedRole && cleanAssignments.length === 1) {
        const onlyRole = cleanAssignments[0].role;
        localStorage.setItem('active_role', onlyRole);
        setActiveRoleState(onlyRole);
      }
    } catch {
      setProfile(null);
      setAssignments([]);
      setSession(null);
      localStorage.removeItem('profile_id');
      localStorage.removeItem('active_role');
    }
  }, []);

  useEffect(() => {
    const pid = localStorage.getItem('profile_id');
    if (pid) {
      fetchBackendMe().finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, [fetchBackendMe]);

  const signInWithName = async (fullName, extra = {}) => {
    const res = await authService.loginByName(fullName, extra);
    const data = res.data;
    const cleanAssignments = dedupeAssignments(data.assignments || []);

    localStorage.setItem('profile_id', data.profile.id);
    setSession({ profile_id: data.profile.id });
    setRegistered(true);
    setProfile(data.profile);
    setAssignments(cleanAssignments);

    const requestedRole = extra.role;
    const matchedRequested =
      requestedRole &&
      cleanAssignments.find(
        (a) =>
          a.role === requestedRole ||
          (requestedRole === 'KAPEL' && (a.role === 'KAPEL' || a.role === 'WAKAPEL'))
      );

    if (matchedRequested) {
      localStorage.setItem('active_role', matchedRequested.role);
      setActiveRoleState(matchedRequested.role);
      return ROLE_DASHBOARD_MAP[matchedRequested.role] || '/select-role';
    }

    if (cleanAssignments.length === 1) {
      const onlyRole = cleanAssignments[0].role;
      localStorage.setItem('active_role', onlyRole);
      setActiveRoleState(onlyRole);
      return ROLE_DASHBOARD_MAP[onlyRole] || '/select-role';
    }

    return '/select-role';
  };

  const selectRole = async (role, assignmentId) => {
    await authService.selectRole(role, assignmentId);
    localStorage.setItem('active_role', role);
    setActiveRoleState(role);
    return ROLE_DASHBOARD_MAP[role] || '/login';
  };

  const signOut = async () => {
    try {
      await authService.logout();
    } catch {
      // Abaikan kegagalan logout jaringan agar sesi lokal tetap bersih
    }
    if (supabase) {
      await supabase.auth.signOut().catch(() => {});
    }
    localStorage.removeItem('profile_id');
    localStorage.removeItem('active_role');
    setActiveRoleState(null);
    setProfile(null);
    setAssignments([]);
    setSession(null);
  };

  return (
    <AuthContext.Provider
      value={{
        session,
        profile,
        assignments,
        registered,
        activeRole,
        loading,
        signInWithName,
        selectRole,
        signOut,
        refreshMe: fetchBackendMe,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth harus digunakan di dalam AuthProvider');
  return ctx;
};

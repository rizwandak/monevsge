import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import AuthLayout from '../layouts/AuthLayout';
import DashboardLayout from '../layouts/DashboardLayout';
import ProtectedRoute from './ProtectedRoute';
import RoleRoute from './RoleRoute';
import LoginPage from '../pages/auth/LoginPage';
import LoginKapelPage from '../pages/auth/LoginKapelPage';
import AuthCallbackPage from '../pages/auth/AuthCallbackPage';
import SelectRolePage from '../pages/auth/SelectRolePage';
import UnauthorizedPage from '../pages/auth/UnauthorizedPage';
import AccountNotRegisteredPage from '../pages/auth/AccountNotRegisteredPage';
import GlassLoader from '../components/GlassLoader';

const RoleDashboardPage = lazy(() => import('../pages/shared/RoleDashboardPage'));
const ProgramManagementPage = lazy(() => import('../pages/director/ProgramManagementPage'));
const UserManagementPage = lazy(() => import('../pages/admin/UserManagementPage'));
const ProgramEvaluationListPage = lazy(() => import('../pages/shared/ProgramEvaluationListPage'));
const ProgramEvaluationFormPage = lazy(() => import('../pages/shared/ProgramEvaluationFormPage'));
const HrEvaluationFormPage = lazy(() => import('../pages/shared/HrEvaluationFormPage'));
const KpiAssessmentPage = lazy(() => import('../pages/shared/KpiAssessmentPage'));
const LeaderboardPage = lazy(() => import('../pages/shared/LeaderboardPage'));

export default function AppRoutes() {
  return (
    <Suspense fallback={<div className="min-h-dvh flex items-center justify-center bg-[#F6F7F4] p-6"><GlassLoader label="Memuat halaman..." /></div>}>
    <Routes>
      <Route element={<AuthLayout />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/loginkapel" element={<LoginKapelPage />} />
        <Route path="/auth/callback" element={<AuthCallbackPage />} />
        <Route path="/unauthorized" element={<UnauthorizedPage />} />
        <Route path="/account-not-registered" element={<AccountNotRegisteredPage />} />
        <Route path="/select-role" element={<SelectRolePage />} />
      </Route>

      <Route element={<ProtectedRoute />}>
        <Route element={<RoleRoute allowedRoles={['ADMIN']} />}>
          <Route
            element={
              <DashboardLayout
                title="Workspace Admin · Directorate of Development"
                navItems={[
                  { label: 'Dashboard & Rekap Jawaban', to: '/admin/dashboard' },
                  { label: 'Manajemen Pengguna', to: '/admin/users' },
                  { label: 'Manajemen Proker', to: '/admin/programs' },
                ]}
              />
            }
          >
            <Route path="/admin/dashboard" element={<RoleDashboardPage roleTitle="Admin" />} />
            <Route path="/admin/users" element={<UserManagementPage />} />
            <Route path="/admin/programs" element={<ProgramManagementPage />} />
          </Route>
        </Route>

        <Route element={<RoleRoute allowedRoles={['C_LEVEL']} />}>
          <Route
            element={
              <DashboardLayout
                title="Workspace C-Level · Directorate of Development"
                navItems={[
                  { label: 'Ringkasan Tugas', to: '/c-level/dashboard' },
                  { label: 'Evaluasi Proker (SC)', to: '/c-level/evaluations/programs' },
                  { label: 'Evaluasi Kinerja Staff', to: '/c-level/evaluations/hr' },
                ]}
              />
            }
          >
            <Route path="/c-level/dashboard" element={<RoleDashboardPage roleTitle="C-Level" />} />
            <Route
              path="/c-level/evaluations/programs"
              element={<ProgramEvaluationListPage basePath="/c-level/evaluations/programs" />}
            />
            <Route
              path="/c-level/evaluations/programs/:programId"
              element={<ProgramEvaluationFormPage />}
            />
            <Route path="/c-level/evaluations/hr" element={<HrEvaluationFormPage />} />
          </Route>
        </Route>

        <Route element={<RoleRoute allowedRoles={['STAFF']} />}>
          <Route
            element={
              <DashboardLayout
                title="Workspace Staff · Directorate of Development"
                navItems={[
                  { label: 'Ringkasan Tugas', to: '/staff/dashboard' },
                  { label: 'Evaluasi Kinerja C-Level', to: '/staff/evaluations/hr' },
                ]}
              />
            }
          >
            <Route path="/staff/dashboard" element={<RoleDashboardPage roleTitle="Staff" />} />
            <Route path="/staff/evaluations/hr" element={<HrEvaluationFormPage />} />
          </Route>
        </Route>

        <Route element={<RoleRoute allowedRoles={['KAPEL', 'WAKAPEL']} />}>
          <Route
            element={
              <DashboardLayout
                title="Workspace Ketua Pelaksana (OC)"
                navItems={[
                  { label: 'Ringkasan Tugas', to: '/oc/dashboard' },
                  { label: 'Evaluasi Proker (OC)', to: '/oc/evaluations/programs' },
                ]}
              />
            }
          >
            <Route
              path="/oc/dashboard"
              element={<RoleDashboardPage roleTitle="Organizing Committee" />}
            />
            <Route
              path="/oc/evaluations/programs"
              element={<ProgramEvaluationListPage basePath="/oc/evaluations/programs" />}
            />
            <Route
              path="/oc/evaluations/programs/:programId"
              element={<ProgramEvaluationFormPage />}
            />
          </Route>
        </Route>

        <Route element={<RoleRoute allowedRoles={['DIRECTOR']} />}>
          <Route
            element={
              <DashboardLayout
                title="Dashboard Director of Development"
                navItems={[
                  { label: 'Dashboard & Rekap Jawaban', to: '/director/dashboard' },
                  { label: 'Manajemen Proker', to: '/director/programs' },
                  { label: 'Tinjau Evaluasi Proker', to: '/director/evaluations/programs' },
                  { label: 'Penilaian KPI (75%)', to: '/director/kpi' },
                  { label: 'Klasemen KPI', to: '/director/leaderboard' },
                ]}
              />
            }
          >
            <Route
              path="/director/dashboard"
              element={<RoleDashboardPage roleTitle="Director of Development" />}
            />
            <Route path="/director/programs" element={<ProgramManagementPage />} />
            <Route
              path="/director/evaluations/programs"
              element={<ProgramEvaluationListPage basePath="/director/evaluations/programs" />}
            />
            <Route
              path="/director/evaluations/programs/:programId"
              element={<ProgramEvaluationFormPage />}
            />
            <Route path="/director/kpi" element={<KpiAssessmentPage />} />
            <Route path="/director/leaderboard" element={<LeaderboardPage />} />
          </Route>
        </Route>

        <Route element={<RoleRoute allowedRoles={['KD']} />}>
          <Route
            element={
              <DashboardLayout
                title="Workspace Penilai KD · Directorate of Development"
                navItems={[
                  { label: 'Ringkasan Tugas', to: '/kd/dashboard' },
                  { label: 'Penilaian KD (25%)', to: '/kd/assessments' },
                  { label: 'Klasemen KPI', to: '/kd/results' },
                ]}
              />
            }
          >
            <Route path="/kd/dashboard" element={<RoleDashboardPage roleTitle="Penilai KD" />} />
            <Route path="/kd/assessments" element={<KpiAssessmentPage />} />
            <Route path="/kd/results" element={<LeaderboardPage />} />
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
    </Suspense>
  );
}

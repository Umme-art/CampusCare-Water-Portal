import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import ProtectedRoute from './components/common/ProtectedRoute';

import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import VerifyEmailPage from './pages/VerifyEmailPage';
import TrackComplaintPage from './pages/TrackComplaintPage';

import StudentDashboard from './pages/student/StudentDashboard';
import SubmitComplaintPage from './pages/student/SubmitComplaintPage';
import MyComplaintsPage from './pages/student/MyComplaintsPage';
import ProfilePage from './pages/student/ProfilePage';
import NotificationsPage from './pages/shared/NotificationsPage';

import StaffDashboard from './pages/staff/StaffDashboard';
import StaffComplaintsPage from './pages/staff/StaffComplaintsPage';

import AdminDashboard from './pages/admin/AdminDashboard';
import AdminLoginPage from './pages/admin/AdminLoginPage';
import AdminComplaintsPage from './pages/admin/AdminComplaintsPage';
import DuplicateComplaintsPage from './pages/admin/DuplicateComplaintsPage';
import ManageDepartmentsPage from './pages/admin/ManageDepartmentsPage';
import ManageStudentsPage from './pages/admin/ManageStudentsPage';
import AssignComplaintsPage from './pages/admin/AssignComplaintsPage';
import AnalyticsPage from './pages/admin/AnalyticsPage';
import AIInsightsPage from './pages/admin/AIInsightsPage';
import AquaAdminAssistantPage from './pages/admin/AquaAdminAssistantPage';
import ManageCategoriesPage from './pages/admin/ManageCategoriesPage';
import ManageWaterStationsPage from './pages/admin/ManageWaterStationsPage';
import SettingsPage from './pages/admin/SettingsPage';

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <Routes>
            {/* Public Routes */}
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/admin/login" element={<AdminLoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/verify-email" element={<VerifyEmailPage />} />
            <Route path="/track" element={<TrackComplaintPage />} />

            {/* Student Routes */}
            <Route
              path="/student/dashboard"
              element={
                <ProtectedRoute roles={['student']}>
                  <StudentDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/student/submit"
              element={
                <ProtectedRoute roles={['student']}>
                  <SubmitComplaintPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/student/complaints"
              element={
                <ProtectedRoute roles={['student']}>
                  <MyComplaintsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/student/track"
              element={
                <ProtectedRoute roles={['student']}>
                  <TrackComplaintPage embedded />
                </ProtectedRoute>
              }
            />
            <Route
              path="/student/notifications"
              element={
                <ProtectedRoute roles={['student']}>
                  <NotificationsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/student/profile"
              element={
                <ProtectedRoute roles={['student']}>
                  <ProfilePage />
                </ProtectedRoute>
              }
            />

            {/* Department Staff Routes */}
            <Route
              path="/staff/dashboard"
              element={
                <ProtectedRoute roles={['staff']}>
                  <StaffDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/staff/complaints"
              element={
                <ProtectedRoute roles={['staff']}>
                  <StaffComplaintsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/staff/notifications"
              element={
                <ProtectedRoute roles={['staff']}>
                  <NotificationsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/staff/profile"
              element={
                <ProtectedRoute roles={['staff']}>
                  <ProfilePage />
                </ProtectedRoute>
              }
            />

            {/* Admin Routes */}
            <Route
              path="/admin/dashboard"
              element={
                <ProtectedRoute roles={['admin']}>
                  <AdminDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/complaints"
              element={
                <ProtectedRoute roles={['admin']}>
                  <AdminComplaintsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/duplicates"
              element={
                <ProtectedRoute roles={['admin']}>
                  <DuplicateComplaintsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/profile"
              element={
                <ProtectedRoute roles={['admin']}>
                  <ProfilePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/departments"
              element={
                <ProtectedRoute roles={['admin']}>
                  <ManageDepartmentsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/students"
              element={
                <ProtectedRoute roles={['admin']}>
                  <ManageStudentsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/assign"
              element={
                <ProtectedRoute roles={['admin']}>
                  <AssignComplaintsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/analytics"
              element={
                <ProtectedRoute roles={['admin']}>
                  <AnalyticsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/ai-insights"
              element={
                <ProtectedRoute roles={['admin']}>
                  <AIInsightsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/aqua-ai"
              element={
                <ProtectedRoute roles={['admin']}>
                  <AquaAdminAssistantPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/categories"
              element={
                <ProtectedRoute roles={['admin']}>
                  <ManageCategoriesPage initialView="categories" />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/subcategories"
              element={
                <ProtectedRoute roles={['admin']}>
                  <ManageCategoriesPage initialView="subcategories" />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/water-stations"
              element={
                <ProtectedRoute roles={['admin']}>
                  <ManageWaterStationsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/settings"
              element={
                <ProtectedRoute roles={['admin']}>
                  <SettingsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/notifications"
              element={
                <ProtectedRoute roles={['admin']}>
                  <NotificationsPage />
                </ProtectedRoute>
              }
            />

            {/* Fallback */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}

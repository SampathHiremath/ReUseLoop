import { BrowserRouter, Route, Routes } from 'react-router-dom';
import Navbar from './components/Navbar';
import ProtectedRoute from './components/ProtectedRoute';
import { AuthProvider } from './context/AuthContext';
import DashboardPage from './pages/DashboardPage';
import ExploreResourcesPage from './pages/ExploreResourcesPage';
import HomePage from './pages/HomePage';
import LoginPage from './pages/LoginPage';
import MyResourcesPage from './pages/MyResourcesPage';
import NotFoundPage from './pages/NotFoundPage';
import OrganizationPage from './pages/OrganizationPage';
import ProfilePage from './pages/ProfilePage';
import RegisterPage from './pages/RegisterPage';
import ResourceDetailPage from './pages/ResourceDetailPage';
import ResourceFormPage from './pages/ResourceFormPage';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <div className="min-h-screen bg-[#F6F8F5] text-[#1F2924]">
          <Navbar />
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/resources" element={<ExploreResourcesPage />} />
            <Route
              path="/resources/new"
              element={
                <ProtectedRoute>
                  <ResourceFormPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/resources/:id/edit"
              element={
                <ProtectedRoute>
                  <ResourceFormPage />
                </ProtectedRoute>
              }
            />
            <Route path="/resources/:id" element={<ResourceDetailPage />} />
            <Route
              path="/my-resources"
              element={
                <ProtectedRoute>
                  <MyResourcesPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard"
              element={
                <ProtectedRoute>
                  <DashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/profile"
              element={
                <ProtectedRoute>
                  <ProfilePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/organization"
              element={
                <ProtectedRoute>
                  <OrganizationPage />
                </ProtectedRoute>
              }
            />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </div>
      </BrowserRouter>
    </AuthProvider>
  );
}

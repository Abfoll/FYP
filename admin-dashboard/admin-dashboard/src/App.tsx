import React, { useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { CssBaseline, Typography, Box, CircularProgress } from '@mui/material';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ToastContainer } from 'react-toastify';
import { DashboardLayout } from './components/Layout/DashboardLayout';
import { Dashboard } from './pages/Dashboard';
import { Buses } from './pages/Buses';
import { Routes as RoutesPage } from './pages/Routes';
import { Students } from './pages/Students';
import { Parents } from './pages/Parents';
import { Drivers } from './pages/Drivers';
import { Trips } from './pages/Trips';
import { Payments } from './pages/Payments';
import { Analytics } from './pages/Analytics';
import { Settings } from './pages/Settings';
import { Login } from './pages/Login';
import { isAdminAuthenticated } from './services/auth';
import 'react-toastify/dist/ReactToastify.css';
import './App.css';

const queryClient = new QueryClient();

const PlaceholderPage: React.FC<{ title: string }> = ({ title }) => (
  <Typography variant="h5">{title} page is coming soon.</Typography>
);

const ProtectedLayout: React.FC = () => {
  const navigate = useNavigate();
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // Check authentication after component mounts to avoid synchronous navigation
    if (!isAdminAuthenticated()) {
      navigate('/login', { replace: true });
    }
    setIsLoading(false);
  }, [navigate]);

  if (isLoading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="100vh">
        <CircularProgress />
      </Box>
    );
  }

  return <DashboardLayout />;
};

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <CssBaseline />
        <Routes>
          <Route path="/" element={<ProtectedLayout />}>
            <Route index element={<Dashboard />} />
            <Route path="buses" element={<Buses />} />
            <Route path="routes" element={<RoutesPage />} />
            <Route path="students" element={<Students />} />
            <Route path="parents" element={<Parents />} />
            <Route path="drivers" element={<Drivers />} />
            <Route path="trips" element={<Trips />} />
            <Route path="payments" element={<Payments />} />
            <Route path="analytics" element={<Analytics />} />
            <Route path="settings" element={<Settings />} />
            <Route path="profile" element={<PlaceholderPage title="Profile" />} />
            <Route path="*" element={<Navigate to="/" />} />
          </Route>
          <Route path="/login" element={<Login />} />
        </Routes>
        <ToastContainer position="top-right" autoClose={3000} />
      </BrowserRouter>
    </QueryClientProvider>
  );
}

export default App;

// admin-dashboard/src/pages/Dashboard/index.tsx
import React, { useEffect, useState } from 'react';
import {
  Grid,
  Card,
  CardContent,
  Typography,
  Box,
  LinearProgress,
  Chip,
  IconButton
} from '@mui/material';
import {
  DirectionsBus as BusIcon,
  People as PeopleIcon,
  School as SchoolIcon,
  Warning as WarningIcon,
  TrendingUp,
  TrendingDown,
  Refresh
} from '@mui/icons-material';
import { useQuery } from '@tanstack/react-query';
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer
} from 'recharts';
import { api } from '../../services';
import { useSocket } from '../../hooks';
import { formatNumber } from '../../utils';
const COLORS = ['#0086AA', '#009688', '#FF6B6B', '#FFC107', '#9C27B0'];

interface DashboardAlert {
  title: string;
  message: string;
  timestamp: string | number;
  severity?: 'high' | 'medium' | 'low';
  type?: string;
}

const StatCard: React.FC<{
  title: string;
  value: number;
  icon: React.ReactElement;
  color: string;
  trend?: number;
}> = ({ title, value, icon, color, trend }) => (
  <Card sx={{ height: '100%' }}>
    <CardContent>
      <Box display="flex" justifyContent="space-between" alignItems="center">
        <Box>
          <Typography color="textSecondary" gutterBottom variant="body2">
            {title}
          </Typography>
          <Typography variant="h4" component="h2">
            {formatNumber(value)}
          </Typography>
          {trend !== undefined && (
            <Box display="flex" alignItems="center" mt={1}>
              {trend > 0 ? (
                <TrendingUp sx={{ color: 'success.main', fontSize: 16 }} />
              ) : (
                <TrendingDown sx={{ color: 'error.main', fontSize: 16 }} />
              )}
              <Typography
                variant="body2"
                color={trend > 0 ? 'success.main' : 'error.main'}
                ml={0.5}
              >
                {Math.abs(trend)}%
              </Typography>
            </Box>
          )}
        </Box>
        <Box
          sx={{
            backgroundColor: `${color}20`,
            borderRadius: '50%',
            p: 1.5,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}
        >
          <Box sx={{ color, '& svg': { fontSize: 40 } }}>
            {icon}
          </Box>
        </Box>
      </Box>
    </CardContent>
  </Card>
);

const AlertCard: React.FC<{ alert: DashboardAlert }> = ({ alert }) => (
  <Card sx={{ mb: 1, bgcolor: alert.severity === 'high' ? 'error.light' : 'warning.light' }}>
    <CardContent>
      <Box display="flex" alignItems="center">
        <WarningIcon sx={{ mr: 1, color: alert.severity === 'high' ? 'error' : 'warning' }} />
        <Box flex={1}>
          <Typography variant="subtitle2">{alert.title}</Typography>
          <Typography variant="caption" color="textSecondary">
            {alert.message} • {new Date(alert.timestamp).toLocaleTimeString()}
          </Typography>
        </Box>
        <Chip
          label={alert.type}
          size="small"
          color={alert.severity === 'high' ? 'error' : 'warning'}
        />
      </Box>
    </CardContent>
  </Card>
);

export const Dashboard: React.FC = () => {
  const [alerts, setAlerts] = useState<DashboardAlert[]>([]);
  const { on, off } = useSocket();

  const { data: stats, isLoading, refetch } = useQuery({
    queryKey: ['dashboard-stats'],
    queryFn: async () => {
      const response = await api.get('/admin/dashboard/stats');
      return response.data;
    }
  });

  const { data: charts } = useQuery({
    queryKey: ['dashboard-charts'],
    queryFn: async () => {
      const response = await api.get('/admin/dashboard/charts');
      return response.data;
    }
  });

  useEffect(() => {
    setupSocketListeners();
    return () => {
      cleanupSocketListeners();
    };
  }, []);

  const setupSocketListeners = () => {
    on<DashboardAlert>('new-alert', (alert: DashboardAlert) => {
      setAlerts(prev => [alert, ...prev].slice(0, 10));
    });

    on<DashboardAlert>('emergency-alert', (alert: DashboardAlert) => {
      setAlerts(prev => [{
        ...alert,
        severity: 'high',
        type: 'emergency'
      }, ...prev]);
    });

    on<DashboardAlert>('speed-alert', (alert: DashboardAlert) => {
      setAlerts(prev => [{
        ...alert,
        severity: 'medium',
        type: 'speed'
      }, ...prev]);
    });
  };

  const cleanupSocketListeners = () => {
    off('new-alert');
    off('emergency-alert');
    off('speed-alert');
  };

  if (isLoading) {
    return <LinearProgress />;
  }

  return (
    <Box>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h5">Dashboard Overview</Typography>
        <IconButton onClick={() => refetch()}>
          <Refresh />
        </IconButton>
      </Box>

      {/* Stats Grid */}
      <Grid container spacing={3} mb={4}>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <StatCard
            title="Active Buses"
            value={stats?.activeBuses || 0}
            icon={<BusIcon />}
            color={COLORS[0]}
            trend={5.2}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <StatCard
            title="Total Students"
            value={stats?.totalStudents || 0}
            icon={<SchoolIcon />}
            color={COLORS[1]}
            trend={2.1}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <StatCard
            title="Active Parents"
            value={stats?.activeParents || 0}
            icon={<PeopleIcon />}
            color={COLORS[2]}
            trend={-0.5}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <StatCard
            title="On-Time Rate"
            value={stats?.onTimeRate || 0}
            icon={<TrendingUp />}
            color={COLORS[3]}
            trend={1.8}
          />
        </Grid>
      </Grid>

      {/* Charts */}
      <Grid container spacing={3}>
        {/* Trip Volume Chart */}
        <Grid size={{ xs: 12, md: 8 }}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Trip Volume (Last 7 Days)
              </Typography>
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={charts?.tripVolume}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="date" />
                  <YAxis />
                  <Tooltip />
                  <Legend />
                  <Line type="monotone" dataKey="morning" stroke={COLORS[0]} />
                  <Line type="monotone" dataKey="afternoon" stroke={COLORS[1]} />
                </LineChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </Grid>

        {/* Attendance Rate */}
        <Grid size={{ xs: 12, md: 4 }}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Attendance Rate
              </Typography>
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie
                    data={charts?.attendanceRate}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={80}
                    fill="#8884d8"
                    paddingAngle={5}
                    dataKey="value"
                    label
                  >
                    {charts?.attendanceRate?.map((entry: any, index: number) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </Grid>

        {/* Delay Analysis */}
        <Grid size={{ xs: 12, md: 6 }}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Delay Analysis by Route
              </Typography>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={charts?.delayAnalysis}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="route" />
                  <YAxis />
                  <Tooltip />
                  <Bar dataKey="averageDelay" fill={COLORS[2]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </Grid>

        {/* Recent Alerts */}
        <Grid size={{ xs: 12, md: 6 }}>
          <Card>
            <CardContent>
              <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
                <Typography variant="h6">Recent Alerts</Typography>
                <Chip label={`${alerts.length} active`} color="warning" size="small" />
              </Box>
              <Box sx={{ maxHeight: 300, overflow: 'auto' }}>
                {alerts.length > 0 ? (
                  alerts.map((alert, index) => (
                    <AlertCard key={index} alert={alert} />
                  ))
                ) : (
                  <Typography color="textSecondary" align="center">
                    No active alerts
                  </Typography>
                )}
              </Box>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Box>
  );
};
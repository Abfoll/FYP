import React from 'react';
import {
  Box,
  Card,
  CardContent,
  Grid,
  Stack,
  Typography
} from '@mui/material';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, BarChart, Bar } from 'recharts';
import { TrendingUp as TrendingUpIcon, People as PeopleIcon, DirectionsBus as BusIcon, AttachMoney as MoneyIcon } from '@mui/icons-material';

const attendanceData = [
  { month: 'Jan', attendance: 92, trips: 120 },
  { month: 'Feb', attendance: 93, trips: 128 },
  { month: 'Mar', attendance: 95, trips: 132 },
  { month: 'Apr', attendance: 96, trips: 138 }
];

const routeLoadData = [
  { route: 'RT-01', load: 86 },
  { route: 'RT-02', load: 74 },
  { route: 'RT-03', load: 63 },
  { route: 'RT-04', load: 91 }
];

const analyticsStats = [
  { label: 'Attendance rate', value: '96%', icon: <PeopleIcon />, color: '#0086AA' },
  { label: 'Fleet utilization', value: '87%', icon: <BusIcon />, color: '#009688' },
  { label: 'Trip growth', value: '+12%', icon: <TrendingUpIcon />, color: '#43A047' },
  { label: 'Collection rate', value: '82%', icon: <MoneyIcon />, color: '#FB8C00' }
];

export const Analytics: React.FC = () => (
  <Box>
    <Typography variant="h4" fontWeight={700} mb={1}>Analytics</Typography>
    <Typography color="text.secondary" mb={3}>Review attendance, operations, and fee collection performance.</Typography>

    <Grid container spacing={3} mb={3}>
      {analyticsStats.map((stat) => (
        <Grid key={stat.label} size={{ xs: 12, sm: 6, md: 3 }}>
          <Card><CardContent><Stack direction="row" justifyContent="space-between" alignItems="center"><Box><Typography variant="body2" color="text.secondary">{stat.label}</Typography><Typography variant="h4" fontWeight={700}>{stat.value}</Typography></Box><Box sx={{ color: stat.color }}>{stat.icon}</Box></Stack></CardContent></Card>
        </Grid>
      ))}
    </Grid>

    <Grid container spacing={3}>
      <Grid size={{ xs: 12, md: 8 }}>
        <Card>
          <CardContent>
            <Typography variant="h6" gutterBottom>Attendance trend</Typography>
            <ResponsiveContainer width="100%" height={320}>
              <LineChart data={attendanceData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="month" />
                <YAxis />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="attendance" stroke="#0086AA" strokeWidth={3} />
                <Line type="monotone" dataKey="trips" stroke="#009688" strokeWidth={3} />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </Grid>

      <Grid size={{ xs: 12, md: 4 }}>
        <Card>
          <CardContent>
            <Typography variant="h6" gutterBottom>Route load</Typography>
            <ResponsiveContainer width="100%" height={320}>
              <BarChart data={routeLoadData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="route" />
                <YAxis />
                <Tooltip />
                <Bar dataKey="load" fill="#7B1FA2" />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </Grid>
    </Grid>
  </Box>
);
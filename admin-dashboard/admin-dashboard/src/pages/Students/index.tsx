import React, { useMemo, useState } from 'react';
import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Grid,
  MenuItem,
  Select,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography
} from '@mui/material';
import { NotificationsActive as NotificationsActiveIcon, School as SchoolIcon } from '@mui/icons-material';
import { toast } from 'react-toastify';
import { useSocket } from '../../hooks';
import { managedDrivers, managedRoutes, managedStudents } from '../../data/operations';

export const Students: React.FC = () => {
  const [routeFilter, setRouteFilter] = useState<string>('all');
  const { emit } = useSocket();

  const routeMap = useMemo(() => new Map(managedRoutes.map((route) => [route.id, route])), []);
  const driverMap = useMemo(() => {
    const pairs = managedDrivers.map((driver) => [driver.assignedRouteId, driver.name] as const);
    return new Map(pairs);
  }, []);

  const students = useMemo(() => {
    if (routeFilter === 'all') {
      return managedStudents;
    }
    return managedStudents.filter((student) => student.routeId === routeFilter);
  }, [routeFilter]);

  const sendRouteReminder = () => {
    const targets = routeFilter === 'all'
      ? managedStudents.map((student) => student.parentName)
      : students.map((student) => student.parentName);

    emit('parent-app:reminder', {
      category: 'attendance',
      routeId: routeFilter,
      message: 'Please check today\'s pickup and trip status in the parent app.',
      targets
    });

    toast.success(`Reminder sent to ${targets.length} parent app account(s).`);
  };

  return (
    <Box>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        justifyContent="space-between"
        alignItems={{ xs: 'flex-start', sm: 'center' }}
        spacing={2}
        mb={3}
      >
        <Box>
          <Typography variant="h4" fontWeight={700}>Students</Typography>
          <Typography color="text.secondary">Route-linked student operations with parent-app reminders.</Typography>
        </Box>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
          <Select
            size="small"
            value={routeFilter}
            onChange={(event) => setRouteFilter(event.target.value)}
            sx={{ minWidth: 210 }}
          >
            <MenuItem value="all">All paths</MenuItem>
            {managedRoutes.map((route) => (
              <MenuItem key={route.id} value={route.id}>{route.name}</MenuItem>
            ))}
          </Select>
          <Button variant="contained" startIcon={<NotificationsActiveIcon />} onClick={sendRouteReminder}>
            Notify parents in app
          </Button>
        </Stack>
      </Stack>

      <Grid container spacing={3} mb={3}>
        <Grid size={{ xs: 12, md: 4 }}>
          <Card>
            <CardContent>
              <Typography variant="body2" color="text.secondary">Filtered students</Typography>
              <Typography variant="h4" fontWeight={700}>{students.length}</Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid size={{ xs: 12, md: 4 }}>
          <Card>
            <CardContent>
              <Typography variant="body2" color="text.secondary">Present today</Typography>
              <Typography variant="h4" fontWeight={700}>{students.filter((student) => student.attendanceStatus === 'present').length}</Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid size={{ xs: 12, md: 4 }}>
          <Card>
            <CardContent>
              <Typography variant="body2" color="text.secondary">Late or absent</Typography>
              <Typography variant="h4" fontWeight={700}>{students.filter((student) => student.attendanceStatus !== 'present').length}</Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      <Card>
        <CardContent>
          <Typography variant="h6" gutterBottom>Student routing board</Typography>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>Student</TableCell>
                <TableCell>Grade</TableCell>
                <TableCell>Route path</TableCell>
                <TableCell>Pickup stop</TableCell>
                <TableCell>Assigned driver</TableCell>
                <TableCell>Status</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {students.map((student) => {
                const route = routeMap.get(student.routeId);
                const driverName = driverMap.get(student.routeId) || 'Unassigned';

                return (
                  <TableRow key={student.id}>
                    <TableCell>
                      <Typography fontWeight={700}>{student.name}</Typography>
                      <Typography variant="caption" color="text.secondary">Parent: {student.parentName}</Typography>
                    </TableCell>
                    <TableCell>{student.grade}</TableCell>
                    <TableCell>{route?.name || student.routeId}</TableCell>
                    <TableCell>{student.pickupStop}</TableCell>
                    <TableCell>{driverName}</TableCell>
                    <TableCell>
                      <Chip
                        label={student.attendanceStatus}
                        color={
                          student.attendanceStatus === 'present'
                            ? 'success'
                            : student.attendanceStatus === 'late'
                              ? 'warning'
                              : 'error'
                        }
                        size="small"
                      />
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>

          {students.length === 0 && (
            <Stack alignItems="center" py={4}>
              <SchoolIcon color="disabled" sx={{ fontSize: 36, mb: 1 }} />
              <Typography color="text.secondary">No students found for this route filter.</Typography>
            </Stack>
          )}
        </CardContent>
      </Card>
    </Box>
  );
};
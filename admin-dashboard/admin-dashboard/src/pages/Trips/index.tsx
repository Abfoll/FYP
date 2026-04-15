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
import { Notifications as NotificationsIcon, Route as RouteIcon } from '@mui/icons-material';
import { toast } from 'react-toastify';
import { useSocket } from '../../hooks';
import { managedDrivers, managedRoutes, managedStudents } from '../../data/operations';

interface DriverTrip {
  id: string;
  routeId: string;
  routeName: string;
  driverId: string;
  driverName: string;
  bus: string;
  status: 'scheduled' | 'in_progress' | 'completed';
  eta: string;
}

const buildTrips = (): DriverTrip[] => {
  return managedDrivers.map((driver, index) => {
    const route = managedRoutes.find((item) => item.id === driver.assignedRouteId);

    return {
      id: `TR-${String(index + 1).padStart(3, '0')}`,
      routeId: driver.assignedRouteId,
      routeName: route?.name || driver.assignedRouteId,
      driverId: driver.id,
      driverName: driver.name,
      bus: driver.bus,
      status: driver.status === 'on_trip' ? 'in_progress' : driver.status === 'idle' ? 'scheduled' : 'completed',
      eta: driver.status === 'on_trip' ? '14 min' : driver.status === 'idle' ? '28 min' : 'Completed'
    };
  });
};

export const Trips: React.FC = () => {
  const [driverFilter, setDriverFilter] = useState<string>('all');
  const { emit } = useSocket();

  const trips = useMemo(() => {
    const source = buildTrips();
    if (driverFilter === 'all') {
      return source;
    }
    return source.filter((trip) => trip.driverId === driverFilter);
  }, [driverFilter]);

  const sendTripReminder = (trip: DriverTrip) => {
    const parents = managedStudents
      .filter((student) => student.routeId === trip.routeId)
      .map((student) => student.parentName);

    emit('parent-app:trip-update', {
      tripId: trip.id,
      driverId: trip.driverId,
      routeId: trip.routeId,
      status: trip.status,
      message: `${trip.routeName} is ${trip.status.replace('_', ' ')}. Open parent app for live bus tracking.`,
      parents
    });

    toast.success(`Trip update sent to ${parents.length} parent account(s).`);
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
          <Typography variant="h4" fontWeight={700}>Trips</Typography>
          <Typography color="text.secondary">Trips are dynamically connected to assigned drivers and route paths.</Typography>
        </Box>
        <Select size="small" value={driverFilter} onChange={(event) => setDriverFilter(event.target.value)} sx={{ minWidth: 220 }}>
          <MenuItem value="all">All drivers</MenuItem>
          {managedDrivers.map((driver) => (
            <MenuItem key={driver.id} value={driver.id}>{driver.name}</MenuItem>
          ))}
        </Select>
      </Stack>

      <Grid container spacing={3} mb={3}>
        <Grid size={{ xs: 12, md: 4 }}>
          <Card>
            <CardContent>
              <Typography variant="body2" color="text.secondary">Trips in view</Typography>
              <Typography variant="h4" fontWeight={700}>{trips.length}</Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid size={{ xs: 12, md: 4 }}>
          <Card>
            <CardContent>
              <Typography variant="body2" color="text.secondary">In progress</Typography>
              <Typography variant="h4" fontWeight={700}>{trips.filter((trip) => trip.status === 'in_progress').length}</Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid size={{ xs: 12, md: 4 }}>
          <Card>
            <CardContent>
              <Typography variant="body2" color="text.secondary">Parents reachable</Typography>
              <Typography variant="h4" fontWeight={700}>{new Set(managedStudents.map((student) => student.parentName)).size}</Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      <Card>
        <CardContent>
          <Typography variant="h6" gutterBottom>Driver-linked trip board</Typography>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>Trip</TableCell>
                <TableCell>Route path</TableCell>
                <TableCell>Driver</TableCell>
                <TableCell>Bus</TableCell>
                <TableCell>Status</TableCell>
                <TableCell>ETA</TableCell>
                <TableCell>Reminder</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {trips.map((trip) => (
                <TableRow key={trip.id}>
                  <TableCell>{trip.id}</TableCell>
                  <TableCell>
                    <Stack direction="row" spacing={1} alignItems="center">
                      <RouteIcon fontSize="small" />
                      <Typography>{trip.routeName}</Typography>
                    </Stack>
                  </TableCell>
                  <TableCell>{trip.driverName}</TableCell>
                  <TableCell>{trip.bus}</TableCell>
                  <TableCell>
                    <Chip
                      size="small"
                      label={trip.status}
                      color={trip.status === 'in_progress' ? 'primary' : trip.status === 'scheduled' ? 'warning' : 'success'}
                    />
                  </TableCell>
                  <TableCell>{trip.eta}</TableCell>
                  <TableCell>
                    <Button size="small" variant="outlined" startIcon={<NotificationsIcon />} onClick={() => sendTripReminder(trip)}>
                      Notify app
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>

          <Stack direction="row" spacing={1} mt={2} useFlexGap flexWrap="wrap">
            <Chip label="Driver assignments update trips" color="primary" />
            <Chip label="Trip reminders notify parent app" color="success" />
            <Chip label="Route path names shown per trip" color="info" />
          </Stack>
        </CardContent>
      </Card>
    </Box>
  );
};
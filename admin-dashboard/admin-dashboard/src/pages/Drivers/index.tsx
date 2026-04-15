import React, { useMemo, useState } from 'react';
import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Grid,
  Stack,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography
} from '@mui/material';
import { NotificationsActive as NotificationsActiveIcon } from '@mui/icons-material';
import { toast } from 'react-toastify';
import { useSocket } from '../../hooks';
import { managedDrivers, managedRoutes, managedStudents } from '../../data/operations';

export const Drivers: React.FC = () => {
  const [availability, setAvailability] = useState<Record<string, boolean>>(() => {
    const map: Record<string, boolean> = {};
    managedDrivers.forEach((driver) => {
      map[driver.id] = driver.status !== 'offline';
    });
    return map;
  });

  const { emit } = useSocket();
  const routeMap = useMemo(() => new Map(managedRoutes.map((route) => [route.id, route.name])), []);

  const sendDriverReminder = (driverId: string) => {
    const driver = managedDrivers.find((item) => item.id === driverId);
    if (!driver) {
      return;
    }

    const impactedParents = managedStudents
      .filter((student) => student.routeId === driver.assignedRouteId)
      .map((student) => student.parentName);

    emit('parent-app:trip-reminder', {
      driverId,
      driver: driver.name,
      routeId: driver.assignedRouteId,
      message: `Driver ${driver.name} updated trip status. Open the parent app for live tracking.`,
      parents: impactedParents
    });

    toast.success(`Driver reminder sent to ${impactedParents.length} parent app account(s).`);
  };

  return (
    <Box>
      <Typography variant="h4" fontWeight={700} mb={1}>Drivers</Typography>
      <Typography color="text.secondary" mb={3}>Manage driver availability, assignments, and trip reminders.</Typography>

      <Grid container spacing={3} mb={3}>
        <Grid size={{ xs: 12, md: 4 }}>
          <Card>
            <CardContent>
              <Typography variant="body2" color="text.secondary">Total drivers</Typography>
              <Typography variant="h4" fontWeight={700}>{managedDrivers.length}</Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid size={{ xs: 12, md: 4 }}>
          <Card>
            <CardContent>
              <Typography variant="body2" color="text.secondary">Available now</Typography>
              <Typography variant="h4" fontWeight={700}>{Object.values(availability).filter(Boolean).length}</Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid size={{ xs: 12, md: 4 }}>
          <Card>
            <CardContent>
              <Typography variant="body2" color="text.secondary">Active routes covered</Typography>
              <Typography variant="h4" fontWeight={700}>{new Set(managedDrivers.map((driver) => driver.assignedRouteId)).size}</Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      <Card>
        <CardContent>
          <Typography variant="h6" gutterBottom>Driver operations board</Typography>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>Driver</TableCell>
                <TableCell>Bus</TableCell>
                <TableCell>Assigned route</TableCell>
                <TableCell>Status</TableCell>
                <TableCell>Available</TableCell>
                <TableCell>Reminder</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {managedDrivers.map((driver) => (
                <TableRow key={driver.id}>
                  <TableCell>
                    <Typography fontWeight={700}>{driver.name}</Typography>
                    <Typography variant="caption" color="text.secondary">{driver.phone}</Typography>
                  </TableCell>
                  <TableCell>{driver.bus}</TableCell>
                  <TableCell>{routeMap.get(driver.assignedRouteId)}</TableCell>
                  <TableCell>
                    <Chip
                      size="small"
                      label={driver.status}
                      color={driver.status === 'on_trip' ? 'primary' : driver.status === 'idle' ? 'success' : 'default'}
                    />
                  </TableCell>
                  <TableCell>
                    <Switch
                      checked={availability[driver.id]}
                      onChange={(_, checked) => setAvailability((prev) => ({ ...prev, [driver.id]: checked }))}
                    />
                  </TableCell>
                  <TableCell>
                    <Button
                      variant="outlined"
                      size="small"
                      startIcon={<NotificationsActiveIcon />}
                      onClick={() => sendDriverReminder(driver.id)}
                    >
                      Notify parents
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>

          <Stack direction="row" spacing={1} mt={2} useFlexGap flexWrap="wrap">
            <Chip label="Trip reminders go to parent side app" color="info" />
            <Chip label="Routes linked per driver" color="success" />
            <Chip label="Availability can be toggled live" color="primary" />
          </Stack>
        </CardContent>
      </Card>
    </Box>
  );
};
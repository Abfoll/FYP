import React, { useMemo, useState, useEffect } from 'react';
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
  Typography,
  Dialog,
  DialogTitle,
  DialogContent,
  Divider,
  LinearProgress,
  Alert
} from '@mui/material';
import {
  Notifications as NotificationsIcon,
  Route as RouteIcon,
  LocationOn as LocationIcon,
  Schedule as ScheduleIcon,
  Info as InfoIcon,
  Close as CloseIcon
} from '@mui/icons-material';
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
  currentLocation?: { lat: number; lng: number };
  lastDestination?: {
    stopName: string;
    arrivedAt: string;
    studentsBoarded: number;
    studentsDropped: number;
  };
  etaMinutes?: number;
  delayMinutes?: number;
  currentStop?: number;
}

interface RealTimeData {
  [tripId: string]: {
    currentLocation?: { lat: number; lng: number };
    lastDestination?: any;
    etaMinutes?: number;
    delayMinutes?: number;
  };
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
  const [realTimeData, setRealTimeData] = useState<RealTimeData>({});
  const [selectedTripDetail, setSelectedTripDetail] = useState<DriverTrip | null>(null);
  const [detailDialogOpen, setDetailDialogOpen] = useState(false);
  const { emit, on, off } = useSocket();

  const trips = useMemo(() => {
    const source = buildTrips();
    if (driverFilter === 'all') {
      return source;
    }
    return source.filter((trip) => trip.driverId === driverFilter);
  }, [driverFilter]);

  // Merge real-time data with trip data
  const enhancedTrips = useMemo(() => {
    return trips.map(trip => ({
      ...trip,
      ...realTimeData[trip.id]
    }));
  }, [trips, realTimeData]);

  useEffect(() => {
    // Listen for real-time trip updates
    const handleTripUpdate = (data: any) => {
      setRealTimeData(prev => ({
        ...prev,
        [data.tripId]: {
          currentLocation: data.currentLocation,
          lastDestination: data.lastDestination,
          etaMinutes: data.etaMinutes,
          delayMinutes: data.delayMinutes
        }
      }));
    };

    // Listen for destination updates
    const handleDestinationUpdate = (data: any) => {
      setRealTimeData(prev => ({
        ...prev,
        [data.tripId]: {
          ...prev[data.tripId],
          lastDestination: data.destination
        }
      }));
    };

    on('trip-update', handleTripUpdate);
    on('destination-reached', handleDestinationUpdate);

    return () => {
      off('trip-update', handleTripUpdate);
      off('destination-reached', handleDestinationUpdate);
    };
  }, [on, off]);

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

  const handleViewDetails = (trip: DriverTrip) => {
    setSelectedTripDetail(trip);
    setDetailDialogOpen(true);
  };

  const formatTime = (dateString?: string) => {
    if (!dateString) return 'N/A';
    try {
      return new Date(dateString).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
    } catch {
      return 'N/A';
    }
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
          <Typography color="text.secondary">Real-time trip tracking with live location and destination data.</Typography>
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
              <Typography variant="h4" fontWeight={700}>{enhancedTrips.filter((trip) => trip.status === 'in_progress').length}</Typography>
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
          <Typography variant="h6" gutterBottom>Driver-linked trip board with real-time tracking</Typography>
          <Table>
            <TableHead>
              <TableRow sx={{ backgroundColor: '#f5f5f5' }}>
                <TableCell>Trip</TableCell>
                <TableCell>Route path</TableCell>
                <TableCell>Driver</TableCell>
                <TableCell>Bus</TableCell>
                <TableCell>Status</TableCell>
                <TableCell>ETA</TableCell>
                <TableCell>Last Destination</TableCell>
                <TableCell>Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {enhancedTrips.map((trip) => (
                <TableRow key={trip.id} sx={{ '&:hover': { backgroundColor: '#fafafa' } }}>
                  <TableCell>
                    <Typography variant="body2" fontWeight={600}>{trip.id}</Typography>
                  </TableCell>
                  <TableCell>
                    <Stack direction="row" spacing={1} alignItems="center">
                      <RouteIcon fontSize="small" sx={{ color: 'primary.main' }} />
                      <Typography variant="body2">{trip.routeName}</Typography>
                    </Stack>
                  </TableCell>
                  <TableCell>{trip.driverName}</TableCell>
                  <TableCell>{trip.bus}</TableCell>
                  <TableCell>
                    <Chip
                      size="small"
                      label={trip.status}
                      color={trip.status === 'in_progress' ? 'primary' : trip.status === 'scheduled' ? 'warning' : 'success'}
                      variant="filled"
                    />
                  </TableCell>
                  <TableCell>
                    <Stack spacing={0.5}>
                      <Typography variant="body2" fontWeight={600}>
                        {trip.etaMinutes !== undefined ? `${trip.etaMinutes} min` : trip.eta}
                      </Typography>
                      {trip.delayMinutes && trip.delayMinutes > 0 && (
                        <Chip size="small" label={`+${trip.delayMinutes} min delay`} color="error" variant="outlined" />
                      )}
                    </Stack>
                  </TableCell>
                  <TableCell>
                    {trip.lastDestination ? (
                      <Stack spacing={0.5}>
                        <Typography variant="body2" fontWeight={600} sx={{ maxWidth: 150, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {trip.lastDestination.stopName}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {formatTime(trip.lastDestination.arrivedAt)}
                        </Typography>
                      </Stack>
                    ) : (
                      <Typography variant="body2" color="text.secondary">-</Typography>
                    )}
                  </TableCell>
                  <TableCell>
                    <Stack direction="row" spacing={1}>
                      <Button
                        size="small"
                        variant="outlined"
                        startIcon={<InfoIcon />}
                        onClick={() => handleViewDetails(trip)}
                      >
                        Details
                      </Button>
                      <Button
                        size="small"
                        variant="outlined"
                        startIcon={<NotificationsIcon />}
                        onClick={() => sendTripReminder(trip)}
                      >
                        Notify
                      </Button>
                    </Stack>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>

          <Stack direction="row" spacing={1} mt={2} useFlexGap flexWrap="wrap">
            <Chip label="Real-time location tracking" color="primary" />
            <Chip label="Last destination recorded" color="success" />
            <Chip label="ETA and delay monitoring" color="info" />
          </Stack>
        </CardContent>
      </Card>

      {/* Trip Details Dialog */}
      <Dialog
        open={detailDialogOpen}
        onClose={() => setDetailDialogOpen(false)}
        maxWidth="sm"
        fullWidth
      >
        {selectedTripDetail && (
          <>
            <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Typography variant="h6">Trip Details - {selectedTripDetail.id}</Typography>
              <Button
                size="small"
                onClick={() => setDetailDialogOpen(false)}
              >
                <CloseIcon />
              </Button>
            </DialogTitle>
            <DialogContent>
              <Stack spacing={3} mt={2}>
                {/* Trip Info */}
                <Box>
                  <Typography variant="subtitle2" fontWeight={600} mb={1}>Trip Information</Typography>
                  <Stack spacing={1} sx={{ p: 1.5, backgroundColor: 'grey.50', borderRadius: 1 }}>
                    <Box display="flex" justifyContent="space-between">
                      <Typography variant="body2" color="text.secondary">Trip ID:</Typography>
                      <Typography variant="body2" fontWeight={600}>{selectedTripDetail.id}</Typography>
                    </Box>
                    <Box display="flex" justifyContent="space-between">
                      <Typography variant="body2" color="text.secondary">Driver:</Typography>
                      <Typography variant="body2" fontWeight={600}>{selectedTripDetail.driverName}</Typography>
                    </Box>
                    <Box display="flex" justifyContent="space-between">
                      <Typography variant="body2" color="text.secondary">Bus:</Typography>
                      <Typography variant="body2" fontWeight={600}>{selectedTripDetail.bus}</Typography>
                    </Box>
                    <Box display="flex" justifyContent="space-between">
                      <Typography variant="body2" color="text.secondary">Route:</Typography>
                      <Typography variant="body2" fontWeight={600}>{selectedTripDetail.routeName}</Typography>
                    </Box>
                    <Box display="flex" justifyContent="space-between">
                      <Typography variant="body2" color="text.secondary">Status:</Typography>
                      <Chip
                        size="small"
                        label={selectedTripDetail.status}
                        color={selectedTripDetail.status === 'in_progress' ? 'primary' : selectedTripDetail.status === 'scheduled' ? 'warning' : 'success'}
                      />
                    </Box>
                  </Stack>
                </Box>

                <Divider />

                {/* Current Location */}
                {selectedTripDetail.currentLocation && (
                  <Box>
                    <Typography variant="subtitle2" fontWeight={600} mb={1} display="flex" alignItems="center" gap={1}>
                      <LocationIcon fontSize="small" /> Current Location
                    </Typography>
                    <Stack spacing={1} sx={{ p: 1.5, backgroundColor: 'grey.50', borderRadius: 1 }}>
                      <Typography variant="body2">
                        <strong>Latitude:</strong> {selectedTripDetail.currentLocation.lat.toFixed(6)}
                      </Typography>
                      <Typography variant="body2">
                        <strong>Longitude:</strong> {selectedTripDetail.currentLocation.lng.toFixed(6)}
                      </Typography>
                    </Stack>
                  </Box>
                )}

                {/* Last Destination */}
                {selectedTripDetail.lastDestination && (
                  <Box>
                    <Typography variant="subtitle2" fontWeight={600} mb={1}>Last Destination</Typography>
                    <Stack spacing={1} sx={{ p: 1.5, backgroundColor: 'success.50', borderRadius: 1 }}>
                      <Typography variant="body2">
                        <strong>Stop:</strong> {selectedTripDetail.lastDestination.stopName}
                      </Typography>
                      <Typography variant="body2">
                        <strong>Arrived:</strong> {formatTime(selectedTripDetail.lastDestination.arrivedAt)}
                      </Typography>
                      {selectedTripDetail.lastDestination.studentsBoarded > 0 && (
                        <Typography variant="body2">
                          <strong>Students Boarded:</strong> {selectedTripDetail.lastDestination.studentsBoarded}
                        </Typography>
                      )}
                      {selectedTripDetail.lastDestination.studentsDropped > 0 && (
                        <Typography variant="body2">
                          <strong>Students Dropped:</strong> {selectedTripDetail.lastDestination.studentsDropped}
                        </Typography>
                      )}
                    </Stack>
                  </Box>
                )}

                {/* ETA and Delay */}
                {(selectedTripDetail.etaMinutes !== undefined || selectedTripDetail.delayMinutes !== undefined) && (
                  <Box>
                    <Typography variant="subtitle2" fontWeight={600} mb={1} display="flex" alignItems="center" gap={1}>
                      <ScheduleIcon fontSize="small" /> Schedule
                    </Typography>
                    <Stack spacing={1} sx={{ p: 1.5, backgroundColor: 'grey.50', borderRadius: 1 }}>
                      {selectedTripDetail.etaMinutes !== undefined && (
                        <Typography variant="body2">
                          <strong>ETA:</strong> {selectedTripDetail.etaMinutes} minutes
                        </Typography>
                      )}
                      {selectedTripDetail.delayMinutes && selectedTripDetail.delayMinutes > 0 && (
                        <>
                          <LinearProgress
                            variant="determinate"
                            value={Math.min(selectedTripDetail.delayMinutes * 5, 100)}
                            color="error"
                          />
                          <Typography variant="body2" color="error">
                            <strong>Delay:</strong> {selectedTripDetail.delayMinutes} minutes
                          </Typography>
                        </>
                      )}
                    </Stack>
                  </Box>
                )}

                {/* No Real-Time Data Alert */}
                {!selectedTripDetail.currentLocation && !selectedTripDetail.lastDestination && (
                  <Alert severity="info">
                    No real-time data available for this trip yet. Data will appear once the trip starts.
                  </Alert>
                )}
              </Stack>
            </DialogContent>
          </>
        )}
      </Dialog>
    </Box>
  );
};
// admin-dashboard/src/pages/Buses/index.tsx
import React, { useEffect, useState } from 'react';
import {
  Box,
  Button,
  Card,
  CardContent,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Grid,
  IconButton,
  Chip,
  MenuItem,
  FormControl,
  InputLabel,
  Select,
  Switch,
  FormControlLabel,
  Typography
} from '@mui/material';
import {
  Add as AddIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  DirectionsBus,
  LocationOn
} from '@mui/icons-material';
import { DataGrid, GridColDef } from '@mui/x-data-grid';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm, Controller } from 'react-hook-form';
import { api } from '../../services';
import { MapContainer } from '../../components/Map';
import { useSocket } from '../../hooks';
import { toast } from 'react-toastify';

interface BusFormData {
  busNumber: string;
  plateNumber: string;
  capacity: number;
  model: string;
  year: number;
  status: 'active' | 'maintenance' | 'inactive';
  features: {
    hasAC: boolean;
    hasGPS: boolean;
    hasCCTV: boolean;
    hasTemperatureSensor: boolean;
  };
}

export const Buses: React.FC = () => {
  const [openDialog, setOpenDialog] = useState(false);
  const [selectedBus, setSelectedBus] = useState<any>(null);
  const [showMap, setShowMap] = useState(false);
  const [selectedBusLocation, setSelectedBusLocation] = useState<any>(null);
  const queryClient = useQueryClient();
  const { on, off } = useSocket();

  const { control, handleSubmit, reset, formState: { errors } } = useForm<BusFormData>({
    defaultValues: {
      status: 'active',
      features: {
        hasAC: false,
        hasGPS: true,
        hasCCTV: false,
        hasTemperatureSensor: false
      }
    }
  });

  const { data: buses, isLoading } = useQuery({
    queryKey: ['buses'],
    queryFn: async () => {
      const response = await api.get('/buses');
      return response.data;
    }
  });

  useEffect(() => {
    const handleBusLocationUpdate = (data: any) => {
      const latitude = data?.lat;
      const longitude = data?.lng ?? data?.lon;

      if (typeof latitude !== 'number' || typeof longitude !== 'number') {
        return;
      }

      const isSelectedBus =
        selectedBusLocation &&
        (data?.busId === selectedBusLocation.busNumber ||
          data?.busNumber === selectedBusLocation.busNumber ||
          data?.busId === selectedBusLocation.externalBusId ||
          data?.busNumber === selectedBusLocation.externalBusId);

      if (!isSelectedBus) {
        queryClient.setQueryData(['buses'], (current: any[] | undefined) => {
          if (!current) {
            return current;
          }

          return current.map((bus) => {
            const matchesBus =
              bus?.busNumber === data?.busId ||
              bus?.busNumber === data?.busNumber ||
              bus?.externalBusId === data?.busId ||
              bus?.externalBusId === data?.busNumber;

            if (!matchesBus) {
              return bus;
            }

            return {
              ...bus,
              driverName: data?.driver || bus.driverName,
              externalBusId: data?.busId || bus.externalBusId,
              currentLocation: {
                ...(bus.currentLocation || {}),
                coordinates: [longitude, latitude],
                updatedAt: data?.timestamp || new Date().toISOString(),
                speed: data?.speed ?? bus.currentLocation?.speed,
                heading: data?.heading ?? bus.currentLocation?.heading,
                accuracy: data?.accuracy ?? bus.currentLocation?.accuracy
              }
            };
          });
        });
        return;
      }

      setSelectedBusLocation((current: any) => {
        if (!current) {
          return current;
        }

        return {
          ...current,
          driverName: data?.driver || current.driverName,
          externalBusId: data?.busId || current.externalBusId,
          currentLocation: {
            ...(current.currentLocation || {}),
            coordinates: [longitude, latitude],
            updatedAt: data?.timestamp || new Date().toISOString(),
            speed: data?.speed ?? current.currentLocation?.speed,
            heading: data?.heading ?? current.currentLocation?.heading,
            accuracy: data?.accuracy ?? current.currentLocation?.accuracy
          }
        };
      });

      queryClient.setQueryData(['buses'], (current: any[] | undefined) => {
        if (!current) {
          return current;
        }

        return current.map((bus) => {
          const matchesBus =
            bus?.busNumber === data?.busId ||
            bus?.busNumber === data?.busNumber ||
            bus?.externalBusId === data?.busId ||
            bus?.externalBusId === data?.busNumber;

          if (!matchesBus) {
            return bus;
          }

          return {
            ...bus,
            driverName: data?.driver || bus.driverName,
            externalBusId: data?.busId || bus.externalBusId,
            currentLocation: {
              ...(bus.currentLocation || {}),
              coordinates: [longitude, latitude],
              updatedAt: data?.timestamp || new Date().toISOString(),
              speed: data?.speed ?? bus.currentLocation?.speed,
              heading: data?.heading ?? bus.currentLocation?.heading,
              accuracy: data?.accuracy ?? bus.currentLocation?.accuracy
            }
          };
        });
      });
    };

    on('bus-location', handleBusLocationUpdate);

    return () => {
      off('bus-location');
    };
  }, [off, on, queryClient, selectedBusLocation]);

  const createBus = useMutation({
    mutationFn: (data: BusFormData) => api.post('/buses', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['buses'] });
      setOpenDialog(false);
      toast.success('Bus created successfully');
    }
  });

  const updateBus = useMutation({
    mutationFn: (data: BusFormData) => api.put(`/buses/${selectedBus.id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['buses'] });
      setOpenDialog(false);
      toast.success('Bus updated successfully');
    }
  });

  const deleteBus = useMutation({
    mutationFn: (id: string) => api.delete(`/buses/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['buses'] });
      toast.success('Bus deleted successfully');
    }
  });

  const handleOpenDialog = (bus?: any) => {
    if (bus) {
      setSelectedBus(bus);
      reset(bus);
    } else {
      setSelectedBus(null);
      reset({
        busNumber: '',
        plateNumber: '',
        capacity: 50,
        model: '',
        year: new Date().getFullYear(),
        status: 'active',
        features: {
          hasAC: false,
          hasGPS: true,
          hasCCTV: false,
          hasTemperatureSensor: false
        }
      });
    }
    setOpenDialog(true);
  };

  const handleViewLocation = (bus: any) => {
    setSelectedBusLocation(bus);
    setShowMap(true);
  };

  const onSubmit = (data: BusFormData) => {
    if (selectedBus) {
      updateBus.mutate(data);
    } else {
      createBus.mutate(data);
    }
  };

  const handleDelete = (id: string) => {
    if (window.confirm('Are you sure you want to delete this bus?')) {
      deleteBus.mutate(id);
    }
  };

  const columns: GridColDef[] = [
    { field: 'busNumber', headerName: 'Bus Number', width: 130 },
    { field: 'plateNumber', headerName: 'Plate Number', width: 130 },
    { field: 'capacity', headerName: 'Capacity', width: 100 },
    { field: 'model', headerName: 'Model', width: 150 },
    {
      field: 'status',
      headerName: 'Status',
      width: 120,
      renderCell: (params) => (
        <Chip
          label={params.value}
          color={
            params.value === 'active' ? 'success' :
            params.value === 'maintenance' ? 'warning' : 'error'
          }
          size="small"
        />
      )
    },
    {
      field: 'driver',
      headerName: 'Driver',
      width: 150,
      valueGetter: (_value, row: any) => row?.driverName || row?.driverId?.fullName || row?.driver || 'Not Assigned'
    },
    {
      field: 'location',
      headerName: 'Location',
      width: 120,
      renderCell: (params) => (
        <IconButton
          size="small"
          onClick={() => handleViewLocation(params.row)}
          disabled={!params.row.currentLocation}
        >
          <LocationOn />
        </IconButton>
      )
    },
    {
      field: 'actions',
      headerName: 'Actions',
      width: 120,
      renderCell: (params) => (
        <Box>
          <IconButton size="small" onClick={() => handleOpenDialog(params.row)}>
            <EditIcon />
          </IconButton>
          <IconButton size="small" onClick={() => handleDelete(params.row.id)}>
            <DeleteIcon />
          </IconButton>
        </Box>
      )
    }
  ];

  return (
    <Box>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h5">Bus Management</Typography>
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={() => handleOpenDialog()}
        >
          Add New Bus
        </Button>
      </Box>

      <Card>
        <CardContent>
          <DataGrid
            rows={buses || []}
            columns={columns}
            initialState={{
              pagination: {
                paginationModel: { page: 0, pageSize: 10 }
              }
            }}
            pageSizeOptions={[10, 25, 50]}
            loading={isLoading}
            autoHeight
            disableRowSelectionOnClick
          />
        </CardContent>
      </Card>

      {/* Bus Form Dialog */}
      <Dialog open={openDialog} onClose={() => setOpenDialog(false)} maxWidth="md" fullWidth>
        <DialogTitle>{selectedBus ? 'Edit Bus' : 'Add New Bus'}</DialogTitle>
        <form onSubmit={handleSubmit(onSubmit)}>
          <DialogContent>
            <Grid container spacing={2}>
              <Grid size={{ xs: 12, sm: 6 }}>
                <Controller
                  name="busNumber"
                  control={control}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      label="Bus Number"
                      fullWidth
                      error={!!errors.busNumber}
                      helperText={errors.busNumber?.message}
                    />
                  )}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <Controller
                  name="plateNumber"
                  control={control}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      label="Plate Number"
                      fullWidth
                      error={!!errors.plateNumber}
                      helperText={errors.plateNumber?.message}
                    />
                  )}
                />
              </Grid>
              <Grid size={{ xs: 12, md: 4 }}>
                <Controller
                  name="capacity"
                  control={control}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      type="number"
                      label="Capacity"
                      fullWidth
                      error={!!errors.capacity}
                      helperText={errors.capacity?.message}
                    />
                  )}
                />
              </Grid>
              <Grid size={{ xs: 12, md: 4 }}>
                <Controller
                  name="model"
                  control={control}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      label="Model"
                      fullWidth
                    />
                  )}
                />
              </Grid>
              <Grid size={{ xs: 12, md: 4 }}>
                <Controller
                  name="year"
                  control={control}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      type="number"
                      label="Year"
                      fullWidth
                    />
                  )}
                />
              </Grid>
              <Grid size={12}>
                <Controller
                  name="status"
                  control={control}
                  render={({ field }) => (
                    <FormControl fullWidth>
                      <InputLabel>Status</InputLabel>
                      <Select {...field} label="Status">
                        <MenuItem value="active">Active</MenuItem>
                        <MenuItem value="maintenance">Maintenance</MenuItem>
                        <MenuItem value="inactive">Inactive</MenuItem>
                      </Select>
                    </FormControl>
                  )}
                />
              </Grid>
              <Grid size={12}>
                <Typography variant="subtitle2" gutterBottom>
                  Features
                </Typography>
                <Grid container spacing={2}>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <Controller
                      name="features.hasAC"
                      control={control}
                      render={({ field }) => (
                        <FormControlLabel
                          control={
                            <Switch
                              checked={field.value}
                              onChange={(e) => field.onChange(e.target.checked)}
                            />
                          }
                          label="Air Conditioning"
                        />
                      )}
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <Controller
                      name="features.hasGPS"
                      control={control}
                      render={({ field }) => (
                        <FormControlLabel
                          control={
                            <Switch
                              checked={field.value}
                              onChange={(e) => field.onChange(e.target.checked)}
                            />
                          }
                          label="GPS Tracking"
                        />
                      )}
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <Controller
                      name="features.hasCCTV"
                      control={control}
                      render={({ field }) => (
                        <FormControlLabel
                          control={
                            <Switch
                              checked={field.value}
                              onChange={(e) => field.onChange(e.target.checked)}
                            />
                          }
                          label="CCTV"
                        />
                      )}
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <Controller
                      name="features.hasTemperatureSensor"
                      control={control}
                      render={({ field }) => (
                        <FormControlLabel
                          control={
                            <Switch
                              checked={field.value}
                              onChange={(e) => field.onChange(e.target.checked)}
                            />
                          }
                          label="Temperature Sensor"
                        />
                      )}
                    />
                  </Grid>
                </Grid>
              </Grid>
            </Grid>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setOpenDialog(false)}>Cancel</Button>
            <Button type="submit" variant="contained">
              {selectedBus ? 'Update' : 'Create'}
            </Button>
          </DialogActions>
        </form>
      </Dialog>

      {/* Location Map Dialog */}
      <Dialog open={showMap} onClose={() => setShowMap(false)} maxWidth="lg" fullWidth>
        <DialogTitle>
          Bus Location - {selectedBusLocation?.busNumber}
        </DialogTitle>
        <DialogContent>
          <Box sx={{ height: 500, width: '100%' }}>
            <MapContainer
              center={
                selectedBusLocation?.currentLocation?.coordinates
                  ? {
                      lat: selectedBusLocation.currentLocation.coordinates[1],
                      lng: selectedBusLocation.currentLocation.coordinates[0]
                    }
                  : { lat: 9.022736, lng: 38.763611 }
              }
              markers={[
                {
                  id: selectedBusLocation?.id,
                  position: selectedBusLocation?.currentLocation?.coordinates
                    ? {
                        lat: selectedBusLocation.currentLocation.coordinates[1],
                        lng: selectedBusLocation.currentLocation.coordinates[0]
                      }
                    : null,
                  title: `Bus ${selectedBusLocation?.busNumber}`,
                  icon: <DirectionsBus />
                }
              ]}
              sourceContext={{ busId: selectedBusLocation?.id, busNumber: selectedBusLocation?.busNumber }}
            />
          </Box>
        </DialogContent>
      </Dialog>
    </Box>
  );
};
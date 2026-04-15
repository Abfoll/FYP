import React, { useMemo, useState } from 'react';
import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Grid,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography
} from '@mui/material';
import { AddRoad as AddRoadIcon, Map as MapIcon, Route as RouteIcon } from '@mui/icons-material';
import { toast } from 'react-toastify';
import { managedRoutes } from '../../data/operations';

export const Routes: React.FC = () => {
  const [routes, setRoutes] = useState(managedRoutes);
  const [pathName, setPathName] = useState('');
  const [stopsInput, setStopsInput] = useState('');

  const routeStats = useMemo(() => {
    const active = routes.filter((item) => item.status === 'active').length;
    const totalStops = routes.reduce((sum, item) => sum + item.stops.length, 0);
    return {
      active,
      total: routes.length,
      totalStops,
      coverage: routes.length > 0 ? Math.round((active / routes.length) * 100) : 0
    };
  }, [routes]);

  const createPath = () => {
    const trimmed = pathName.trim();
    const stops = stopsInput
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);

    if (!trimmed || stops.length < 2) {
      toast.error('Provide a path name and at least two stops.');
      return;
    }

    const id = `RT-${String(routes.length + 1).padStart(2, '0')}`;
    setRoutes((prev) => [
      ...prev,
      {
        id,
        name: `${trimmed} Path`,
        corridor: trimmed,
        bus: `Bus ${String(prev.length + 1).padStart(2, '0')}`,
        status: 'active',
        stops
      }
    ]);

    setPathName('');
    setStopsInput('');
    toast.success(`${trimmed} path created.`);
  };

  return (
    <Box>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        alignItems={{ xs: 'flex-start', sm: 'center' }}
        justifyContent="space-between"
        spacing={2}
        mb={3}
      >
        <Box>
          <Typography variant="h4" fontWeight={700}>Routes and Paths</Typography>
          <Typography color="text.secondary">
            Manage dynamic route paths like Shiromeda, Meskel Square, 4 Killo, and Megenagna.
          </Typography>
        </Box>
      </Stack>

      <Grid container spacing={3} mb={3}>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Card>
            <CardContent>
              <Typography variant="body2" color="text.secondary">Total paths</Typography>
              <Typography variant="h4" fontWeight={700}>{routeStats.total}</Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Card>
            <CardContent>
              <Typography variant="body2" color="text.secondary">Active paths</Typography>
              <Typography variant="h4" fontWeight={700}>{routeStats.active}</Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Card>
            <CardContent>
              <Typography variant="body2" color="text.secondary">Coverage</Typography>
              <Typography variant="h4" fontWeight={700}>{routeStats.coverage}%</Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Card>
            <CardContent>
              <Typography variant="body2" color="text.secondary">Total stops</Typography>
              <Typography variant="h4" fontWeight={700}>{routeStats.totalStops}</Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      <Grid container spacing={3}>
        <Grid size={{ xs: 12, md: 8 }}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>Path table</Typography>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableCell>Path</TableCell>
                    <TableCell>Bus</TableCell>
                    <TableCell>Stops</TableCell>
                    <TableCell>Status</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {routes.map((route) => (
                    <TableRow key={route.id}>
                      <TableCell>
                        <Typography fontWeight={700}>{route.name}</Typography>
                        <Typography variant="caption" color="text.secondary">{route.id}</Typography>
                      </TableCell>
                      <TableCell>{route.bus}</TableCell>
                      <TableCell>
                        <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">
                          {route.stops.map((stop) => (
                            <Chip key={`${route.id}-${stop}`} label={stop} size="small" variant="outlined" />
                          ))}
                        </Stack>
                      </TableCell>
                      <TableCell>
                        <Chip
                          label={route.status === 'active' ? 'Active' : 'Review'}
                          color={route.status === 'active' ? 'success' : 'warning'}
                          size="small"
                        />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </Grid>

        <Grid size={{ xs: 12, md: 4 }}>
          <Card sx={{ mb: 3 }}>
            <CardContent>
              <Typography variant="h6" gutterBottom>Create new path</Typography>
              <Stack spacing={2}>
                <TextField
                  label="Path corridor"
                  placeholder="e.g. Piassa"
                  value={pathName}
                  onChange={(event) => setPathName(event.target.value)}
                />
                <TextField
                  label="Stops (comma separated)"
                  placeholder="Piassa, Arada, School Gate"
                  value={stopsInput}
                  onChange={(event) => setStopsInput(event.target.value)}
                  multiline
                  minRows={2}
                />
                <Button variant="contained" startIcon={<AddRoadIcon />} onClick={createPath}>
                  Add path
                </Button>
              </Stack>
            </CardContent>
          </Card>

          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>Coverage map note</Typography>
              <Stack spacing={1.5}>
                <Chip icon={<MapIcon />} label="Shiromeda path connected" color="info" />
                <Chip icon={<RouteIcon />} label="Meskel Square path active" color="success" />
                <Chip label="4 Killo path under review" color="warning" />
                <Chip label="Megenagna path connected" color="primary" />
              </Stack>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Box>
  );
};
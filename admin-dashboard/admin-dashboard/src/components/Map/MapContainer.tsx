import React, { useMemo, useState, useEffect } from 'react';
import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Divider,
  Grid,
  Drawer,
  List,
  ListItem,
  ListItemText,
  Paper,
  Stack,
  Tab,
  Tabs,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  IconButton,
  Typography
} from '@mui/material';
import {
  Add,
  Bookmark,
  BookmarkBorder,
  Explore,
  Layers,
  Map,
  MyLocation,
  Close,
  Send,
  SmartToy,
  Streetview,
  ThreeDRotation,
  Traffic,
  Share,
  ViewInAr
} from '@mui/icons-material';
import { GoogleMap, LoadScript, MarkerF, InfoWindowF, StreetViewPanorama, TrafficLayerF } from '@react-google-maps/api';
import { api } from '../../services';
import { useSocket } from '../../hooks';

interface Marker {
  id?: string;
  position: { lat: number; lng: number } | null;
  title?: string;
  icon?: React.ReactNode;
}
interface MapContainerProps {
  center: { lat: number; lng: number };
  markers?: Marker[];
  sourceContext?: { tripId?: string; busId?: string; busNumber?: string };
  parentLocation?: { lat: number; lng: number } | null; // optional parent coordinates to help server compute routes
}

type MapStyleKey = 'roadmap' | 'satellite' | 'terrain' | 'night';

type AssistantMessage = {
  role: 'assistant' | 'user';
  content: string;
};

const mapStyleOptions: Array<{ value: MapStyleKey; label: string }> = [
  { value: 'roadmap', label: 'Default' },
  { value: 'satellite', label: 'Satellite' },
  { value: 'terrain', label: 'Terrain' },
  { value: 'night', label: 'Night Mode' }
];

const layerOptions = [
  { value: 'traffic', label: 'Traffic', icon: <Traffic fontSize="small" /> },
  { value: 'transit', label: 'Public transit', icon: <Map fontSize="small" /> },
  { value: 'bicycling', label: 'Bicycling', icon: <Layers fontSize="small" /> },
  { value: 'terrain', label: 'Terrain', icon: <Layers fontSize="small" /> },
  { value: '3d', label: '3D', icon: <ThreeDRotation fontSize="small" /> },
  { value: 'streetview', label: 'Street View', icon: <Streetview fontSize="small" /> },
  { value: 'wildfires', label: 'Wildfires', icon: <Traffic fontSize="small" /> },
  { value: 'airQuality', label: 'Air Quality', icon: <Traffic fontSize="small" /> }
];

const savedLists = [
  'Morning school routes',
  'High-traffic corridors',
  'Emergency reroutes',
  'Parent drop-off zones'
];

const exploreCards = [
  {
    title: 'Nearby places',
    description: 'Locate schools, fuel stations, hospitals, and safe pickup points.'
  },
  {
    title: 'Route preview',
    description: 'Scan bus stops, landmarks, and intersections before dispatch.'
  },
  {
    title: 'Weather aware',
    description: 'See if rain, wind, or visibility can affect the next trip.'
  }
];

const aiSuggestions = [
  'Find the safest route with the least traffic and school-zone crossings.',
  'Compare a route with fewer turns and better weather conditions.',
  'Show an alternate route if this road closes during pickup time.'
];

const mapStyles = {
  night: [
    {
      elementType: 'geometry',
      stylers: [{ color: '#1d2c4d' }]
    },
    {
      elementType: 'labels.text.fill',
      stylers: [{ color: '#8ec3b9' }]
    },
    {
      elementType: 'labels.text.stroke',
      stylers: [{ color: '#1a3646' }]
    },
    {
      featureType: 'road',
      elementType: 'geometry',
      stylers: [{ color: '#304a7d' }]
    },
    {
      featureType: 'water',
      elementType: 'geometry',
      stylers: [{ color: '#0e1626' }]
    }
  ]
};

const routePreview = [
  { label: 'Traffic', value: 'Light' },
  { label: 'Weather', value: 'Clear' },
  { label: 'Landmarks', value: '5 stops' }
];

const DEFAULT_API_KEY = process.env.REACT_APP_GOOGLE_MAPS_API_KEY || '';

export const MapContainer: React.FC<MapContainerProps> = ({ center, markers = [], sourceContext, parentLocation }) => {
  const [mapStyle, setMapStyle] = useState<MapStyleKey>('roadmap');
  const [activeLayers, setActiveLayers] = useState<string[]>(['traffic', 'terrain']);
  const [tabValue, setTabValue] = useState(0);
  const [showStreetView, setShowStreetView] = useState(false);
  const [showMapControls, setShowMapControls] = useState(false);
  const [assistantPrompt, setAssistantPrompt] = useState(aiSuggestions[0]);
  const [assistantInput, setAssistantInput] = useState(aiSuggestions[0]);
  const [assistantLoading, setAssistantLoading] = useState(false);
  const [isAddingStops, setIsAddingStops] = useState(false);
  const [savedRouteLabels, setSavedRouteLabels] = useState(savedLists);
  const [messages, setMessages] = useState<AssistantMessage[]>([
    {
      role: 'assistant',
      content:
        'Ask me to compare bus routes, check live traffic, or summarize the safest way to reach the next pickup point.'
    }
  ]);

  // Map refs and additional interactive state
  const [mapRef, setMapRef] = useState<google.maps.Map | null>(null);
  const [mapsApi, setMapsApi] = useState<any>(null);
  const [currentLocation, setCurrentLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [droppedMarkers, setDroppedMarkers] = useState<Array<any>>([]);
  const [openInfoId, setOpenInfoId] = useState<string | null>(null);
  const [estimates, setEstimates] = useState<Record<string, { distance?: string; duration?: string }>>({});
  const { emit } = useSocket();
  // optional `parentLocation` prop (parent coordinates) is available from destructured props

  const activeMarkerCount = markers.filter((marker) => marker.position !== null).length;
  const visibleMarkers = markers.filter((marker) => marker.position !== null).slice(0, 3);
  const activeDetailLabels = [
    ...activeLayers,
    showStreetView ? 'streetview' : null,
    mapStyle === 'terrain' ? 'terrain' : null
  ].filter(Boolean) as string[];

  const mapTypeId = mapStyle === 'satellite' ? 'satellite' : mapStyle === 'terrain' ? 'terrain' : 'roadmap';
  const mapOptions = useMemo(
    () => ({
      disableDefaultUI: true,
      zoomControl: true,
      clickableIcons: true,
      gestureHandling: 'greedy',
      streetViewControl: false,
      mapTypeControl: false,
      fullscreenControl: false,
      tilt: mapStyle === 'satellite' || activeLayers.includes('3d') ? 45 : 0,
      styles: mapStyle === 'night' ? (mapStyles.night as any) : undefined
    }),
    [activeLayers, mapStyle]
  );

  const submitAssistantPrompt = async (prompt: string) => {
    const trimmedPrompt = prompt.trim();

    if (!trimmedPrompt || assistantLoading) {
      return;
    }

    setMessages((current) => [...current, { role: 'user', content: trimmedPrompt }]);
    setAssistantLoading(true);

    try {
      const response = await api.post('/admin/navigation-assistant', {
        prompt: trimmedPrompt,
        center,
        markers: visibleMarkers.map((marker) => ({
          id: marker.id,
          title: marker.title,
          position: marker.position
        }))
      });

      const reply = response.data?.reply || 'I could not generate a route summary right now.';
      setMessages((current) => [...current, { role: 'assistant', content: reply }]);
    } catch (error: any) {
      const fallbackReply =
        error?.response?.data?.message ||
        'Gemini assistant is unavailable at the moment. Check the backend key or try again later.';
      setMessages((current) => [...current, { role: 'assistant', content: fallbackReply }]);
    } finally {
      setAssistantLoading(false);
    }
  };

  const toggleLayer = (layer: string) => {
    if (layer === 'streetview') {
      setShowStreetView((current) => !current);
      return;
    }

    setActiveLayers((current) =>
      current.includes(layer) ? current.filter((value) => value !== layer) : [...current, layer]
    );

    if (layer === 'terrain') {
      setMapStyle((current) => (current === 'terrain' ? 'roadmap' : 'terrain'));
    }
  };

  const handleStartRoute = () => {
    centerOnCurrentLocation();
    setTabValue(0);
    setShowMapControls(false);
  };

  const handleAddStops = () => {
    setIsAddingStops((current) => !current);
    setShowMapControls(false);
  };

  const handleSaveRoute = async () => {
    const savedLabel = `Saved route ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
    setSavedRouteLabels((current) => [savedLabel, ...current]);
    setTabValue(1);
    setShowMapControls(false);

    try {
      await navigator.clipboard.writeText(`Map view: ${center.lat.toFixed(5)}, ${center.lng.toFixed(5)}`);
    } catch {
      // clipboard is best-effort
    }
  };

  const handleShareRoute = async () => {
    const text = `School bus map: ${center.lat.toFixed(5)}, ${center.lng.toFixed(5)}`;

    try {
      if (navigator.share) {
        await navigator.share({ title: 'School Bus Map', text });
      } else {
        await navigator.clipboard.writeText(text);
      }
    } catch {
      // share/copy is best-effort
    }
    setShowMapControls(false);
  };

    // Get current location on mount
    useEffect(() => {
      if (!('geolocation' in navigator)) return;
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setCurrentLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        },
        () => {
          // ignore
        },
        { enableHighAccuracy: true }
      );
    }, []);

    const handleDropMarker = async (position: { lat: number; lng: number }) => {
      const id = `drop-${Date.now()}`;
      const marker = { id, position, address: 'Resolving...' };
      setDroppedMarkers((prev) => [marker, ...prev]);
      setOpenInfoId(id);
      let resolvedAddress = 'Address unavailable';

      // reverse geocode with client-side Geocoder
      try {
        // @ts-ignore
        const Geocoder = (window as any).google?.maps?.Geocoder;
        if (Geocoder) {
          const geocoder = new Geocoder();
          const addr = await new Promise<string>((resolve, reject) => {
            geocoder.geocode({ location: position }, (results: any, status: string) => {
              if (status === 'OK' && results && results[0]) resolve(results[0].formatted_address);
              else reject(status);
            });
          });
          resolvedAddress = addr;
          setDroppedMarkers((prev) => prev.map((m) => (m.id === id ? { ...m, address: addr } : m)));
        } else {
          resolvedAddress = 'Address unavailable';
          setDroppedMarkers((prev) => prev.map((m) => (m.id === id ? { ...m, address: 'Address unavailable' } : m)));
        }
      } catch (err) {
        resolvedAddress = 'Address unavailable';
        setDroppedMarkers((prev) => prev.map((m) => (m.id === id ? { ...m, address: 'Address unavailable' } : m)));
      }

      // if we have current location, fetch a default driving estimate
      if (currentLocation) {
        fetchEstimates(position, 'DRIVING', id);
      }
      // emit socket event so Trips and parent apps update immediately
    try {
      const payload = {
        tripId: sourceContext?.tripId,
        busId: sourceContext?.busId,
        busNumber: sourceContext?.busNumber,
        parentCoordinates: parentLocation || null,
        destination: {
          stopId: id,
          stopName: resolvedAddress || 'Dropped marker',
          coordinates: position,
          arrivedAt: new Date().toISOString()
        }
      };
      emit('destination-reached', payload);
      // also persist to backend when we have a tripId
      if (sourceContext?.tripId) {
        try {
          await api.post(`/trips/${sourceContext.tripId}/record-destination`, {
            stopId: id,
            stopName: resolvedAddress || 'Dropped marker',
            coordinates: position,
            arrivedAt: new Date().toISOString(),
            parentCoordinates: parentLocation || null
          });
        } catch (err) {
          // swallow persistence errors but keep socket emission
          // optionally log to console for debugging
          // console.error('Failed to persist destination', err);
        }
      }
    } catch (e) {
      // ignore socket failures
    }
    };

    const fetchEstimates = (destination: { lat: number; lng: number }, mode: keyof typeof google.maps.TravelMode, id: string) => {
      try {
        // @ts-ignore
        const g = (window as any).google?.maps;
        if (!g || !g.DistanceMatrixService || !currentLocation) return;
        const service = new g.DistanceMatrixService();
        service.getDistanceMatrix(
          {
            origins: [new g.LatLng(currentLocation.lat, currentLocation.lng)],
            destinations: [new g.LatLng(destination.lat, destination.lng)],
            travelMode: g.TravelMode[mode],
            unitSystem: g.UnitSystem.METRIC,
            avoidTolls: false
          },
          (response: any, status: string) => {
            if (status === 'OK' && response.rows && response.rows[0] && response.rows[0].elements[0]) {
              const el = response.rows[0].elements[0];
              setEstimates((prev) => ({ ...prev, [id]: { distance: el.distance?.text, duration: el.duration?.text } }));
            }
          }
        );
      } catch (e) {
        // ignore
      }
    };

    const centerOnCurrentLocation = () => {
      if (!mapRef) return;
      if (currentLocation) {
        mapRef.panTo(currentLocation as any);
        mapRef.setZoom(15);
      } else if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition((pos) => {
          const p = { lat: pos.coords.latitude, lng: pos.coords.longitude };
          setCurrentLocation(p);
          mapRef.panTo(p as any);
          mapRef.setZoom(15);
        });
      }
    };

  const renderMap = () => {
    if (!DEFAULT_API_KEY) {
      return (
        <Paper
          elevation={0}
          sx={{
            height: '100%',
            minHeight: 420,
            borderRadius: 3,
            border: '1px dashed',
            borderColor: 'divider',
            display: 'grid',
            placeItems: 'center',
            p: 3,
            textAlign: 'center',
            bgcolor: 'background.default'
          }}
        >
          <Box>
            <Typography variant="h6" gutterBottom>
              Google Maps API key required
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Set `REACT_APP_GOOGLE_MAPS_API_KEY` to enable the live map, Street View, and 3D layers.
            </Typography>
          </Box>
        </Paper>
      );
    }

    return (
      <LoadScript googleMapsApiKey={DEFAULT_API_KEY}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, height: '100%' }}>
          <Paper
            elevation={0}
            sx={{
              borderRadius: 3,
              overflow: 'hidden',
              border: '1px solid',
              borderColor: 'divider',
              minHeight: 420,
              position: 'relative'
            }}
          >
            <GoogleMap
              mapContainerStyle={{ width: '100%', height: '100%', minHeight: 420 }}
              center={center}
              zoom={14}
              onLoad={(map) => {
                map.setCenter(center);
                setMapRef(map as google.maps.Map);
                // @ts-ignore
                setMapsApi((window as any).google?.maps || null);
              }}
              onUnmount={() => {
                setMapRef(null);
                setMapsApi(null);
              }}
              onRightClick={(e) => {
                const latLng = (e as google.maps.MapMouseEvent).latLng;
                if (!latLng) return;
                const pos = { lat: latLng.lat(), lng: latLng.lng() };
                handleDropMarker(pos);
              }}
              onClick={(e) => {
                const domEvent = (e as any).domEvent;
                const latLng = (e as any).latLng;
                if ((domEvent?.shiftKey || isAddingStops) && latLng) {
                  const pos = { lat: latLng.lat(), lng: latLng.lng() };
                  handleDropMarker(pos);
                }
              }}
              options={{
                ...mapOptions,
                mapTypeId
              }}
            >
              {/* blue dot: current location */}
              {currentLocation && (
                <MarkerF
                  position={currentLocation}
                  title="Current location"
                  icon={{
                    path: google.maps.SymbolPath.CIRCLE,
                    scale: 8,
                    fillColor: '#2e86ff',
                    fillOpacity: 0.95,
                    strokeWeight: 2,
                    strokeColor: '#ffffff'
                  }}
                />
              )}
              {activeLayers.includes('traffic') && <TrafficLayerF />}
              {markers
                .filter((marker) => marker.position !== null)
                .map((marker) => (
                  <MarkerF
                    key={marker.id || marker.title || `${marker.position?.lat}-${marker.position?.lng}`}
                    position={marker.position as { lat: number; lng: number }}
                    title={marker.title}
                  />
                ))}

              {droppedMarkers.map((m) => (
                <React.Fragment key={m.id}>
                  <MarkerF position={m.position} onClick={() => setOpenInfoId(m.id)} />
                  {openInfoId === m.id && (
                    <InfoWindowF position={m.position} onCloseClick={() => setOpenInfoId(null)}>
                      <Box sx={{ maxWidth: 260 }}>
                        <Typography variant="subtitle2" fontWeight={700}>{m.address || 'Dropped marker'}</Typography>
                        {m.address && <Typography variant="caption" color="text.secondary">{m.address}</Typography>}
                        <Divider sx={{ my: 1 }} />
                        <Stack direction="row" spacing={1}>
                          {['WALKING', 'BICYCLING', 'TRANSIT', 'DRIVING'].map((mode) => (
                            <Button key={mode} size="small" variant="outlined" onClick={() => fetchEstimates(m.position, mode as any, m.id)}>
                              {mode.toLowerCase()}
                            </Button>
                          ))}
                        </Stack>
                        <Box sx={{ mt: 1 }}>
                          {estimates[m.id] ? (
                            <>
                              <Typography variant="body2"><strong>Distance:</strong> {estimates[m.id].distance}</Typography>
                              <Typography variant="body2"><strong>ETA:</strong> {estimates[m.id].duration}</Typography>
                            </>
                          ) : (
                            <Typography variant="caption" color="text.secondary">Select a mode to estimate</Typography>
                          )}
                        </Box>
                      </Box>
                    </InfoWindowF>
                  )}
                </React.Fragment>
              ))}
            </GoogleMap>

            <Box
              sx={{
                position: 'absolute',
                top: 16,
                left: 16,
                display: 'flex',
                flexWrap: 'wrap',
                gap: 1,
                zIndex: 2
              }}
            >
              {mapStyleOptions.map((option) => (
                <Chip
                  key={option.value}
                  icon={<Map fontSize="small" />}
                  label={option.label}
                  onClick={() => setMapStyle(option.value)}
                  color={mapStyle === option.value ? 'primary' : 'default'}
                  variant={mapStyle === option.value ? 'filled' : 'outlined'}
                  sx={{ bgcolor: mapStyle === option.value ? 'rgba(25,118,210,0.95)' : 'rgba(255,255,255,0.92)' }}
                />
              ))}
            </Box>

            <Stack
              direction="row"
              spacing={1}
              sx={{
                position: 'absolute',
                top: 16,
                right: 72,
                zIndex: 2,
                display: { xs: 'none', sm: 'flex' }
              }}
            >
              <Button
                variant="contained"
                color="primary"
                size="small"
                startIcon={<Layers />}
                onClick={() => setShowMapControls(true)}
              >
                Map type
              </Button>
              <Button
                variant="outlined"
                size="small"
                startIcon={<MyLocation />}
                onClick={centerOnCurrentLocation}
              >
                My location
              </Button>
            </Stack>

            <Box
              sx={{
                position: 'absolute',
                top: 16,
                right: 16,
                display: 'flex',
                flexDirection: 'column',
                gap: 1,
                zIndex: 2,
                alignItems: 'flex-end'
              }}
            >
              <Chip icon={<MyLocation fontSize="small" />} label={`${activeMarkerCount} live markers`} />
              <Chip label={`${center.lat.toFixed(4)}, ${center.lng.toFixed(4)}`} sx={{ bgcolor: 'rgba(255,255,255,0.92)' }} />
              <IconButton
                size="small"
                onClick={() => setShowMapControls(true)}
                sx={{
                  bgcolor: 'rgba(255,255,255,0.95)',
                  boxShadow: 1,
                  '&:hover': { bgcolor: 'rgba(255,255,255,1)' }
                }}
              >
                <Layers fontSize="small" />
              </IconButton>
            </Box>

            <Paper
              elevation={2}
              sx={{
                position: 'absolute',
                left: 16,
                right: 16,
                bottom: 16,
                zIndex: 2,
                borderRadius: 999,
                px: 1,
                py: 1,
                display: 'flex',
                gap: 1,
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap'
              }}
            >
              <Button variant="contained" size="small" startIcon={<Send />} onClick={handleStartRoute}>
                Start
              </Button>
              <Button
                variant={isAddingStops ? 'contained' : 'outlined'}
                size="small"
                startIcon={<Add />}
                onClick={handleAddStops}
              >
                Add stops
              </Button>
              <Button variant="outlined" size="small" startIcon={<Share />} onClick={handleShareRoute}>
                Share
              </Button>
              <Button variant="outlined" size="small" startIcon={<BookmarkBorder />} onClick={handleSaveRoute}>
                Save
              </Button>
            </Paper>
          </Paper>

          {showStreetView && (
            <Paper
              elevation={0}
              sx={{
                borderRadius: 3,
                overflow: 'hidden',
                border: '1px solid',
                borderColor: 'divider',
                minHeight: 220
              }}
            >
              {/* Spread props as any to avoid incompatible StreetViewPanorama prop typings */}
              <StreetViewPanorama {...({ position: center, visible: true, options: {
                addressControl: false,
                fullscreenControl: false,
                motionTracking: false,
                motionTrackingControl: false,
                showRoadLabels: true,
                pov: { heading: 0, pitch: 0 },
                zoom: 1
              }} as any)} />
            </Paper>
          )}

          <Drawer
            anchor="bottom"
            open={showMapControls}
            onClose={() => setShowMapControls(false)}
            PaperProps={{
              sx: {
                borderTopLeftRadius: 24,
                borderTopRightRadius: 24,
                px: 2,
                pt: 1.5,
                pb: 3,
                maxHeight: '78vh'
              }
            }}
          >
            <Box sx={{ width: '100%', maxWidth: 760, mx: 'auto' }}>
              <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 1.5 }}>
                <Typography variant="h6" fontWeight={700}>
                  Map type
                </Typography>
                <IconButton onClick={() => setShowMapControls(false)}>
                  <Close />
                </IconButton>
              </Stack>

              <Typography variant="body2" color="text.secondary" gutterBottom>
                Choose the base map and layers. The screen follows the live bus, but you can still inspect routes, transit, and detail overlays.
              </Typography>

              <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap" sx={{ my: 1.5 }}>
                {mapStyleOptions.map((option) => (
                  <Chip
                    key={option.value}
                    label={option.label}
                    onClick={() => setMapStyle(option.value)}
                    color={mapStyle === option.value ? 'primary' : 'default'}
                    variant={mapStyle === option.value ? 'filled' : 'outlined'}
                  />
                ))}
              </Stack>

              <Divider sx={{ my: 1.5 }} />

              <Typography variant="subtitle2" fontWeight={700} gutterBottom>
                Map details
              </Typography>

              <Grid container spacing={1}>
                {layerOptions.map((layer) => {
                  const selected = layer.value === 'streetview' ? showStreetView : activeLayers.includes(layer.value);

                  return (
                    <Grid key={layer.value} size={{ xs: 6, sm: 3 }}>
                      <Paper
                        variant="outlined"
                        onClick={() => toggleLayer(layer.value)}
                        sx={{
                          p: 1.25,
                          borderRadius: 2,
                          cursor: 'pointer',
                          borderColor: selected ? 'primary.main' : 'divider',
                          bgcolor: selected ? 'rgba(25,118,210,0.08)' : 'background.paper',
                          minHeight: 92,
                          display: 'flex',
                          flexDirection: 'column',
                          justifyContent: 'space-between'
                        }}
                      >
                        <Stack direction="row" spacing={1} alignItems="center">
                          {layer.icon}
                          <Typography variant="body2" fontWeight={600}>
                            {layer.label}
                          </Typography>
                        </Stack>
                        <Typography variant="caption" color="text.secondary">
                          {selected ? 'Enabled' : 'Tap to enable'}
                        </Typography>
                      </Paper>
                    </Grid>
                  );
                })}
              </Grid>

              <Divider sx={{ my: 1.5 }} />

              <Typography variant="subtitle2" fontWeight={700} gutterBottom>
                Active overlays
              </Typography>
              <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">
                {activeDetailLabels.length > 0 ? (
                  activeDetailLabels.map((label) => (
                    <Chip key={label} label={label} size="small" variant="outlined" />
                  ))
                ) : (
                  <Chip label="No overlays enabled" size="small" />
                )}
              </Stack>
            </Box>
          </Drawer>
        </Box>
      </LoadScript>
    );
  };

  return (
    <Box
      sx={{
        width: '100%',
        height: '100%',
        borderRadius: 3,
        border: '1px solid',
        borderColor: 'divider',
        p: { xs: 1.5, md: 2 },
        bgcolor: 'background.paper',
        background: 'linear-gradient(180deg, rgba(11,18,32,0.02) 0%, rgba(11,18,32,0.05) 100%)'
      }}
    >
      <Stack spacing={1.5} sx={{ height: '100%' }}>
        <Box
          sx={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 2,
            flexWrap: 'wrap'
          }}
        >
          <Box>
            <Typography variant="subtitle1" fontWeight={700}>
              Live Detector
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Google Maps-style controls for tracking, discovery, and trip planning.
            </Typography>
          </Box>
          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
            <Chip icon={<MyLocation />} label="Live tracking" color="success" size="small" />
            <Chip icon={<ViewInAr />} label="Immersive View" variant="outlined" size="small" />
            <Chip icon={<SmartToy />} label="Gemini AI" variant="outlined" size="small" />
          </Stack>
        </Box>

        <Grid container spacing={1.5} sx={{ flex: 1, minHeight: 0 }}>
          <Grid size={{ xs: 12, lg: 7 }}>
            {renderMap()}
          </Grid>

          <Grid size={{ xs: 12, lg: 5 }}>
            <Stack spacing={1.5} sx={{ height: '100%', minHeight: 0, overflow: 'auto' }}>
              <Card variant="outlined" sx={{ borderRadius: 3 }}>
                <CardContent>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
                    <Layers fontSize="small" color="primary" />
                    <Typography variant="subtitle2" fontWeight={700}>
                      Map Styles & Layers
                    </Typography>
                  </Box>
                  <Typography variant="body2" color="text.secondary" gutterBottom>
                    Toggle the look and overlays that matter most for dispatch, monitoring, and route review.
                  </Typography>
                  <ToggleButtonGroup
                    value={mapStyle}
                    exclusive
                    onChange={(_event, nextValue) => {
                      if (nextValue) {
                        setMapStyle(nextValue);
                      }
                    }}
                    fullWidth
                    size="small"
                    sx={{ flexWrap: 'wrap', gap: 1, mb: 2 }}
                  >
                    {mapStyleOptions.map((option) => (
                      <ToggleButton key={option.value} value={option.value} sx={{ flex: '1 1 42%' }}>
                        {option.label}
                      </ToggleButton>
                    ))}
                  </ToggleButtonGroup>
                  <ToggleButtonGroup
                    value={activeLayers}
                    onChange={(_event, nextValue) => setActiveLayers(nextValue)}
                    size="small"
                    sx={{ flexWrap: 'wrap', gap: 1 }}
                  >
                    {layerOptions.map((layer) => (
                      <ToggleButton key={layer.value} value={layer.value} sx={{ flex: '1 1 42%' }}>
                        <Stack direction="row" spacing={0.75} alignItems="center">
                          {layer.icon}
                          <span>{layer.label}</span>
                        </Stack>
                      </ToggleButton>
                    ))}
                  </ToggleButtonGroup>
                </CardContent>
              </Card>

              <Card variant="outlined" sx={{ borderRadius: 3 }}>
                <CardContent>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
                    <Streetview fontSize="small" color="primary" />
                    <Typography variant="subtitle2" fontWeight={700}>
                      Street View & 3D
                    </Typography>
                  </Box>
                  <Typography variant="body2" color="text.secondary">
                    Preview intersections, landmarks, and road geometry before dispatching a trip.
                  </Typography>
                  <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ mt: 1.5 }}>
                    <Chip icon={<Streetview fontSize="small" />} label="Street View" onClick={() => setShowStreetView((current) => !current)} />
                    <Chip icon={<ThreeDRotation fontSize="small" />} label="3D buildings" onClick={() => setMapStyle('satellite')} />
                    <Chip icon={<ViewInAr fontSize="small" />} label="Live View AR" onClick={() => setTabValue(2)} />
                  </Stack>
                </CardContent>
              </Card>

              <Card variant="outlined" sx={{ borderRadius: 3 }}>
                <CardContent>
                  <Tabs value={tabValue} onChange={(_event, value) => setTabValue(value)} sx={{ minHeight: 32 }}>
                    <Tab label="Explore" />
                    <Tab label="Saved Lists" />
                    <Tab label="Gemini AI" />
                  </Tabs>

                  {tabValue === 0 && (
                    <Box sx={{ pt: 1.5 }}>
                      <Typography variant="body2" color="text.secondary" gutterBottom>
                        Explore nearby places, landmarks, and route context around this live bus position.
                      </Typography>
                      <Stack spacing={1} sx={{ mt: 1.5 }}>
                        {exploreCards.map((item) => (
                          <Paper key={item.title} variant="outlined" sx={{ p: 1.25, borderRadius: 2 }}>
                            <Typography variant="subtitle2" fontWeight={700}>
                              {item.title}
                            </Typography>
                            <Typography variant="body2" color="text.secondary">
                              {item.description}
                            </Typography>
                          </Paper>
                        ))}
                      </Stack>
                    </Box>
                  )}

                  {tabValue === 1 && (
                    <Box sx={{ pt: 1.5 }}>
                      <Typography variant="body2" color="text.secondary" gutterBottom>
                        Saved lists help your team keep recurring routes and critical points in one place.
                      </Typography>
                      <List dense disablePadding>
                        {savedRouteLabels.map((item) => (
                          <ListItem key={item} disableGutters sx={{ py: 0.5 }}>
                            <Bookmark fontSize="small" sx={{ mr: 1, color: 'text.secondary' }} />
                            <ListItemText primary={item} primaryTypographyProps={{ variant: 'body2' }} />
                          </ListItem>
                        ))}
                      </List>
                    </Box>
                  )}

                  {tabValue === 2 && (
                    <Box sx={{ pt: 1.5 }}>
                      <Typography variant="body2" color="text.secondary" gutterBottom>
                        Ask complex, multi-part navigation questions directly with Gemini AI.
                      </Typography>

                      <Stack spacing={1.25} sx={{ mb: 1.5, maxHeight: 160, overflow: 'auto' }}>
                        {messages.map((message, index) => (
                          <Paper
                            key={`${message.role}-${index}`}
                            variant="outlined"
                            sx={{
                              p: 1.25,
                              borderRadius: 2,
                              bgcolor: message.role === 'assistant' ? 'background.default' : 'action.hover',
                              ml: message.role === 'assistant' ? 0 : 2
                            }}
                          >
                            <Typography variant="caption" color="text.secondary" sx={{ textTransform: 'uppercase' }}>
                              {message.role}
                            </Typography>
                            <Typography variant="body2">{message.content}</Typography>
                          </Paper>
                        ))}
                      </Stack>

                      <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 2, bgcolor: 'background.default' }}>
                        <Stack direction="row" spacing={1} alignItems="flex-start">
                          <SmartToy color="primary" />
                          <Box>
                            <Typography variant="body2" fontWeight={700}>
                              Suggested question
                            </Typography>
                            <Typography variant="body2" color="text.secondary">
                              {assistantPrompt}
                            </Typography>
                          </Box>
                        </Stack>
                        <Divider sx={{ my: 1.5 }} />
                        <TextField
                          value={assistantInput}
                          onChange={(event) => setAssistantInput(event.target.value)}
                          label="Ask Gemini about this route"
                          multiline
                          minRows={3}
                          fullWidth
                        />
                        <Stack direction="row" spacing={1} sx={{ mt: 1.5 }} justifyContent="space-between" flexWrap="wrap">
                          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                            {aiSuggestions.map((prompt) => (
                              <Chip
                                key={prompt}
                                label={prompt}
                                onClick={() => {
                                  setAssistantPrompt(prompt);
                                  setAssistantInput(prompt);
                                }}
                                variant={assistantPrompt === prompt ? 'filled' : 'outlined'}
                              />
                            ))}
                          </Stack>
                          <Button
                            variant="contained"
                            startIcon={<Send />}
                            onClick={() => submitAssistantPrompt(assistantInput)}
                            disabled={assistantLoading}
                          >
                            {assistantLoading ? 'Asking...' : 'Send'}
                          </Button>
                        </Stack>
                      </Paper>
                    </Box>
                  )}
                </CardContent>
              </Card>

              <Card variant="outlined" sx={{ borderRadius: 3 }}>
                <CardContent>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
                    <ViewInAr fontSize="small" color="primary" />
                    <Typography variant="subtitle2" fontWeight={700}>
                      Immersive View
                    </Typography>
                  </Box>
                  <Typography variant="body2" color="text.secondary" gutterBottom>
                    An AI-powered 3D flyover that visualizes landmarks, traffic, and weather before the trip starts.
                  </Typography>
                  <Grid container spacing={1} sx={{ mt: 0.5 }}>
                    {routePreview.map((item) => (
                      <Grid key={item.label} size={4}>
                        <Paper variant="outlined" sx={{ p: 1, borderRadius: 2, textAlign: 'center' }}>
                          <Typography variant="caption" color="text.secondary">
                            {item.label}
                          </Typography>
                          <Typography variant="subtitle2" fontWeight={700}>
                            {item.value}
                          </Typography>
                        </Paper>
                      </Grid>
                    ))}
                  </Grid>
                </CardContent>
              </Card>
            </Stack>
          </Grid>
        </Grid>
      </Stack>
    </Box>
  );
};
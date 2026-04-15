import React from 'react';
import { Box, Typography } from '@mui/material';

interface Marker {
  id?: string;
  position: { lat: number; lng: number } | null;
  title?: string;
  icon?: React.ReactNode;
}

interface MapContainerProps {
  center: { lat: number; lng: number };
  markers?: Marker[];
}

export const MapContainer: React.FC<MapContainerProps> = ({ center, markers = [] }) => {
  return (
    <Box
      sx={{
        width: '100%',
        height: '100%',
        borderRadius: 2,
        border: '1px solid',
        borderColor: 'divider',
        p: 2,
        bgcolor: 'background.default'
      }}
    >
      <Typography variant="subtitle2" gutterBottom>
        Live Map Preview
      </Typography>
      <Typography variant="body2" color="text.secondary" gutterBottom>
        Center: {center.lat.toFixed(6)}, {center.lng.toFixed(6)}
      </Typography>
      <Typography variant="body2" color="text.secondary">
        Active markers: {markers.filter((marker) => marker.position !== null).length}
      </Typography>
    </Box>
  );
};

import React, { useState } from 'react';
import {
  Box,
  Card,
  CardContent,
  Grid,
  Stack,
  Switch,
  TextField,
  Typography,
  FormControlLabel,
  Chip
} from '@mui/material';

export const Settings: React.FC = () => {
  const [autoReminders, setAutoReminders] = useState(true);
  const [telebirrEnabled, setTelebirrEnabled] = useState(true);
  const [bankEnabled, setBankEnabled] = useState(true);
  const [apolloEnabled, setApolloEnabled] = useState(true);

  return (
    <Box>
      <Typography variant="h4" fontWeight={700} mb={1}>Settings</Typography>
      <Typography color="text.secondary" mb={3}>Configure notifications, payment channels, and operational defaults.</Typography>

      <Grid container spacing={3}>
        <Grid size={{ xs: 12, md: 6 }}>
          <Card sx={{ mb: 3 }}>
            <CardContent>
              <Typography variant="h6" gutterBottom>School profile</Typography>
              <Stack spacing={2}>
                <TextField label="School name" defaultValue="School Bus Tracker Academy" fullWidth />
                <TextField label="Default fee cycle" defaultValue="Monthly" fullWidth />
                <TextField label="Billing timezone" defaultValue="Africa/Addis_Ababa" fullWidth />
              </Stack>
            </CardContent>
          </Card>
        </Grid>

        <Grid size={{ xs: 12, md: 6 }}>
          <Card sx={{ mb: 3 }}>
            <CardContent>
              <Typography variant="h6" gutterBottom>Payment controls</Typography>
              <Stack spacing={1.5}>
                <FormControlLabel control={<Switch checked={telebirrEnabled} onChange={(_, checked) => setTelebirrEnabled(checked)} />} label="Enable Telebirr payments" />
                <FormControlLabel control={<Switch checked={bankEnabled} onChange={(_, checked) => setBankEnabled(checked)} />} label="Enable bank transfers" />
                <FormControlLabel control={<Switch checked={apolloEnabled} onChange={(_, checked) => setApolloEnabled(checked)} />} label="Enable Apollo payments" />
              </Stack>
            </CardContent>
          </Card>
        </Grid>

        <Grid size={{ xs: 12, md: 6 }}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>Reminder automation</Typography>
              <Stack spacing={1.5}>
                <FormControlLabel control={<Switch checked={autoReminders} onChange={(_, checked) => setAutoReminders(checked)} />} label="Send automatic reminder messages" />
                <Typography variant="body2" color="text.secondary">Parents get alerts before school fee and bus fee deadlines.</Typography>
                <Stack direction="row" spacing={1} flexWrap="wrap">
                  <Chip label="SMS" color="primary" />
                  <Chip label="WhatsApp" color="success" />
                  <Chip label="Email" color="info" />
                </Stack>
              </Stack>
            </CardContent>
          </Card>
        </Grid>

        <Grid size={{ xs: 12, md: 6 }}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>Status summary</Typography>
              <Stack spacing={1.5}>
                <Chip label={`Telebirr ${telebirrEnabled ? 'active' : 'paused'}`} color={telebirrEnabled ? 'success' : 'default'} />
                <Chip label={`Bank transfers ${bankEnabled ? 'active' : 'paused'}`} color={bankEnabled ? 'success' : 'default'} />
                <Chip label={`Apollo ${apolloEnabled ? 'active' : 'paused'}`} color={apolloEnabled ? 'success' : 'default'} />
                <Chip label={`Auto reminders ${autoReminders ? 'enabled' : 'disabled'}`} color={autoReminders ? 'primary' : 'default'} />
              </Stack>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Box>
  );
};
import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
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
  TextField,
  Typography
} from '@mui/material';
import {
  Notifications as NotificationsIcon,
  People as PeopleIcon,
  AccountBalanceWallet as WalletIcon,
  Payments as PaymentsIcon,
  Send as SendIcon
} from '@mui/icons-material';
import { toast } from 'react-toastify';
import { useSocket } from '../../hooks';
import { managedParents, managedRoutes } from '../../data/operations';

interface CommunicationLog {
  id: number;
  audience: string;
  message: string;
  sentAt: string;
}

export const Parents: React.FC = () => {
  const navigate = useNavigate();
  const { emit } = useSocket();

  const [audience, setAudience] = useState<string>('all');
  const [message, setMessage] = useState('Reminder: Please open the parent app to review your child\'s trip and pending fees.');
  const [logs, setLogs] = useState<CommunicationLog[]>([]);

  const routeMap = useMemo(() => new Map(managedRoutes.map((route) => [route.id, route.name])), []);

  const filteredParents = useMemo(() => {
    if (audience === 'all') {
      return managedParents;
    }
    if (audience === 'due') {
      return managedParents.filter((parent) => parent.feeStatus !== 'paid');
    }
    return managedParents.filter((parent) => parent.routeId === audience);
  }, [audience]);

  const sendCommunication = () => {
    if (!message.trim()) {
      toast.error('Message cannot be empty.');
      return;
    }

    emit('parent-app:message', {
      audience,
      recipients: filteredParents.map((parent) => parent.name),
      message
    });

    setLogs((prev) => [
      {
        id: prev.length + 1,
        audience: audience === 'all' ? 'All parents' : audience === 'due' ? 'Due and overdue parents' : routeMap.get(audience) || audience,
        message,
        sentAt: new Date().toLocaleTimeString()
      },
      ...prev
    ].slice(0, 5));

    toast.success(`Communication sent to ${filteredParents.length} parent app account(s).`);
  };

  return (
    <Box>
      <Stack direction={{ xs: 'column', sm: 'row' }} alignItems={{ xs: 'flex-start', sm: 'center' }} justifyContent="space-between" spacing={2} mb={3}>
        <Box>
          <Typography variant="h4" fontWeight={700}>Parent communication</Typography>
          <Typography color="text.secondary">Send reminders and route updates directly to the parent side app.</Typography>
        </Box>
        <Button variant="contained" startIcon={<PaymentsIcon />} onClick={() => navigate('/payments')}>
          Open payment management
        </Button>
      </Stack>

      <Grid container spacing={3} mb={3}>
        <Grid size={{ xs: 12, sm: 4 }}>
          <Card>
            <CardContent>
              <Stack direction="row" justifyContent="space-between">
                <Box>
                  <Typography variant="body2" color="text.secondary">Registered parents</Typography>
                  <Typography variant="h4" fontWeight={700}>{managedParents.length}</Typography>
                </Box>
                <PeopleIcon color="primary" />
              </Stack>
            </CardContent>
          </Card>
        </Grid>
        <Grid size={{ xs: 12, sm: 4 }}>
          <Card>
            <CardContent>
              <Stack direction="row" justifyContent="space-between">
                <Box>
                  <Typography variant="body2" color="text.secondary">Outstanding fee accounts</Typography>
                  <Typography variant="h4" fontWeight={700}>{managedParents.filter((parent) => parent.feeStatus !== 'paid').length}</Typography>
                </Box>
                <WalletIcon color="warning" />
              </Stack>
            </CardContent>
          </Card>
        </Grid>
        <Grid size={{ xs: 12, sm: 4 }}>
          <Card>
            <CardContent>
              <Stack direction="row" justifyContent="space-between">
                <Box>
                  <Typography variant="body2" color="text.secondary">Messages queued</Typography>
                  <Typography variant="h4" fontWeight={700}>{logs.length}</Typography>
                </Box>
                <NotificationsIcon color="info" />
              </Stack>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      <Grid container spacing={3}>
        <Grid size={{ xs: 12, md: 8 }}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>Parent account summary</Typography>
              <Stack spacing={1.5}>
                {filteredParents.map((parent) => (
                  <Card key={parent.id} variant="outlined">
                    <CardContent>
                      <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ xs: 'flex-start', sm: 'center' }} spacing={1.5}>
                        <Box>
                          <Typography fontWeight={700}>{parent.name}</Typography>
                          <Typography variant="body2" color="text.secondary">
                            {parent.children} children • {routeMap.get(parent.routeId)}
                          </Typography>
                        </Box>
                        <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">
                          <Chip label={parent.preferredChannel} size="small" variant="outlined" />
                          <Chip
                            label={parent.feeStatus}
                            size="small"
                            color={parent.feeStatus === 'paid' ? 'success' : parent.feeStatus === 'due' ? 'warning' : 'error'}
                          />
                        </Stack>
                      </Stack>
                    </CardContent>
                  </Card>
                ))}
              </Stack>
            </CardContent>
          </Card>
        </Grid>

        <Grid size={{ xs: 12, md: 4 }}>
          <Card sx={{ mb: 3 }}>
            <CardContent>
              <Typography variant="h6" gutterBottom>Send app reminder</Typography>
              <Stack spacing={2}>
                <Select size="small" value={audience} onChange={(event) => setAudience(event.target.value)}>
                  <MenuItem value="all">All parents</MenuItem>
                  <MenuItem value="due">Due and overdue parents</MenuItem>
                  {managedRoutes.map((route) => (
                    <MenuItem key={route.id} value={route.id}>{route.name}</MenuItem>
                  ))}
                </Select>
                <TextField
                  label="Message"
                  value={message}
                  onChange={(event) => setMessage(event.target.value)}
                  multiline
                  minRows={4}
                />
                <Button variant="contained" startIcon={<SendIcon />} onClick={sendCommunication}>
                  Send to parent app
                </Button>
              </Stack>
            </CardContent>
          </Card>

          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>Recent communications</Typography>
              <Stack spacing={1.25}>
                {logs.length === 0 && (
                  <Typography variant="body2" color="text.secondary">No reminders sent in this session.</Typography>
                )}
                {logs.map((log) => (
                  <Card key={log.id} variant="outlined">
                    <CardContent>
                      <Typography fontWeight={700} variant="body2">{log.audience}</Typography>
                      <Typography variant="caption" color="text.secondary">{log.sentAt}</Typography>
                      <Typography variant="body2" mt={1}>{log.message}</Typography>
                    </CardContent>
                  </Card>
                ))}
              </Stack>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Box>
  );
};
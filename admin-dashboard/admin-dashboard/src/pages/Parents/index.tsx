import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CircularProgress,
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
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSocket } from '../../hooks';
import { managedParents, managedRoutes } from '../../data/operations';
import { api } from '../../services/api';

interface AdminAccount {
  _id: string;
  fullName: string;
  email: string;
  phone?: string;
  role: 'admin' | 'driver' | 'parent' | 'attender';
  isVerified: boolean;
  isActive: boolean;
}

interface UsersResponse {
  success: boolean;
  count: number;
  users: AdminAccount[];
}

interface CommunicationLog {
  id: number;
  audience: string;
  message: string;
  sentAt: string;
}

export const Parents: React.FC = () => {
  const navigate = useNavigate();
  const { emit } = useSocket();
  const queryClient = useQueryClient();

  const [audience, setAudience] = useState<string>('all');
  const [message, setMessage] = useState('Reminder: Please open the parent app to review your child\'s trip and pending fees.');
  const [logs, setLogs] = useState<CommunicationLog[]>([]);

  const routeMap = useMemo(() => new Map(managedRoutes.map((route) => [route.id, route.name])), []);

  const { data: parentUsersData, isLoading: parentUsersLoading } = useQuery({
    queryKey: ['admin-users', 'parent'],
    queryFn: async () => {
      const response = await api.get<UsersResponse>('/admin/users', { params: { role: 'parent' } });
      return response.data.users;
    }
  });

  const approveParentMutation = useMutation({
    mutationFn: async (userId: string) => {
      await api.patch(`/admin/users/${userId}/approval`, { isVerified: true, isActive: true });
    },
    onSuccess: () => {
      toast.success('Parent account approved.');
      queryClient.invalidateQueries({ queryKey: ['admin-users', 'parent'] });
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.message || 'Unable to approve parent account.');
    }
  });

  const pendingParents = useMemo(
    () => (parentUsersData || []).filter((user) => !user.isVerified),
    [parentUsersData]
  );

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
                  <Typography variant="h4" fontWeight={700}>{parentUsersData?.length ?? managedParents.length}</Typography>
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
              <Typography variant="h6" gutterBottom>Pending parent approvals</Typography>
              {parentUsersLoading ? (
                <CircularProgress size={24} />
              ) : (
                <Stack spacing={1.25}>
                  {pendingParents.length === 0 && (
                    <Typography variant="body2" color="text.secondary">No pending parent approvals.</Typography>
                  )}
                  {pendingParents.map((account) => (
                    <Card key={account._id} variant="outlined">
                      <CardContent>
                        <Typography fontWeight={700} variant="body2">{account.fullName}</Typography>
                        <Typography variant="caption" color="text.secondary">{account.email}</Typography>
                        <Button
                          size="small"
                          variant="contained"
                          sx={{ mt: 1.5 }}
                          onClick={() => approveParentMutation.mutate(account._id)}
                          disabled={approveParentMutation.isPending}
                        >
                          Approve parent login
                        </Button>
                      </CardContent>
                    </Card>
                  ))}
                </Stack>
              )}
            </CardContent>
          </Card>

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
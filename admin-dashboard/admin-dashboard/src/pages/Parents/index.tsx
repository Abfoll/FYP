import React, { useEffect, useMemo, useState } from 'react';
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
  Send as SendIcon,
  Cloud as CloudIcon
} from '@mui/icons-material';
import { toast } from 'react-toastify';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSocket } from '../../hooks';
import { managedParents, managedRoutes } from '../../data/operations';
import { api } from '../../services/api';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions
} from '@mui/material';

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

interface ParentRegisteredEvent {
  user: AdminAccount;
}

export const Parents: React.FC = () => {
  const navigate = useNavigate();
  const { emit, socket } = useSocket();
  const queryClient = useQueryClient();

  const [audience, setAudience] = useState<string>('all');
  const [message, setMessage] = useState('Reminder: Please open the parent app to review your child\'s trip and pending fees.');
  const [logs, setLogs] = useState<CommunicationLog[]>([]);
  const [formErrors, setFormErrors] = useState<{ [key: string]: string }>({});

  const routeMap = useMemo(() => new Map(managedRoutes.map((route) => [route.id, route.name])), []);

  useEffect(() => {
    const handleParentRegistered = (event: ParentRegisteredEvent) => {
      if (!event?.user || event.user.role !== 'parent') {
        return;
      }

      queryClient.setQueryData<AdminAccount[]>(['admin-users', 'parent'], (current = []) => {
        const nextUsers = current.filter((user) => user._id !== event.user._id);
        return [event.user, ...nextUsers];
      });

      queryClient.invalidateQueries({ queryKey: ['admin-users', 'parent'] });
    };

    socket.on('parent-registered', handleParentRegistered as any);

    return () => {
      socket.off('parent-registered', handleParentRegistered as any);
    };
  }, [queryClient, socket]);

  const { data: parentUsersData, isLoading: parentUsersLoading } = useQuery({
    queryKey: ['admin-users', 'parent'],
    queryFn: async () => {
      const response = await api.get<UsersResponse>('/admin/users', { params: { role: 'parent' } });
      return response.data.users;
    }
  });

  const [openCreate, setOpenCreate] = useState(false);
  const [editingUser, setEditingUser] = useState<AdminAccount | null>(null);
  const [formState, setFormState] = useState({ fullName: '', email: '', phone: '', password: '' });

  const createParentMutation = useMutation({
    mutationFn: async (data: any) => api.post('/admin/users', data),
    onSuccess: () => {
      toast.success('Parent account created');
      queryClient.invalidateQueries({ queryKey: ['admin-users', 'parent'] });
      setFormState({ fullName: '', email: '', phone: '', password: '' });
      setOpenCreate(false);
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || 'Failed to create parent');
    }
  });

  const updateParentMutation = useMutation({
    mutationFn: async ({ id, data }: any) => api.put(`/admin/users/${id}`, data),
    onSuccess: () => {
      toast.success('Parent account updated');
      queryClient.invalidateQueries({ queryKey: ['admin-users', 'parent'] });
      setFormState({ fullName: '', email: '', phone: '', password: '' });
      setEditingUser(null);
    },
    onError: (err: any) => toast.error(err?.response?.data?.message || 'Failed to update parent')
  });

  const deleteParentMutation = useMutation({
    mutationFn: async (id: string) => api.delete(`/admin/users/${id}`),
    onSuccess: () => {
      toast.success('Parent account deleted');
      queryClient.invalidateQueries({ queryKey: ['admin-users', 'parent'] });
    },
    onError: (err: any) => toast.error(err?.response?.data?.message || 'Failed to delete parent')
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

  const syncParentsToFirebaseMutation = useMutation({
    mutationFn: async () => {
      const response = await api.post('/admin/sync/parents-to-firebase', {});
      return response.data;
    },
    onSuccess: (data: any) => {
      toast.success(
        `Firebase sync complete: ${data?.synced} synced${data?.failed ? `, ${data?.failed} failed` : ''}`
      );
      queryClient.invalidateQueries({ queryKey: ['admin-users', 'parent'] });
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.message || 'Failed to sync parents to Firebase');
    }
  });

  const pendingParents = useMemo(
    () => (parentUsersData || []).filter((user) => !user.isVerified),
    [parentUsersData]
  );

  const registeredParents = useMemo(() => {
    if (parentUsersData && parentUsersData.length > 0) {
      return parentUsersData.map((user) => ({
        id: user._id,
        name: user.fullName,
        email: user.email,
        phone: user.phone,
        isVerified: user.isVerified,
        children: 0,
        routeId: '',
        preferredChannel: 'App',
        feeStatus: 'registered'
      }));
    }

    return managedParents.map((parent) => ({
      id: parent.id,
      name: parent.name,
      email: '',
      phone: '',
      isVerified: true,
      children: parent.children,
      routeId: parent.routeId,
      preferredChannel: parent.preferredChannel,
      feeStatus: parent.feeStatus
    }));
  }, [parentUsersData]);

  const filteredParents = useMemo(() => {
    if (audience === 'all') {
      return registeredParents;
    }

    return registeredParents;
  }, [audience, registeredParents]);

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

    toast.success(`Communication sent to ${filteredParents.length} registered parent account(s).`);
  };

  // Validation helpers
  const validateEmail = (email: string): boolean => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  };

  const validatePhone = (phone: string): boolean => {
    const phoneRegex = /^([+]?251|0)?9\d{8}$/;
    return phoneRegex.test(phone.replace(/\s+/g, ''));
  };

  const validateForm = (): boolean => {
    const errors: { [key: string]: string } = {};

    if (!formState.fullName?.trim()) {
      errors.fullName = 'Full name is required';
    } else if (formState.fullName.trim().length < 3) {
      errors.fullName = 'Full name must be at least 3 characters';
    }

    if (!formState.email?.trim()) {
      errors.email = 'Email is required';
    } else if (!validateEmail(formState.email)) {
      errors.email = 'Invalid email address';
    }

    if (!formState.phone?.trim()) {
      errors.phone = 'Phone number is required';
    } else if (!validatePhone(formState.phone)) {
      errors.phone = 'Invalid phone number. Use format: 09xxxxxxxx or +251xxxxxxxxx';
    }

    if (!editingUser) {
      if (!formState.password?.trim()) {
        errors.password = 'Password is required';
      } else if (formState.password.length < 8) {
        errors.password = 'Password must be at least 8 characters';
      }
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  return (
    <Box>
      <Stack direction={{ xs: 'column', sm: 'row' }} alignItems={{ xs: 'flex-start', sm: 'center' }} justifyContent="space-between" spacing={2} mb={3}>
        <Box>
          <Typography variant="h4" fontWeight={700}>Parent communication</Typography>
          <Typography color="text.secondary">Send reminders and route updates directly to the parent side app.</Typography>
        </Box>
        <Stack direction="row" spacing={1}>
          <Button variant="contained" startIcon={<PaymentsIcon />} onClick={() => navigate('/payments')}>
            Open payment management
          </Button>
          <Button 
            variant="outlined" 
            startIcon={<CloudIcon />}
            onClick={() => syncParentsToFirebaseMutation.mutate()}
            disabled={syncParentsToFirebaseMutation.isPending}
          >
            Sync to Firebase
          </Button>
          <Button variant="outlined" onClick={() => { setOpenCreate(true); setFormState({ fullName: '', email: '', phone: '', password: '' }); }}>
            Add Parent
          </Button>
        </Stack>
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
                            {parent.email || 'Registered parent account'}
                          </Typography>
                        </Box>
                        <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">
                          <Chip label={parent.preferredChannel} size="small" variant="outlined" />
                          <Chip
                            label={parent.feeStatus}
                            size="small"
                            color={parent.feeStatus === 'paid' ? 'success' : parent.feeStatus === 'due' ? 'warning' : 'error'}
                          />
                          <Button size="small" onClick={() => { setOpenCreate(true); setFormState({ fullName: parent.name, email: '', phone: '', password: '' }); }}>
                            Edit
                          </Button>
                          <Button size="small" color="error" onClick={() => deleteParentMutation.mutate(parent.id)}>Delete</Button>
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

                  {/* Create / Edit Parent Dialog */}
                  <Dialog open={openCreate || Boolean(editingUser)} onClose={() => { setOpenCreate(false); setEditingUser(null); setFormState({ fullName: '', email: '', phone: '', password: '' }); setFormErrors({}); }} maxWidth="sm" fullWidth>
                    <DialogTitle>{editingUser ? 'Edit Parent' : 'Add Parent'}</DialogTitle>
                    <DialogContent>
                      <Stack spacing={2} mt={1}>
                        <TextField 
                          label="Full name" 
                          value={formState.fullName} 
                          onChange={(e) => {
                            setFormState((s) => ({ ...s, fullName: e.target.value }));
                            if (formErrors.fullName) setFormErrors((e) => ({ ...e, fullName: '' }));
                          }} 
                          fullWidth 
                          error={!!formErrors.fullName}
                          helperText={formErrors.fullName}
                        />
                        <TextField 
                          label="Email" 
                          value={formState.email} 
                          onChange={(e) => {
                            setFormState((s) => ({ ...s, email: e.target.value }));
                            if (formErrors.email) setFormErrors((e) => ({ ...e, email: '' }));
                          }} 
                          fullWidth 
                          error={!!formErrors.email}
                          helperText={formErrors.email}
                        />
                        <TextField 
                          label="Phone" 
                          value={formState.phone} 
                          onChange={(e) => {
                            setFormState((s) => ({ ...s, phone: e.target.value }));
                            if (formErrors.phone) setFormErrors((e) => ({ ...e, phone: '' }));
                          }} 
                          fullWidth 
                          placeholder="09xxxxxxxx or +251xxxxxxxxx"
                          error={!!formErrors.phone}
                          helperText={formErrors.phone}
                        />
                        {!editingUser && <TextField 
                          label="Password" 
                          type="password" 
                          value={formState.password} 
                          onChange={(e) => {
                            setFormState((s) => ({ ...s, password: e.target.value }));
                            if (formErrors.password) setFormErrors((e) => ({ ...e, password: '' }));
                          }} 
                          fullWidth 
                          error={!!formErrors.password}
                          helperText={formErrors.password}
                        />}
                      </Stack>
                    </DialogContent>
                    <DialogActions>
                      <Button onClick={() => { setOpenCreate(false); setEditingUser(null); setFormState({ fullName: '', email: '', phone: '', password: '' }); setFormErrors({}); }}>Cancel</Button>
                      <Button
                        variant="contained"
                        disabled={createParentMutation.isPending || updateParentMutation.isPending}
                        onClick={() => {
                          if (!validateForm()) {
                            return;
                          }
                          
                          if (editingUser) {
                            updateParentMutation.mutate({ id: editingUser._id, data: { fullName: formState.fullName, email: formState.email, phone: formState.phone } });
                          } else {
                            createParentMutation.mutate({ fullName: formState.fullName, email: formState.email, phone: formState.phone, password: formState.password });
                          }
                        }}
                      >
                        {editingUser ? 'Save' : 'Create'}
                      </Button>
                    </DialogActions>
                  </Dialog>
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
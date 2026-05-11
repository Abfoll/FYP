import React, { useState, useEffect } from 'react';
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
  Chip,
  Button,
  Divider,
  Alert,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Tab,
  Tabs,
  IconButton
} from '@mui/material';
import {
  Delete as DeleteIcon,
  Edit as EditIcon,
  Add as AddIcon,
  Save as SaveIcon,
  Close as CloseIcon
} from '@mui/icons-material';
import { toast } from 'react-toastify';

interface PaymentConfig {
  bankTransfer: { enabled: boolean; accountName: string; accountNumber: string; bankName: string };
  telebirr: { enabled: boolean; businessId: string; phoneNumber: string };
  apollo: { enabled: boolean; apiKey: string; merchantId: string };
  paymentMethods: string[];
  currency: string;
}

export const Settings: React.FC = () => {
  // MUI Grid typing can be finicky with overloads; use a local `any` alias to avoid TS errors
  const GridAny: any = Grid;
  const [autoReminders, setAutoReminders] = useState(true);
  const [paymentConfig, setPaymentConfig] = useState<PaymentConfig | null>(null);
  const [loading, setLoading] = useState(false);
  const [tabValue, setTabValue] = useState(0);
  const [bankDialogOpen, setBankDialogOpen] = useState(false);
  const [telebirrDialogOpen, setTelebirrDialogOpen] = useState(false);
  const [apolloDialogOpen, setApolloDialogOpen] = useState(false);
  
  const [bankForm, setBankForm] = useState({
    accountName: '',
    accountNumber: '',
    bankName: '',
    swiftCode: '',
    bankCode: ''
  });

  const [telebirrForm, setTelebirrForm] = useState({
    businessId: '',
    phoneNumber: '',
    shortCode: '',
    merchantName: ''
  });

  const [apolloForm, setApolloForm] = useState({
    apiKey: '',
    merchantId: '',
    businessName: ''
  });

  // Fetch payment config
  useEffect(() => {
    fetchPaymentConfig();
  }, []);

  const fetchPaymentConfig = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/payment-config', {
        headers: { 'Authorization': `Bearer ${localStorage.getItem('authToken')}` }
      });
      if (response.ok) {
        const data = await response.json();
        setPaymentConfig(data.data);
      }
    } catch (error) {
      console.error('Error fetching payment config:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveBankTransfer = async () => {
    try {
      const response = await fetch('/api/payment-config', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('authToken')}`
        },
        body: JSON.stringify({
          bankTransfer: { ...bankForm, enabled: true },
          paymentMethods: [...(paymentConfig?.paymentMethods || []), 'bank_transfer'].filter((v, i, a) => a.indexOf(v) === i)
        })
      });

      if (response.ok) {
        toast.success('Bank transfer details saved');
        setBankDialogOpen(false);
        fetchPaymentConfig();
      }
    } catch (error) {
      toast.error('Failed to save bank details');
    }
  };

  const handleSaveTelebirr = async () => {
    try {
      const response = await fetch('/api/payment-config', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('authToken')}`
        },
        body: JSON.stringify({
          telebirr: { ...telebirrForm, enabled: true },
          paymentMethods: [...(paymentConfig?.paymentMethods || []), 'telebirr'].filter((v, i, a) => a.indexOf(v) === i)
        })
      });

      if (response.ok) {
        toast.success('Telebirr details saved');
        setTelebirrDialogOpen(false);
        fetchPaymentConfig();
      }
    } catch (error) {
      toast.error('Failed to save Telebirr details');
    }
  };

  const handleSaveApollo = async () => {
    try {
      const response = await fetch('/api/payment-config', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('authToken')}`
        },
        body: JSON.stringify({
          apollo: { ...apolloForm, enabled: true },
          paymentMethods: [...(paymentConfig?.paymentMethods || []), 'apollo'].filter((v, i, a) => a.indexOf(v) === i)
        })
      });

      if (response.ok) {
        toast.success('Apollo details saved');
        setApolloDialogOpen(false);
        fetchPaymentConfig();
      }
    } catch (error) {
      toast.error('Failed to save Apollo details');
    }
  };

  const handleTogglePaymentMethod = async (method: string, enable: boolean) => {
    try {
      const endpoint = enable ? '/enable-method' : '/disable-method';
      const response = await fetch(`/api/payment-config${endpoint}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('authToken')}`
        },
        body: JSON.stringify({ method })
      });

      if (response.ok) {
        toast.success(`${method} ${enable ? 'enabled' : 'disabled'}`);
        fetchPaymentConfig();
      }
    } catch (error) {
      toast.error('Failed to update payment method');
    }
  };

  return (
    <Box>
      <Typography variant="h4" fontWeight={700} mb={1}>Settings</Typography>
      <Typography color="text.secondary" mb={3}>Configure notifications, payment channels, and operational defaults.</Typography>

      <Grid container spacing={3}>
        {/* School Profile */}
        <GridAny item xs={12} md={6}>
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
        </GridAny>

        {/* Payment Methods Status */}
        <GridAny item xs={12} md={6}>
          <Card sx={{ mb: 3 }}>
            <CardContent>
              <Typography variant="h6" gutterBottom>Active payment methods</Typography>
              <Stack spacing={1.5}>
                {paymentConfig?.paymentMethods?.map((method) => (
                  <Chip
                    key={method}
                    label={method.replace('_', ' ').toUpperCase()}
                    color="success"
                    variant="outlined"
                  />
                ))}
                {(!paymentConfig?.paymentMethods || paymentConfig.paymentMethods.length === 0) && (
                  <Typography color="text.secondary" variant="body2">No payment methods configured</Typography>
                )}
              </Stack>
            </CardContent>
          </Card>
        </GridAny>

        {/* Payment Configuration Tabs */}
        <GridAny item xs={12}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom mb={2}>Payment configuration</Typography>
              <Tabs value={tabValue} onChange={(_, val) => setTabValue(val)} sx={{ mb: 2 }}>
                <Tab label="Bank Transfer" />
                <Tab label="Telebirr" />
                <Tab label="Apollo" />
              </Tabs>
              <Divider sx={{ mb: 2 }} />

              {/* Bank Transfer Tab */}
              {tabValue === 0 && (
                <Box>
                  {paymentConfig?.bankTransfer?.enabled ? (
                    <Stack spacing={2}>
                      <Alert severity="success">Bank transfer is configured and active</Alert>
                      <Box sx={{ p: 2, bgcolor: 'grey.50', borderRadius: 1 }}>
                        <Typography variant="body2" color="text.secondary">Account Name</Typography>
                        <Typography variant="body1" fontWeight={600}>{paymentConfig.bankTransfer.accountName}</Typography>
                        <Typography variant="body2" color="text.secondary" mt={1}>Account Number</Typography>
                        <Typography variant="body1" fontWeight={600}>{paymentConfig.bankTransfer.accountNumber}</Typography>
                        <Typography variant="body2" color="text.secondary" mt={1}>Bank Name</Typography>
                        <Typography variant="body1" fontWeight={600}>{paymentConfig.bankTransfer.bankName}</Typography>
                      </Box>
                      <Button variant="outlined" startIcon={<EditIcon />} onClick={() => setBankDialogOpen(true)}>
                        Update Bank Details
                      </Button>
                    </Stack>
                  ) : (
                    <Stack spacing={2}>
                      <Alert severity="info">Bank transfer not yet configured</Alert>
                      <Button variant="contained" startIcon={<AddIcon />} onClick={() => setBankDialogOpen(true)}>
                        Add Bank Transfer
                      </Button>
                    </Stack>
                  )}
                </Box>
              )}

              {/* Telebirr Tab */}
              {tabValue === 1 && (
                <Box>
                  {paymentConfig?.telebirr?.enabled ? (
                    <Stack spacing={2}>
                      <Alert severity="success">Telebirr is configured and active</Alert>
                      <Box sx={{ p: 2, bgcolor: 'grey.50', borderRadius: 1 }}>
                        <Typography variant="body2" color="text.secondary">Business ID</Typography>
                        <Typography variant="body1" fontWeight={600}>{paymentConfig.telebirr.businessId}</Typography>
                        <Typography variant="body2" color="text.secondary" mt={1}>Phone Number</Typography>
                        <Typography variant="body1" fontWeight={600}>{paymentConfig.telebirr.phoneNumber}</Typography>
                      </Box>
                      <Button variant="outlined" startIcon={<EditIcon />} onClick={() => setTelebirrDialogOpen(true)}>
                        Update Telebirr Details
                      </Button>
                    </Stack>
                  ) : (
                    <Stack spacing={2}>
                      <Alert severity="info">Telebirr not yet configured</Alert>
                      <Button variant="contained" startIcon={<AddIcon />} onClick={() => setTelebirrDialogOpen(true)}>
                        Add Telebirr
                      </Button>
                    </Stack>
                  )}
                </Box>
              )}

              {/* Apollo Tab */}
              {tabValue === 2 && (
                <Box>
                  {paymentConfig?.apollo?.enabled ? (
                    <Stack spacing={2}>
                      <Alert severity="success">Apollo is configured and active</Alert>
                      <Box sx={{ p: 2, bgcolor: 'grey.50', borderRadius: 1 }}>
                        <Typography variant="body2" color="text.secondary">Merchant ID</Typography>
                        <Typography variant="body1" fontWeight={600}>{paymentConfig.apollo.merchantId}</Typography>
                      </Box>
                      <Button variant="outlined" startIcon={<EditIcon />} onClick={() => setApolloDialogOpen(true)}>
                        Update Apollo Details
                      </Button>
                    </Stack>
                  ) : (
                    <Stack spacing={2}>
                      <Alert severity="info">Apollo not yet configured</Alert>
                      <Button variant="contained" startIcon={<AddIcon />} onClick={() => setApolloDialogOpen(true)}>
                        Add Apollo
                      </Button>
                    </Stack>
                  )}
                </Box>
              )}
            </CardContent>
          </Card>
        </GridAny>

        {/* Reminder Settings */}
        <GridAny item xs={12}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>Reminder automation</Typography>
              <Stack spacing={1.5}>
                <FormControlLabel
                  control={<Switch checked={autoReminders} onChange={(_, checked) => setAutoReminders(checked)} />}
                  label="Send automatic reminder messages"
                />
                <Typography variant="body2" color="text.secondary">
                  Parents get alerts before school fee and bus fee deadlines.
                </Typography>
                <Stack direction="row" spacing={1} flexWrap="wrap">
                  <Chip label="SMS" color="primary" />
                  <Chip label="WhatsApp" color="success" />
                  <Chip label="Email" color="info" />
                </Stack>
              </Stack>
            </CardContent>
          </Card>
        </GridAny>
      </Grid>

      {/* Bank Transfer Dialog */}
      <Dialog open={bankDialogOpen} onClose={() => setBankDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>
          <Box display="flex" justifyContent="space-between" alignItems="center">
            Bank Transfer Configuration
            <IconButton onClick={() => setBankDialogOpen(false)} size="small">
              <CloseIcon />
            </IconButton>
          </Box>
        </DialogTitle>
        <DialogContent>
          <Stack spacing={2} mt={2}>
            <TextField
              label="Account Name"
              fullWidth
              value={bankForm.accountName}
              onChange={(e) => setBankForm({ ...bankForm, accountName: e.target.value })}
            />
            <TextField
              label="Account Number"
              fullWidth
              value={bankForm.accountNumber}
              onChange={(e) => setBankForm({ ...bankForm, accountNumber: e.target.value })}
            />
            <TextField
              label="Bank Name"
              fullWidth
              value={bankForm.bankName}
              onChange={(e) => setBankForm({ ...bankForm, bankName: e.target.value })}
            />
            <TextField
              label="SWIFT Code"
              fullWidth
              value={bankForm.swiftCode}
              onChange={(e) => setBankForm({ ...bankForm, swiftCode: e.target.value })}
            />
            <TextField
              label="Bank Code"
              fullWidth
              value={bankForm.bankCode}
              onChange={(e) => setBankForm({ ...bankForm, bankCode: e.target.value })}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setBankDialogOpen(false)}>Cancel</Button>
          <Button onClick={handleSaveBankTransfer} variant="contained" startIcon={<SaveIcon />}>
            Save
          </Button>
        </DialogActions>
      </Dialog>

      {/* Telebirr Dialog */}
      <Dialog open={telebirrDialogOpen} onClose={() => setTelebirrDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>
          <Box display="flex" justifyContent="space-between" alignItems="center">
            Telebirr Configuration
            <IconButton onClick={() => setTelebirrDialogOpen(false)} size="small">
              <CloseIcon />
            </IconButton>
          </Box>
        </DialogTitle>
        <DialogContent>
          <Stack spacing={2} mt={2}>
            <TextField
              label="Business ID"
              fullWidth
              value={telebirrForm.businessId}
              onChange={(e) => setTelebirrForm({ ...telebirrForm, businessId: e.target.value })}
            />
            <TextField
              label="Phone Number"
              fullWidth
              value={telebirrForm.phoneNumber}
              onChange={(e) => setTelebirrForm({ ...telebirrForm, phoneNumber: e.target.value })}
            />
            <TextField
              label="Short Code"
              fullWidth
              value={telebirrForm.shortCode}
              onChange={(e) => setTelebirrForm({ ...telebirrForm, shortCode: e.target.value })}
            />
            <TextField
              label="Merchant Name"
              fullWidth
              value={telebirrForm.merchantName}
              onChange={(e) => setTelebirrForm({ ...telebirrForm, merchantName: e.target.value })}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setTelebirrDialogOpen(false)}>Cancel</Button>
          <Button onClick={handleSaveTelebirr} variant="contained" startIcon={<SaveIcon />}>
            Save
          </Button>
        </DialogActions>
      </Dialog>

      {/* Apollo Dialog */}
      <Dialog open={apolloDialogOpen} onClose={() => setApolloDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>
          <Box display="flex" justifyContent="space-between" alignItems="center">
            Apollo Configuration
            <IconButton onClick={() => setApolloDialogOpen(false)} size="small">
              <CloseIcon />
            </IconButton>
          </Box>
        </DialogTitle>
        <DialogContent>
          <Stack spacing={2} mt={2}>
            <TextField
              label="API Key"
              fullWidth
              type="password"
              value={apolloForm.apiKey}
              onChange={(e) => setApolloForm({ ...apolloForm, apiKey: e.target.value })}
            />
            <TextField
              label="Merchant ID"
              fullWidth
              value={apolloForm.merchantId}
              onChange={(e) => setApolloForm({ ...apolloForm, merchantId: e.target.value })}
            />
            <TextField
              label="Business Name"
              fullWidth
              value={apolloForm.businessName}
              onChange={(e) => setApolloForm({ ...apolloForm, businessName: e.target.value })}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setApolloDialogOpen(false)}>Cancel</Button>
          <Button onClick={handleSaveApollo} variant="contained" startIcon={<SaveIcon />}>
            Save
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};
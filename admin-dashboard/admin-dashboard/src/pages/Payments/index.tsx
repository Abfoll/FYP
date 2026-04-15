import React, { useMemo, useState } from 'react';
import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  FormControlLabel,
  Grid,
  Stack,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography
} from '@mui/material';
import { AccountBalance as BankIcon, Payments as PaymentsIcon, Notifications as NotificationsIcon, Verified as VerifiedIcon } from '@mui/icons-material';
import { toast } from 'react-toastify';
import { useSocket } from '../../hooks';

type Channel = 'Bank' | 'Telebirr' | 'Apollo';

const parentPayments = [
  { parent: 'Alemu T.', student: 'Mekdes A.', schoolFee: '1,200 ETB', busFee: '900 ETB', channel: 'Telebirr', dueDate: 'Apr 18', status: 'Pending' },
  { parent: 'Sara K.', student: 'Hana B.', schoolFee: '0 ETB', busFee: '0 ETB', channel: 'Bank', dueDate: 'Paid', status: 'Paid' },
  { parent: 'Kebede M.', student: 'Yonas M.', schoolFee: '1,200 ETB', busFee: '600 ETB', channel: 'Apollo', dueDate: 'Apr 21', status: 'Overdue' }
];

const channelCards: Array<{ title: Channel; icon: React.ReactNode; tone: string; amount: string; description: string }> = [
  { title: 'Bank', icon: <BankIcon />, tone: '#0086AA', amount: '4.2M ETB', description: 'Direct transfer and cash desk reconciliation' },
  { title: 'Telebirr', icon: <PaymentsIcon />, tone: '#009688', amount: '2.8M ETB', description: 'Mobile payments with auto matching' },
  { title: 'Apollo', icon: <VerifiedIcon />, tone: '#7B1FA2', amount: '1.1M ETB', description: 'Alternative payment gateway support' }
];

export const Payments: React.FC = () => {
  const { emit } = useSocket();
  const [remindersEnabled, setRemindersEnabled] = useState(true);
  const [smsEnabled, setSmsEnabled] = useState(true);
  const [whatsappEnabled, setWhatsappEnabled] = useState(true);
  const [emailEnabled, setEmailEnabled] = useState(false);

  const summary = useMemo(() => ({
    collected: '6.8M ETB',
    pending: '1.4M ETB',
    overdue: '320K ETB',
    reminders: '214 sent today'
  }), []);

  const sendReminder = () => {
    emit('parent-app:payment-reminder', {
      category: 'fees',
      channels: {
        sms: smsEnabled,
        whatsapp: whatsappEnabled,
        email: emailEnabled
      },
      message: 'Please settle pending school fee and bus fee from the parent app.'
    });

    toast.success('Reminder campaign queued for parents with pending school and bus fees.');
  };

  return (
    <Box>
      <Stack direction={{ xs: 'column', sm: 'row' }} alignItems={{ xs: 'flex-start', sm: 'center' }} justifyContent="space-between" spacing={2} mb={3}>
        <Box>
          <Typography variant="h4" fontWeight={700}>Payment management</Typography>
          <Typography color="text.secondary">Control school fee and bus fee collection from parents across supported payment channels.</Typography>
        </Box>
        <Button variant="contained" startIcon={<NotificationsIcon />} onClick={sendReminder}>
          Send reminder now
        </Button>
      </Stack>

      <Grid container spacing={3} mb={3}>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}><Card><CardContent><Typography variant="body2" color="text.secondary">Collected</Typography><Typography variant="h4" fontWeight={700}>{summary.collected}</Typography></CardContent></Card></Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}><Card><CardContent><Typography variant="body2" color="text.secondary">Pending</Typography><Typography variant="h4" fontWeight={700}>{summary.pending}</Typography></CardContent></Card></Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}><Card><CardContent><Typography variant="body2" color="text.secondary">Overdue</Typography><Typography variant="h4" fontWeight={700}>{summary.overdue}</Typography></CardContent></Card></Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}><Card><CardContent><Typography variant="body2" color="text.secondary">Reminders</Typography><Typography variant="h4" fontWeight={700}>{summary.reminders}</Typography></CardContent></Card></Grid>
      </Grid>

      <Grid container spacing={3}>
        <Grid size={{ xs: 12, md: 8 }}>
          <Card sx={{ mb: 3 }}>
            <CardContent>
              <Typography variant="h6" gutterBottom>Payment channels</Typography>
              <Grid container spacing={2}>
                {channelCards.map((channel) => (
                  <Grid key={channel.title} size={{ xs: 12, md: 4 }}>
                    <Card variant="outlined" sx={{ height: '100%' }}>
                      <CardContent>
                        <Stack direction="row" justifyContent="space-between" alignItems="center" mb={1}>
                          <Typography fontWeight={700}>{channel.title}</Typography>
                          <Box sx={{ color: channel.tone }}>{channel.icon}</Box>
                        </Stack>
                        <Typography variant="h5" fontWeight={700}>{channel.amount}</Typography>
                        <Typography variant="body2" color="text.secondary">{channel.description}</Typography>
                      </CardContent>
                    </Card>
                  </Grid>
                ))}
              </Grid>
            </CardContent>
          </Card>

          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>Parent payment ledger</Typography>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableCell>Parent</TableCell>
                    <TableCell>Student</TableCell>
                    <TableCell>School fee</TableCell>
                    <TableCell>Bus fee</TableCell>
                    <TableCell>Channel</TableCell>
                    <TableCell>Due date</TableCell>
                    <TableCell>Status</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {parentPayments.map((payment) => (
                    <TableRow key={payment.parent}>
                      <TableCell>{payment.parent}</TableCell>
                      <TableCell>{payment.student}</TableCell>
                      <TableCell>{payment.schoolFee}</TableCell>
                      <TableCell>{payment.busFee}</TableCell>
                      <TableCell>{payment.channel}</TableCell>
                      <TableCell>{payment.dueDate}</TableCell>
                      <TableCell>
                        <Chip
                          label={payment.status}
                          color={payment.status === 'Paid' ? 'success' : payment.status === 'Overdue' ? 'error' : 'warning'}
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
              <Typography variant="h6" gutterBottom>Reminder campaign</Typography>
              <Stack spacing={2}>
                <FormControlLabel control={<Switch checked={remindersEnabled} onChange={(_, checked) => setRemindersEnabled(checked)} />} label="Enable payment reminders" />
                <TextField label="Reminder subject" defaultValue="School fee and bus fee due reminder" fullWidth />
                <TextField label="Reminder message" defaultValue="Please settle outstanding school and bus fees using your preferred payment channel." multiline minRows={4} fullWidth />
                <Stack direction="row" spacing={1} flexWrap="wrap">
                  <FormControlLabel control={<Switch checked={smsEnabled} onChange={(_, checked) => setSmsEnabled(checked)} />} label="SMS" />
                  <FormControlLabel control={<Switch checked={whatsappEnabled} onChange={(_, checked) => setWhatsappEnabled(checked)} />} label="WhatsApp" />
                  <FormControlLabel control={<Switch checked={emailEnabled} onChange={(_, checked) => setEmailEnabled(checked)} />} label="Email" />
                </Stack>
                <Button variant="contained" onClick={sendReminder}>Queue reminders</Button>
              </Stack>
            </CardContent>
          </Card>

          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>Collection rules</Typography>
              <Stack spacing={1.25}>
                <Chip label={`Auto reminders ${remindersEnabled ? 'enabled' : 'disabled'}`} color={remindersEnabled ? 'primary' : 'default'} />
                <Chip label={`SMS ${smsEnabled ? 'enabled' : 'disabled'}`} color={smsEnabled ? 'success' : 'default'} />
                <Chip label={`WhatsApp ${whatsappEnabled ? 'enabled' : 'disabled'}`} color={whatsappEnabled ? 'success' : 'default'} />
                <Chip label={`Email ${emailEnabled ? 'enabled' : 'disabled'}`} color={emailEnabled ? 'info' : 'default'} />
                <Typography variant="body2" color="text.secondary">Fees can be tracked by school fee, bus fee, or bundled family balance.</Typography>
              </Stack>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Box>
  );
};
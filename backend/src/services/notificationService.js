// backend/src/services/notificationService.js
const admin = require('firebase-admin');
const axios = require('axios');
const Queue = require('bull');
const redisClient = require('../config/redis');
const User = require('../models/User');
const logger = require('../utils/logger');

// Initialize Firebase
admin.initializeApp({
  credential: admin.credential.cert({
    projectId: process.env.FIREBASE_PROJECT_ID,
    privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n'),
    clientEmail: process.env.FIREBASE_CLIENT_EMAIL
  })
});

// Notification queue
const notificationQueue = new Queue('notifications', {
  redis: { host: process.env.REDIS_HOST, port: process.env.REDIS_PORT }
});

class NotificationService {
  constructor() {
    this.setupQueueProcessors();
  }

  setupQueueProcessors() {
    notificationQueue.process('send-push', this.sendPushNotification.bind(this));
    notificationQueue.process('send-sms', this.sendSMS.bind(this));
    notificationQueue.process('send-email', this.sendEmail.bind(this));
    notificationQueue.process('send-emergency', this.sendEmergencyAlert.bind(this));
  }

  // Send notification to user
  async sendToUser(userId, notification) {
    try {
      const user = await User.findById(userId);
      if (!user) return;

      const { title, body, data, type, priority = 'normal' } = notification;

      // Save to database
      const savedNotification = await this.saveToDatabase(userId, {
        title,
        body,
        data,
        type,
        priority
      });

      // Send based on user preferences
      if (user.preferences?.notifications?.push) {
        await notificationQueue.add('send-push', {
          userId,
          title,
          body,
          data,
          deviceTokens: user.deviceTokens
        });
      }

      if (user.preferences?.notifications?.sms && user.phone) {
        await notificationQueue.add('send-sms', {
          phone: user.phone,
          message: this.formatSMSMessage(title, body)
        });
      }

      if (user.preferences?.notifications?.email && user.email) {
        await notificationQueue.add('send-email', {
          email: user.email,
          subject: title,
          body: this.formatEmailBody(body, data)
        });
      }

      // Emit via socket if user online
      const io = require('../socket').getIO();
      io.to(`user-${userId}`).emit('notification', savedNotification);

      return savedNotification;
    } catch (error) {
      logger.error('Send notification error:', error);
      throw error;
    }
  }

  // Send push notification
  async sendPushNotification(job) {
    const { userId, title, body, data, deviceTokens } = job.data;

    if (!deviceTokens?.length) return;

    const message = {
      notification: { title, body },
      data: this.prepareData(data),
      android: {
        priority: 'high',
        notification: {
          sound: 'default',
          clickAction: 'FLUTTER_NOTIFICATION_CLICK'
        }
      },
      apns: {
        payload: {
          aps: {
            sound: 'default',
            badge: 1
          }
        }
      }
    };

    try {
      const response = await admin.messaging().sendEachForMulticast({
        tokens: deviceTokens,
        ...message
      });

      // Handle failed tokens
      if (response.failureCount > 0) {
        const failedTokens = [];
        response.responses.forEach((resp, idx) => {
          if (!resp.success) {
            failedTokens.push(deviceTokens[idx]);
          }
        });

        // Remove invalid tokens
        if (failedTokens.length > 0) {
          await User.findByIdAndUpdate(userId, {
            $pull: { deviceTokens: { $in: failedTokens } }
          });
        }
      }

      logger.info(`Push notification sent to ${userId}: ${response.successCount} succeeded`);
      return response;
    } catch (error) {
      logger.error('Push notification error:', error);
      throw error;
    }
  }

  // Send SMS via Africa's Talking
  async sendSMS(job) {
    const { phone, message } = job.data;

    // Format Ethiopian phone numbers
    const formattedPhone = this.formatEthiopianPhone(phone);

    try {
      // Using Africa's Talking API
      const response = await axios.post(
        'https://api.africastalking.com/version1/messaging',
        new URLSearchParams({
          username: process.env.AFRICASTALKING_USERNAME,
          to: formattedPhone,
          message: message,
          from: 'SCHOOLBUS' // Your short code
        }),
        {
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
            'apiKey': process.env.AFRICASTALKING_API_KEY
          }
        }
      );

      logger.info(`SMS sent to ${formattedPhone}`);
      return response.data;
    } catch (error) {
      logger.error('SMS sending error:', error);
      
      // Fallback to Ethio Telecom SMS gateway
      await this.sendSMSViaEthioTelecom(phone, message);
    }
  }

  // Format Ethiopian phone number
  formatEthiopianPhone(phone) {
    // Remove any non-digit characters
    let cleaned = phone.replace(/\D/g, '');
    
    // Convert to international format
    if (cleaned.startsWith('0')) {
      cleaned = '251' + cleaned.substring(1);
    } else if (!cleaned.startsWith('251')) {
      cleaned = '251' + cleaned;
    }
    
    return cleaned;
  }

  // Send email via SendGrid
  async sendEmail(job) {
    const { email, subject, body } = job.data;

    try {
      const response = await axios.post(
        'https://api.sendgrid.com/v3/mail/send',
        {
          personalizations: [{ to: [{ email }] }],
          from: { email: process.env.FROM_EMAIL, name: 'School Bus Tracker' },
          subject,
          content: [{ type: 'text/html', value: body }]
        },
        {
          headers: {
            'Authorization': `Bearer ${process.env.SENDGRID_API_KEY}`,
            'Content-Type': 'application/json'
          }
        }
      );

      logger.info(`Email sent to ${email}`);
      return response.data;
    } catch (error) {
      logger.error('Email sending error:', error);
      throw error;
    }
  }

  // Send emergency alert (high priority)
  async sendEmergencyAlert(job) {
    const { userId, emergency } = job.data;

    const user = await User.findById(userId);
    if (!user) return;

    // High priority push notification
    await admin.messaging().send({
      token: user.deviceTokens[0],
      notification: {
        title: '🚨 EMERGENCY ALERT',
        body: emergency.description
      },
      data: {
        type: 'emergency',
        emergencyType: emergency.type,
        busNumber: emergency.busNumber,
        location: JSON.stringify(emergency.location),
        timestamp: new Date().toISOString(),
        priority: 'high'
      },
      android: { priority: 'high' },
      apns: { 
        payload: { 
          aps: { 
            sound: 'alert.caf',
            badge: 1,
            'content-available': 1
          }
        }
      }
    });

    // Send SMS to emergency contacts
    if (user.phone) {
      await this.sendSMS({
        data: {
          phone: user.phone,
          message: `🚨 EMERGENCY: ${emergency.description} on bus ${emergency.busNumber}. Please check the app for details.`
        }
      });
    }

    // Make emergency call via Twilio (optional)
    if (process.env.TWILIO_ENABLED === 'true') {
      await this.makeEmergencyCall(user.phone, emergency);
    }
  }

  // Send bulk notification to multiple users
  async sendBulkNotification(userIds, notification) {
    const promises = userIds.map(userId => 
      notificationQueue.add('send-push', {
        userId,
        ...notification
      })
    );

    await Promise.all(promises);
    logger.info(`Bulk notification sent to ${userIds.length} users`);
  }

  // Save notification to database
  async saveToDatabase(userId, notification) {
    const Notification = require('../models/Notification');
    
    const saved = await Notification.create({
      userId,
      title: notification.title,
      body: notification.body,
      data: notification.data,
      type: notification.type,
      priority: notification.priority,
      read: false,
      createdAt: new Date()
    });

    return saved;
  }

  // Format SMS message
  formatSMSMessage(title, body) {
    const amharicPrefix = title.includes('Amharic') ? 'የትምህርት ቤት አውቶቡስ፡ ' : '';
    return `${amharicPrefix}${title}\n${body}`;
  }

  // Format email body
  formatEmailBody(body, data) {
    return `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #0086AA;">School Bus Tracker - Ethiopia</h2>
        <div style="background-color: #f5f5f5; padding: 20px; border-radius: 10px;">
          <p style="font-size: 16px; line-height: 1.5;">${body}</p>
          ${data ? `<p><strong>Additional Info:</strong> ${JSON.stringify(data)}</p>` : ''}
        </div>
        <p style="color: #666; font-size: 12px; margin-top: 20px;">
          This is an automated message from School Bus Tracker. Please do not reply.
        </p>
      </div>
    `;
  }

  // Prepare data for push notification
  prepareData(data) {
    const prepared = {};
    for (const [key, value] of Object.entries(data || {})) {
      prepared[key] = typeof value === 'object' ? JSON.stringify(value) : String(value);
    }
    return prepared;
  }

  // Fallback SMS via Ethio Telecom
  async sendSMSViaEthioTelecom(phone, message) {
    try {
      // Implement Ethio Telecom SMS gateway
      logger.info(`SMS via Ethio Telecom to ${phone}`);
      // Add actual implementation here
    } catch (error) {
      logger.error('Ethio Telecom SMS error:', error);
    }
  }

  // Make emergency call via Twilio
  async makeEmergencyCall(phone, emergency) {
    try {
      const twilio = require('twilio')(
        process.env.TWILIO_ACCOUNT_SID,
        process.env.TWILIO_AUTH_TOKEN
      );

      await twilio.calls.create({
        url: 'http://demo.twilio.com/docs/voice.xml',
        to: this.formatEthiopianPhone(phone),
        from: process.env.TWILIO_PHONE_NUMBER
      });

      logger.info(`Emergency call initiated to ${phone}`);
    } catch (error) {
      logger.error('Emergency call error:', error);
    }
  }

  // Send bus delay notification
  async sendBusDelayNotification(busId, delayMinutes, reason) {
    const bus = await Bus.findById(busId).populate('assignedRoute');
    if (!bus) return;

    const trip = await Trip.findOne({
      busId,
      status: { $in: ['started', 'in_progress'] }
    }).populate('attendance.studentId');

    if (!trip) return;

    const affectedParents = new Set();
    trip.attendance.forEach(a => {
      if (a.studentId?.parentId) {
        affectedParents.add(a.studentId.parentId.toString());
      }
    });

    const notification = {
      title: delayMinutes > 15 ? '⏰ Bus Significantly Delayed' : '⏱ Bus Slightly Delayed',
      body: `Bus ${bus.busNumber} is delayed by ${delayMinutes} minutes. Reason: ${reason || 'Unknown'}`,
      data: {
        busId: bus._id,
        busNumber: bus.busNumber,
        delayMinutes,
        reason,
        timestamp: new Date()
      },
      type: 'delay',
      priority: delayMinutes > 20 ? 'high' : 'normal'
    };

    await this.sendBulkNotification([...affectedParents], notification);
  }

  // Send child boarding notification
  async sendChildBoardedNotification(parentId, studentName, busNumber) {
    await this.sendToUser(parentId, {
      title: '✅ Child Boarded Bus',
      body: `${studentName} has boarded bus ${busNumber}`,
      data: {
        type: 'boarding',
        studentName,
        busNumber,
        timestamp: new Date()
      },
      type: 'attendance'
    });
  }

  // Send child arrived school notification
  async sendChildArrivedNotification(parentId, studentName) {
    await this.sendToUser(parentId, {
      title: '🏫 Child Arrived at School',
      body: `${studentName} has safely arrived at school`,
      data: {
        type: 'arrival',
        studentName,
        timestamp: new Date()
      },
      type: 'attendance'
    });
  }
}

module.exports = new NotificationService();
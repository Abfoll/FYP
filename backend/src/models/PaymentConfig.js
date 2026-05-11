// backend/src/models/PaymentConfig.js
const mongoose = require('mongoose');

const paymentConfigSchema = new mongoose.Schema({
  schoolId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'School',
    required: true,
    unique: true
  },
  bankTransfer: {
    enabled: { type: Boolean, default: false },
    accountName: String,
    accountNumber: String,
    bankName: String,
    swiftCode: String,
    bankCode: String,
    routing: String
  },
  telebirr: {
    enabled: { type: Boolean, default: false },
    businessId: String,
    apiKey: String, // Should be encrypted in production
    phoneNumber: String,
    shortCode: String,
    merchantName: String
  },
  apollo: {
    enabled: { type: Boolean, default: false },
    apiKey: String, // Should be encrypted in production
    merchantId: String,
    businessName: String,
    webhookUrl: String
  },
  stripe: {
    enabled: { type: Boolean, default: false },
    publicKey: String,
    secretKey: String, // Should be encrypted in production
    accountId: String
  },
  paypal: {
    enabled: { type: Boolean, default: false },
    clientId: String,
    clientSecret: String, // Should be encrypted in production
    mode: { type: String, enum: ['sandbox', 'live'], default: 'sandbox' }
  },
  paymentMethods: [
    {
      type: String,
      enum: ['bank_transfer', 'telebirr', 'apollo', 'stripe', 'paypal'],
      required: true
    }
  ],
  currency: { type: String, default: 'ETB' },
  transactionFeeType: { type: String, enum: ['school_pays', 'parent_pays'], default: 'school_pays' },
  transactionFeePercentage: { type: Number, default: 0, min: 0, max: 100 },
  autoReconciliation: { type: Boolean, default: true },
  autoReminders: {
    enabled: { type: Boolean, default: true },
    daysBefore: { type: Number, default: 3 },
    channels: {
      sms: { type: Boolean, default: true },
      email: { type: Boolean, default: true },
      whatsapp: { type: Boolean, default: false }
    }
  },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
}, { timestamps: true });

// Hash sensitive fields before saving
paymentConfigSchema.pre('save', function (next) {
  this.updatedAt = Date.now();
  // In production, encrypt telebirr.apiKey, apollo.apiKey, stripe.secretKey, paypal.clientSecret
  next();
});

module.exports = mongoose.model('PaymentConfig', paymentConfigSchema);

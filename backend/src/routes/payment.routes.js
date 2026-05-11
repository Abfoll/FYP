// backend/src/routes/payment.routes.js
const express = require('express');
const { protect, authorize } = require('../middleware/auth');
const PaymentConfig = require('../models/PaymentConfig');

const router = express.Router();

// Middleware to ensure school context
router.use(protect, authorize('admin', 'school'));

/**
 * GET /api/payment-config
 * Get payment configuration for the school
 */
router.get('/', async (req, res) => {
  try {
    const schoolId = req.user.schoolId || req.user.id;
    
    let config = await PaymentConfig.findOne({ schoolId });
    
    if (!config) {
      // Create default config if doesn't exist
      config = await PaymentConfig.create({
        schoolId,
        paymentMethods: []
      });
    }
    
    res.json({
      success: true,
      data: config
    });
  } catch (error) {
    console.error('Error fetching payment config:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch payment configuration'
    });
  }
});

/**
 * PUT /api/payment-config
 * Update payment configuration
 */
router.put('/', async (req, res) => {
  try {
    const schoolId = req.user.schoolId || req.user.id;
    const updateData = req.body;

    // Validate required fields
    if (updateData.paymentMethods && !Array.isArray(updateData.paymentMethods)) {
      return res.status(400).json({
        success: false,
        message: 'Payment methods must be an array'
      });
    }

    let config = await PaymentConfig.findOneAndUpdate(
      { schoolId },
      { ...updateData, updatedAt: new Date() },
      { new: true, upsert: true, runValidators: true }
    );

    res.json({
      success: true,
      message: 'Payment configuration updated successfully',
      data: config
    });
  } catch (error) {
    console.error('Error updating payment config:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update payment configuration',
      error: error.message
    });
  }
});

/**
 * PATCH /api/payment-config/enable-method
 * Enable a specific payment method
 */
router.patch('/enable-method', async (req, res) => {
  try {
    const schoolId = req.user.schoolId || req.user.id;
    const { method } = req.body;

    if (!method) {
      return res.status(400).json({
        success: false,
        message: 'Payment method is required'
      });
    }

    const validMethods = ['bank_transfer', 'telebirr', 'apollo', 'stripe', 'paypal'];
    if (!validMethods.includes(method)) {
      return res.status(400).json({
        success: false,
        message: `Invalid payment method. Valid methods: ${validMethods.join(', ')}`
      });
    }

    let config = await PaymentConfig.findOne({ schoolId });
    
    if (!config) {
      config = await PaymentConfig.create({ schoolId, paymentMethods: [method] });
    } else {
      if (!config.paymentMethods.includes(method)) {
        config.paymentMethods.push(method);
      }
      
      // Enable the specific method
      if (method === 'bank_transfer') config.bankTransfer.enabled = true;
      if (method === 'telebirr') config.telebirr.enabled = true;
      if (method === 'apollo') config.apollo.enabled = true;
      if (method === 'stripe') config.stripe.enabled = true;
      if (method === 'paypal') config.paypal.enabled = true;
      
      await config.save();
    }

    res.json({
      success: true,
      message: `Payment method ${method} enabled`,
      data: config
    });
  } catch (error) {
    console.error('Error enabling payment method:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to enable payment method',
      error: error.message
    });
  }
});

/**
 * PATCH /api/payment-config/disable-method
 * Disable a specific payment method
 */
router.patch('/disable-method', async (req, res) => {
  try {
    const schoolId = req.user.schoolId || req.user.id;
    const { method } = req.body;

    if (!method) {
      return res.status(400).json({
        success: false,
        message: 'Payment method is required'
      });
    }

    let config = await PaymentConfig.findOne({ schoolId });
    
    if (!config) {
      return res.status(404).json({
        success: false,
        message: 'Payment configuration not found'
      });
    }

    // Disable the specific method
    if (method === 'bank_transfer') config.bankTransfer.enabled = false;
    if (method === 'telebirr') config.telebirr.enabled = false;
    if (method === 'apollo') config.apollo.enabled = false;
    if (method === 'stripe') config.stripe.enabled = false;
    if (method === 'paypal') config.paypal.enabled = false;

    config.paymentMethods = config.paymentMethods.filter(m => m !== method);
    await config.save();

    res.json({
      success: true,
      message: `Payment method ${method} disabled`,
      data: config
    });
  } catch (error) {
    console.error('Error disabling payment method:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to disable payment method',
      error: error.message
    });
  }
});

/**
 * GET /api/payment-config/methods
 * Get enabled payment methods only
 */
router.get('/methods', async (req, res) => {
  try {
    const schoolId = req.user.schoolId || req.user.id;
    
    const config = await PaymentConfig.findOne({ schoolId });
    
    if (!config) {
      return res.json({
        success: true,
        data: {
          enabledMethods: [],
          methods: []
        }
      });
    }

    const methods = config.paymentMethods.map(method => ({
      name: method,
      enabled: true,
      config: config[method === 'bank_transfer' ? 'bankTransfer' : 
                     method === 'telebirr' ? 'telebirr' : 
                     method === 'apollo' ? 'apollo' :
                     method === 'stripe' ? 'stripe' : 'paypal'] || {}
    }));

    res.json({
      success: true,
      data: {
        enabledMethods: config.paymentMethods,
        methods: methods
      }
    });
  } catch (error) {
    console.error('Error fetching payment methods:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch payment methods'
    });
  }
});

module.exports = router;

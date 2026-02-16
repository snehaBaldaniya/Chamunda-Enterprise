const express = require('express');
const { getCustomerPrices, getProductPrices, upsertCustomerProductPrice, deleteCustomerProductPrice } = require('../controllers/customerProductPrice.controller');
const { authenticate, authorize } = require('../middleware/auth.middleware');

const router = express.Router();

// All routes require authentication
router.use(authenticate);

// All routes require OWNER role (pricing configuration is owner-only)
router.use(authorize('OWNER'));

// Get all custom prices for a customer
router.get('/customer/:customerId', getCustomerPrices);

// Get all custom prices for a product
router.get('/product/:productId', getProductPrices);

// Upsert (create or update) custom price
router.post('/', upsertCustomerProductPrice);

// Delete custom price
router.delete('/:id', deleteCustomerProductPrice);

module.exports = router;

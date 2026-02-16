const express = require('express');
const {
  getAllCustomers,
  getCustomerById,
  createCustomer,
  updateCustomer,
  deleteCustomer,
  updateCustomerPositions,
  normalizeCustomerPositions
} = require('../controllers/customer.controller');
const {
  createCustomerSchema,
  updateCustomerSchema,
  validateCustomer
} = require('../validators/customer.validator');
const { authenticate } = require('../middleware/auth.middleware');

const router = express.Router();

// Apply authentication to all routes
router.use(authenticate);

// Routes
router.get('/', getAllCustomers);
router.get('/:id', getCustomerById);
router.post('/', validateCustomer(createCustomerSchema), createCustomer);
router.put('/:id', validateCustomer(updateCustomerSchema), updateCustomer);
router.delete('/:id', deleteCustomer);
router.post('/positions/update', updateCustomerPositions);
router.post('/positions/normalize', normalizeCustomerPositions);

module.exports = router;


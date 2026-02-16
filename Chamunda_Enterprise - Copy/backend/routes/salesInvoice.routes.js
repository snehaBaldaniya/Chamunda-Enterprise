const express = require('express');
const {
  getNextInvoiceNumberApi,
  getStats,
  listInvoices,
  getInvoiceById,
  createInvoice,
  updateInvoice,
  finalizeInvoice,
  recordPayment,
  deleteInvoice
} = require('../controllers/salesInvoice.controller');
const { authenticate, authorize } = require('../middleware/auth.middleware');

const router = express.Router();

router.use(authenticate);

// Block EMPLOYEE role - only OWNER and ACCOUNTANT can access
router.use((req, res, next) => {
  if (req.user.role === 'EMPLOYEE') {
    return res.status(403).json({ message: 'Forbidden: Employees cannot access sales invoices' });
  }
  next();
});

router.get('/next-number', getNextInvoiceNumberApi);
router.get('/stats', getStats);
router.get('/', listInvoices);
router.get('/:id', getInvoiceById);
router.post('/', createInvoice);
router.put('/:id', updateInvoice);
router.post('/:id/finalize', finalizeInvoice);
router.post('/:id/payment', recordPayment);
router.delete('/:id', authorize('OWNER'), deleteInvoice);

module.exports = router;

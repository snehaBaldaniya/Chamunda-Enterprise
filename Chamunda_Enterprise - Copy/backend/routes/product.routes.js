const express = require('express');
const {
  getAllProducts,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct
} = require('../controllers/product.controller');
const {
  createProductSchema,
  updateProductSchema,
  validateProduct
} = require('../validators/product.validator');
const { authenticate } = require('../middleware/auth.middleware');

const router = express.Router();

// Apply authentication to all routes
router.use(authenticate);

// Routes
router.get('/', getAllProducts);
router.get('/:id', getProductById);
router.post('/', validateProduct(createProductSchema), createProduct);
router.put('/:id', validateProduct(updateProductSchema), updateProduct);
router.delete('/:id', deleteProduct);

module.exports = router;


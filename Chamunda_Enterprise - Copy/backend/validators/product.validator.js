const { z } = require('zod');

const createProductSchema = z.object({
  name: z.string().min(1, 'Product name is required').max(255, 'Product name is too long'),
  qtyUnit: z.union([
    z.number().int().positive('Quantity unit must be a positive integer'),
    z.string().refine((val) => !isNaN(parseInt(val)) && parseInt(val) > 0, {
      message: 'Quantity unit must be a positive integer'
    })
  ]).transform((val) => typeof val === 'string' ? parseInt(val) : val),
  pricePerUnit: z.union([
    z.number().positive('Price per unit must be a positive number'),
    z.string().refine((val) => !isNaN(parseFloat(val)) && parseFloat(val) > 0, {
      message: 'Price per unit must be a positive number'
    })
  ]).transform((val) => typeof val === 'string' ? parseFloat(val) : val),
  retailPrice: z.union([
    z.number().positive('Retail price must be a positive number'),
    z.string().refine((val) => val === '' || (!isNaN(parseFloat(val)) && parseFloat(val) > 0), {
      message: 'Retail price must be a positive number'
    })
  ]).transform((val) => val === '' ? null : (typeof val === 'string' ? parseFloat(val) : val)).optional().nullable(),
  wholesalePrice: z.union([
    z.number().positive('Wholesale price must be a positive number'),
    z.string().refine((val) => val === '' || (!isNaN(parseFloat(val)) && parseFloat(val) > 0), {
      message: 'Wholesale price must be a positive number'
    })
  ]).transform((val) => val === '' ? null : (typeof val === 'string' ? parseFloat(val) : val)).optional().nullable(),
  hsn: z.string().max(20).optional().nullable()
});

const updateProductSchema = z.object({
  name: z.string().min(1, 'Product name is required').max(255, 'Product name is too long').optional(),
  qtyUnit: z.union([
    z.number().int().positive('Quantity unit must be a positive integer'),
    z.string().refine((val) => !isNaN(parseInt(val)) && parseInt(val) > 0, {
      message: 'Quantity unit must be a positive integer'
    })
  ]).transform((val) => typeof val === 'string' ? parseInt(val) : val).optional(),
  pricePerUnit: z.union([
    z.number().positive('Price per unit must be a positive number'),
    z.string().refine((val) => !isNaN(parseFloat(val)) && parseFloat(val) > 0, {
      message: 'Price per unit must be a positive number'
    })
  ]).transform((val) => typeof val === 'string' ? parseFloat(val) : val).optional(),
  retailPrice: z.union([
    z.number().positive('Retail price must be a positive number'),
    z.string().refine((val) => val === '' || (!isNaN(parseFloat(val)) && parseFloat(val) > 0), {
      message: 'Retail price must be a positive number'
    })
  ]).transform((val) => val === '' ? null : (typeof val === 'string' ? parseFloat(val) : val)).optional().nullable(),
  wholesalePrice: z.union([
    z.number().positive('Wholesale price must be a positive number'),
    z.string().refine((val) => val === '' || (!isNaN(parseFloat(val)) && parseFloat(val) > 0), {
      message: 'Wholesale price must be a positive number'
    })
  ]).transform((val) => val === '' ? null : (typeof val === 'string' ? parseFloat(val) : val)).optional().nullable(),
  hsn: z.string().max(20).optional().nullable()
});

const validateProduct = (schema) => {
  return (req, res, next) => {
    try {
      const validated = schema.parse(req.body);
      req.body = validated;
      next();
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({
          message: 'Validation error',
          errors: error.errors.map(err => ({
            field: err.path.join('.'),
            message: err.message
          }))
        });
      }
      next(error);
    }
  };
};

module.exports = {
  createProductSchema,
  updateProductSchema,
  validateProduct
};


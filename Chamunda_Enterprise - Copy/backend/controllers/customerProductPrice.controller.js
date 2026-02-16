const prisma = require('../utils/prisma');
const { logAudit } = require('../utils/auditLogger');

// Get all custom prices for a customer
const getCustomerPrices = async (req, res) => {
  try {
    const { customerId } = req.params;
    const customerIdNum = parseInt(customerId);

    if (isNaN(customerIdNum)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid customer ID'
      });
    }

    const prices = await prisma.customerProductPrice.findMany({
      where: { customerId: customerIdNum },
      include: {
        product: {
          select: {
            id: true,
            name: true,
            qtyUnit: true,
            retailPrice: true,
            wholesalePrice: true,
            pricePerUnit: true
          }
        }
      },
      orderBy: {
        product: {
          name: 'asc'
        }
      }
    });

    res.json({
      success: true,
      data: prices.map(p => ({
        id: p.id,
        customerId: p.customerId,
        productId: p.productId,
        pricePerUnit: parseFloat(p.pricePerUnit),
        createdAt: p.createdAt,
        updatedAt: p.updatedAt,
        product: p.product ? {
          ...p.product,
          retailPrice: p.product.retailPrice ? parseFloat(p.product.retailPrice) : null,
          wholesalePrice: p.product.wholesalePrice ? parseFloat(p.product.wholesalePrice) : null,
          pricePerUnit: parseFloat(p.product.pricePerUnit)
        } : null
      }))
    });
  } catch (error) {
    console.error('Get customer prices error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch customer prices',
      error: error.message
    });
  }
};

// Get all custom prices for a product
const getProductPrices = async (req, res) => {
  try {
    const { productId } = req.params;
    const productIdNum = parseInt(productId);

    if (isNaN(productIdNum)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid product ID'
      });
    }

    const prices = await prisma.customerProductPrice.findMany({
      where: { productId: productIdNum },
      include: {
        customer: {
          select: {
            id: true,
            name: true,
            entityName: true,
            phoneNumber: true,
            pricingType: true
          }
        }
      },
      orderBy: {
        customer: {
          name: 'asc'
        }
      }
    });

    res.json({
      success: true,
      data: prices.map(p => ({
        id: p.id,
        customerId: p.customerId,
        productId: p.productId,
        pricePerUnit: parseFloat(p.pricePerUnit),
        createdAt: p.createdAt,
        updatedAt: p.updatedAt,
        customer: p.customer
      }))
    });
  } catch (error) {
    console.error('Get product prices error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch product prices',
      error: error.message
    });
  }
};

// Upsert custom price (create or update)
const upsertCustomerProductPrice = async (req, res) => {
  try {
    const { customerId, productId, pricePerUnit } = req.body;
    const userId = req.user.id;
    const userName = req.user.name;
    const userEmail = req.user.email;

    // Validate customer has CUSTOM pricing type
    const customer = await prisma.customer.findUnique({
      where: { id: parseInt(customerId) },
      select: { pricingType: true, name: true, entityName: true }
    });

    if (!customer) {
      return res.status(404).json({
        success: false,
        message: 'Customer not found'
      });
    }

    if (customer.pricingType !== 'CUSTOM') {
      return res.status(400).json({
        success: false,
        message: `Customer pricing type is ${customer.pricingType}, not CUSTOM. Cannot set custom prices.`
      });
    }

    // Validate product exists
    const product = await prisma.product.findUnique({
      where: { id: parseInt(productId) },
      select: { id: true, name: true }
    });

    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found'
      });
    }

    // Validate price
    const price = parseFloat(pricePerUnit);
    if (isNaN(price) || price < 0) {
      return res.status(400).json({
        success: false,
        message: 'Invalid price. Must be a positive number.'
      });
    }

    // Check if price already exists
    const existingPrice = await prisma.customerProductPrice.findUnique({
      where: {
        customerId_productId: {
          customerId: parseInt(customerId),
          productId: parseInt(productId)
        }
      }
    });

    const oldData = existingPrice ? JSON.stringify(existingPrice) : null;

    // Upsert price
    const priceRecord = await prisma.customerProductPrice.upsert({
      where: {
        customerId_productId: {
          customerId: parseInt(customerId),
          productId: parseInt(productId)
        }
      },
      update: {
        pricePerUnit: price,
        updatedAt: new Date()
      },
      create: {
        customerId: parseInt(customerId),
        productId: parseInt(productId),
        pricePerUnit: price
      }
    });

    const newData = JSON.stringify(priceRecord);

    // Log audit
    await logAudit({
      action: existingPrice ? 'UPDATE' : 'CREATE',
      entityType: 'PRODUCT',
      entityId: parseInt(productId),
      userId,
      userName,
      userEmail,
      oldData,
      newData,
      description: `${existingPrice ? 'Updated' : 'Created'} custom price for customer "${customer.entityName || customer.name}" and product "${product.name}": ₹${price}`
    });

    res.json({
      success: true,
      message: existingPrice ? 'Custom price updated successfully' : 'Custom price created successfully',
      data: {
        id: priceRecord.id,
        customerId: priceRecord.customerId,
        productId: priceRecord.productId,
        pricePerUnit: parseFloat(priceRecord.pricePerUnit),
        createdAt: priceRecord.createdAt,
        updatedAt: priceRecord.updatedAt
      }
    });
  } catch (error) {
    console.error('Upsert customer product price error:', error);
    
    if (error.code === 'P2002') {
      return res.status(400).json({
        success: false,
        message: 'Price already exists for this customer-product combination'
      });
    }

    res.status(500).json({
      success: false,
      message: 'Failed to save custom price',
      error: error.message
    });
  }
};

// Delete custom price
const deleteCustomerProductPrice = async (req, res) => {
  try {
    const { id } = req.params;
    const priceId = parseInt(id);
    const userId = req.user.id;
    const userName = req.user.name;
    const userEmail = req.user.email;

    if (isNaN(priceId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid price ID'
      });
    }

    // Fetch price with related data for audit
    const priceRecord = await prisma.customerProductPrice.findUnique({
      where: { id: priceId },
      include: {
        customer: {
          select: { name: true, entityName: true }
        },
        product: {
          select: { name: true }
        }
      }
    });

    if (!priceRecord) {
      return res.status(404).json({
        success: false,
        message: 'Custom price not found'
      });
    }

    const oldData = JSON.stringify(priceRecord);

    // Delete price
    await prisma.customerProductPrice.delete({
      where: { id: priceId }
    });

    // Log audit
    await logAudit({
      action: 'DELETE',
      entityType: 'PRODUCT',
      entityId: priceRecord.productId,
      userId,
      userName,
      userEmail,
      oldData,
      newData: null,
      description: `Deleted custom price for customer "${priceRecord.customer.entityName || priceRecord.customer.name}" and product "${priceRecord.product.name}"`
    });

    res.json({
      success: true,
      message: 'Custom price deleted successfully'
    });
  } catch (error) {
    console.error('Delete customer product price error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete custom price',
      error: error.message
    });
  }
};

module.exports = {
  getCustomerPrices,
  getProductPrices,
  upsertCustomerProductPrice,
  deleteCustomerProductPrice
};

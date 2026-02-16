const prisma = require('../utils/prisma');
const { logAudit } = require('../utils/auditLogger');
const { resolveProductPrice } = require('../utils/priceResolver');

// Create order
const createOrder = async (req, res) => {
  try {
    const { customerId, productId, quantityUnits, orderType, challanId, pricePerUnit: providedPrice } = req.body;

    // Validate challanId if provided
    if (challanId) {
      const challan = await prisma.challan.findUnique({
        where: { id: challanId }
      });

      if (!challan) {
        return res.status(404).json({
          success: false,
          message: 'Challan not found'
        });
      }
    }

    // Resolve price based on customer's pricing type
    // If pricePerUnit is provided (e.g., from frontend), validate it matches resolved price
    // Otherwise, resolve automatically
    const priceResolution = await resolveProductPrice(customerId, productId);
    
    if (priceResolution.error) {
      return res.status(400).json({
        success: false,
        message: priceResolution.error
      });
    }

    const resolvedPrice = priceResolution.price;

    // If price is provided from frontend, validate it matches resolved price
    // This ensures frontend cannot override pricing logic
    if (providedPrice !== undefined) {
      const providedPriceNum = parseFloat(providedPrice);
      if (Math.abs(providedPriceNum - resolvedPrice) > 0.01) {
        return res.status(400).json({
          success: false,
          message: `Price mismatch. Expected ${resolvedPrice} based on customer pricing type, but received ${providedPriceNum}. Price is read-only and automatically resolved.`
        });
      }
    }

    // Fetch customer to get outstandingDue
    const customer = await prisma.customer.findUnique({
      where: { id: customerId }
    });

    if (!customer) {
      return res.status(404).json({
        success: false,
        message: 'Customer not found'
      });
    }

    // Fetch product for validation
    const product = await prisma.product.findUnique({
      where: { id: productId }
    });

    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found'
      });
    }

    // Calculate totalAmount using resolved price
    const pricePerUnit = resolvedPrice;
    const totalAmount = quantityUnits * pricePerUnit;

    // Generate orderGroupId: customerId-date (YYYY-MM-DD)
    const today = new Date();
    const dateStr = today.toISOString().split('T')[0];
    const orderGroupId = `${customerId}-${dateStr}`;

    // Use transaction to ensure data consistency
    const result = await prisma.$transaction(async (tx) => {
    // Create order
      const order = await tx.order.create({
      data: {
        customerId,
        productId,
        quantityUnits,
        pricePerUnit: pricePerUnit,
        totalAmount: totalAmount,
        orderType: orderType || 'daily',
        orderGroupId: orderGroupId,
        status: challanId ? 'COMPLETED' : 'PENDING',
        challanId: challanId || null
      },
      include: {
        product: {
          select: {
            id: true,
            name: true,
            qtyUnit: true,
            pricePerUnit: true
          }
        },
        customer: {
          select: {
            id: true,
            name: true,
            entityName: true,
            phoneNumber: true,
            address: true,
            route: {
              select: {
                id: true,
                name: true
              }
            },
            area: true,
            outstandingDue: true,
            deliveryDays: {
              select: {
                deliveryDay: true
              }
            }
          }
        }
      }
      });

      // Update customer's outstandingDue (add order amount)
      // Get current outstanding due and add the order amount
      const currentCustomer = await tx.customer.findUnique({
        where: { id: customerId },
        select: { outstandingDue: true }
      });
      const currentOutstandingDue = parseFloat(currentCustomer.outstandingDue);
      const newOutstandingDue = currentOutstandingDue + totalAmount;
      
      const updatedCustomer = await tx.customer.update({
        where: { id: customerId },
        data: {
          outstandingDue: newOutstandingDue
        }
      });

      return { order, customer: updatedCustomer };
    });

    res.status(201).json({
      success: true,
      message: 'Order created successfully',
      data: {
        order: {
          id: result.order.id,
          customerId: result.order.customerId,
          productId: result.order.productId,
          quantityUnits: result.order.quantityUnits,
          pricePerUnit: parseFloat(result.order.pricePerUnit),
          totalAmount: parseFloat(result.order.totalAmount),
          orderType: result.order.orderType,
          orderGroupId: result.order.orderGroupId,
          status: result.order.status,
          challanId: result.order.challanId,
          createdAt: result.order.createdAt,
          updatedAt: result.order.updatedAt,
          product: result.order.product,
          customer: {
            id: result.customer.id,
            name: result.customer.name,
            entityName: result.customer.entityName,
            phoneNumber: result.customer.phoneNumber,
            address: result.customer.address,
            outstandingDue: parseFloat(result.customer.outstandingDue),
            deliveryDays: result.customer.deliveryDays
          }
        },
        customerOutstandingDue: parseFloat(result.customer.outstandingDue)
      }
    });
  } catch (error) {
    console.error('Create order error:', error);
    
    // Handle foreign key constraint errors
    if (error.code === 'P2003') {
      return res.status(400).json({
        success: false,
        message: 'Invalid customer or product ID'
      });
    }

    res.status(500).json({
      success: false,
      message: 'Failed to create order',
      error: error.message
    });
  }
};

// Get all orders
const getAllOrders = async (req, res) => {
  try {
    const orders = await prisma.order.findMany({
      include: {
        product: {
          select: {
            id: true,
            name: true,
            qtyUnit: true,
            pricePerUnit: true
          }
        },
        customer: {
          select: {
            id: true,
            name: true,
            entityName: true,
            phoneNumber: true,
            address: true,
            route: {
              select: {
                id: true,
                name: true
              }
            },
            area: true,
            outstandingDue: true,
            deliveryDays: {
              select: {
                deliveryDay: true
              }
            }
          }
        },
        payments: {
          select: {
            id: true,
            amountPaid: true,
            datePaid: true,
            createdAt: true
          },
          orderBy: {
            datePaid: 'desc'
          }
        },
        challan: {
          include: {
            van: {
              select: {
                id: true,
                vanNumber: true,
                driverName: true
              }
            }
          }
        }
      },
      orderBy: {
        createdAt: 'desc'
      }
    });

    // Transform the data to include parsed decimals
    const transformedOrders = orders.map(order => ({
      id: order.id,
      customerId: order.customerId,
      productId: order.productId,
      quantityUnits: order.quantityUnits,
      pricePerUnit: parseFloat(order.pricePerUnit),
      totalAmount: parseFloat(order.totalAmount),
      orderType: order.orderType,
      orderGroupId: order.orderGroupId,
      status: order.status,
      challanId: order.challanId,
      createdAt: order.createdAt,
      updatedAt: order.updatedAt,
      product: order.product ? {
        ...order.product,
        pricePerUnit: parseFloat(order.product.pricePerUnit)
      } : null,
      customer: order.customer ? {
        ...order.customer,
        route: order.customer.route?.name || null,
        outstandingDue: parseFloat(order.customer.outstandingDue),
        deliveryDays: order.customer.deliveryDays || []
      } : null,
      payments: order.payments ? order.payments.map(payment => ({
        id: payment.id,
        amountPaid: parseFloat(payment.amountPaid),
        datePaid: payment.datePaid,
        createdAt: payment.createdAt
      })) : [],
      challan: order.challan ? {
        id: order.challan.id,
        vanId: order.challan.vanId,
        van: order.challan.van
      } : null
    }));

    res.json({
      success: true,
      data: transformedOrders,
      count: transformedOrders.length
    });
  } catch (error) {
    console.error('Get all orders error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch orders',
      error: error.message
    });
  }
};

// Get order by ID
const getOrderById = async (req, res) => {
  try {
    const { id } = req.params;
    const orderId = parseInt(id);

    if (isNaN(orderId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid order ID'
      });
    }

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        product: {
          select: {
            id: true,
            name: true,
            qtyUnit: true,
            pricePerUnit: true
          }
        },
        customer: {
          select: {
            id: true,
            name: true,
            entityName: true,
            phoneNumber: true,
            address: true,
            route: {
              select: {
                id: true,
                name: true
              }
            },
            area: true,
            outstandingDue: true,
            deliveryDays: {
              select: {
                deliveryDay: true
              }
            }
          }
        },
        payments: {
          select: {
            id: true,
            amountPaid: true,
            datePaid: true,
            createdAt: true
          },
          orderBy: {
            datePaid: 'desc'
          }
        }
      }
    });

    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Order not found'
      });
    }

    res.json({
      success: true,
      data: {
        order: {
          id: order.id,
          customerId: order.customerId,
          productId: order.productId,
          quantityUnits: order.quantityUnits,
          pricePerUnit: parseFloat(order.pricePerUnit),
          totalAmount: parseFloat(order.totalAmount),
          orderType: order.orderType,
          challanId: order.challanId,
          createdAt: order.createdAt,
          updatedAt: order.updatedAt,
          product: order.product ? {
            ...order.product,
            pricePerUnit: parseFloat(order.product.pricePerUnit)
          } : null,
          customer: order.customer ? {
            ...order.customer,
            outstandingDue: parseFloat(order.customer.outstandingDue),
            deliveryDays: order.customer.deliveryDays || []
          } : null,
          payments: order.payments.map(payment => ({
            ...payment,
            amountPaid: parseFloat(payment.amountPaid)
          }))
        },
        customerOutstandingDue: parseFloat(order.customer.outstandingDue)
      }
    });
  } catch (error) {
    console.error('Get order by ID error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch order',
      error: error.message
    });
  }
};

// Create special order
const createSpecialOrder = async (req, res) => {
  try {
    const { customerId, productId, quantityUnits, challanId, pricePerUnit: providedPrice } = req.body;

    // Force orderType to "special"
    const orderType = 'special';

    // Validate challanId if provided
    if (challanId) {
      const challan = await prisma.challan.findUnique({
        where: { id: challanId }
      });

      if (!challan) {
        return res.status(404).json({
          success: false,
          message: 'Challan not found'
        });
      }
    }

    // Resolve price based on customer's pricing type
    const priceResolution = await resolveProductPrice(customerId, productId);
    
    if (priceResolution.error) {
      return res.status(400).json({
        success: false,
        message: priceResolution.error
      });
    }

    const resolvedPrice = priceResolution.price;

    // If price is provided from frontend, validate it matches resolved price
    if (providedPrice !== undefined) {
      const providedPriceNum = parseFloat(providedPrice);
      if (Math.abs(providedPriceNum - resolvedPrice) > 0.01) {
        return res.status(400).json({
          success: false,
          message: `Price mismatch. Expected ${resolvedPrice} based on customer pricing type, but received ${providedPriceNum}. Price is read-only and automatically resolved.`
        });
      }
    }

    // Fetch customer to get outstandingDue
    const customer = await prisma.customer.findUnique({
      where: { id: customerId }
    });

    if (!customer) {
      return res.status(404).json({
        success: false,
        message: 'Customer not found'
      });
    }

    // Fetch product for validation
    const product = await prisma.product.findUnique({
      where: { id: productId }
    });

    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found'
      });
    }

    // Calculate totalAmount using resolved price
    const pricePerUnit = resolvedPrice;
    const totalAmount = quantityUnits * pricePerUnit;

    // Generate orderGroupId: customerId-date (YYYY-MM-DD)
    const today = new Date();
    const dateStr = today.toISOString().split('T')[0];
    const orderGroupId = `${customerId}-${dateStr}`;

    // Use transaction to ensure data consistency
    const result = await prisma.$transaction(async (tx) => {
    // Create special order
      const order = await tx.order.create({
      data: {
        customerId,
        productId,
        quantityUnits,
        pricePerUnit: pricePerUnit,
        totalAmount: totalAmount,
        orderType: orderType, // Always "special"
        orderGroupId: orderGroupId,
        status: challanId ? 'COMPLETED' : 'PENDING',
        challanId: challanId || null
      },
      include: {
        product: {
          select: {
            id: true,
            name: true,
            qtyUnit: true,
            pricePerUnit: true
          }
        },
        customer: {
          select: {
            id: true,
            name: true,
            entityName: true,
            phoneNumber: true,
            address: true,
            route: {
              select: {
                id: true,
                name: true
              }
            },
            area: true,
            outstandingDue: true,
            deliveryDays: {
              select: {
                deliveryDay: true
              }
            }
          }
        }
      }
      });

      // Update customer's outstandingDue (add order amount)
      // Get current outstanding due and add the order amount
      const currentCustomer = await tx.customer.findUnique({
        where: { id: customerId },
        select: { outstandingDue: true }
      });
      const currentOutstandingDue = parseFloat(currentCustomer.outstandingDue);
      const newOutstandingDue = currentOutstandingDue + totalAmount;
      
      const updatedCustomer = await tx.customer.update({
        where: { id: customerId },
        data: {
          outstandingDue: newOutstandingDue
        }
      });

      return { order, customer: updatedCustomer };
    });

    res.status(201).json({
      success: true,
      message: 'Special order created successfully',
      data: {
        order: {
          id: result.order.id,
          customerId: result.order.customerId,
          productId: result.order.productId,
          quantityUnits: result.order.quantityUnits,
          pricePerUnit: parseFloat(result.order.pricePerUnit),
          totalAmount: parseFloat(result.order.totalAmount),
          orderType: result.order.orderType, // Will always be "special"
          orderGroupId: result.order.orderGroupId,
          status: result.order.status,
          challanId: result.order.challanId,
          createdAt: result.order.createdAt,
          updatedAt: result.order.updatedAt,
          product: result.order.product,
          customer: {
            id: result.customer.id,
            name: result.customer.name,
            entityName: result.customer.entityName,
            phoneNumber: result.customer.phoneNumber,
            address: result.customer.address,
            outstandingDue: parseFloat(result.customer.outstandingDue),
            deliveryDays: result.customer.deliveryDays
          }
        },
        customerOutstandingDue: parseFloat(result.customer.outstandingDue)
      }
    });
  } catch (error) {
    console.error('Create special order error:', error);
    
    // Handle foreign key constraint errors
    if (error.code === 'P2003') {
      return res.status(400).json({
        success: false,
        message: 'Invalid customer or product ID'
      });
    }

    res.status(500).json({
      success: false,
      message: 'Failed to create special order',
      error: error.message
    });
  }
};

// Update order
const updateOrder = async (req, res) => {
  try {
    const { id } = req.params;
    const orderId = parseInt(id);
    const { productId, quantityUnits, orderType } = req.body;

    if (isNaN(orderId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid order ID'
      });
    }

    // Fetch existing order
    const existingOrder = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        customer: {
          select: {
            id: true,
            outstandingDue: true
          }
        },
        product: {
          select: {
            id: true,
            pricePerUnit: true
          }
        }
      }
    });

    if (!existingOrder) {
      return res.status(404).json({
        success: false,
        message: 'Order not found'
      });
    }

    // Check if order is completed (has challan)
    if (existingOrder.status === 'COMPLETED') {
      return res.status(400).json({
        success: false,
        message: 'Cannot edit completed order. Order has been assigned to a challan.'
      });
    }

    // Price is read-only - use the snapshot price from existing order
    // Only quantity can be changed, which recalculates totalAmount using original pricePerUnit
    const pricePerUnit = parseFloat(existingOrder.pricePerUnit); // Use snapshot price
    
    // If productId is being changed, resolve new price but still use snapshot for existing order
    // Actually, changing product should create a new order or we keep the old price
    // For now, we'll allow product change but use resolved price for new product
    let resolvedPrice = pricePerUnit;
    if (productId && parseInt(productId) !== existingOrder.productId) {
      const newProduct = await prisma.product.findUnique({
        where: { id: parseInt(productId) }
      });
      if (!newProduct) {
        return res.status(404).json({
          success: false,
          message: 'Product not found'
        });
      }
      // Resolve price for new product
      const priceResolution = await resolveProductPrice(existingOrder.customerId, parseInt(productId));
      if (priceResolution.error) {
        return res.status(400).json({
          success: false,
          message: priceResolution.error
        });
      }
      resolvedPrice = priceResolution.price;
    }

    const newQuantityUnits = quantityUnits !== undefined ? parseInt(quantityUnits) : existingOrder.quantityUnits;
    // Use resolved price (either original snapshot or newly resolved if product changed)
    const newTotalAmount = newQuantityUnits * resolvedPrice;
    const oldTotalAmount = parseFloat(existingOrder.totalAmount);
    const amountDifference = newTotalAmount - oldTotalAmount;

    // Use transaction to ensure data consistency
    const result = await prisma.$transaction(async (tx) => {
      // Update order
      const order = await tx.order.update({
        where: { id: orderId },
        data: {
          productId: productId ? parseInt(productId) : existingOrder.productId,
          quantityUnits: newQuantityUnits,
          pricePerUnit: resolvedPrice, // Use resolved price (snapshot or newly resolved)
          totalAmount: newTotalAmount,
          orderType: orderType || existingOrder.orderType
        },
        include: {
          product: {
            select: {
              id: true,
              name: true,
              qtyUnit: true,
              pricePerUnit: true
            }
          },
          customer: {
            select: {
              id: true,
              name: true,
              entityName: true,
              phoneNumber: true,
              address: true,
              outstandingDue: true,
              deliveryDays: {
                select: {
                  deliveryDay: true
                }
              }
            }
          }
        }
      });

      // Update customer's outstandingDue (adjust by difference)
      const currentOutstandingDue = parseFloat(existingOrder.customer.outstandingDue);
      const newOutstandingDue = currentOutstandingDue + amountDifference;

      const updatedCustomer = await tx.customer.update({
        where: { id: existingOrder.customerId },
        data: {
          outstandingDue: Math.max(0, newOutstandingDue)
        }
      });

      return { order, customer: updatedCustomer };
    });

    // Log audit - get old order data before update
    const oldOrderData = {
      ...existingOrder,
      product: existingOrder.product,
      customer: existingOrder.customer
    };
    await logAudit({
      action: 'UPDATE',
      entityType: 'ORDER',
      entityId: orderId,
      user: req.user,
      oldData: oldOrderData,
      newData: result.order,
      description: `Order #${orderId} updated`
    });

    res.json({
      success: true,
      message: 'Order updated successfully',
      data: {
        order: {
          id: result.order.id,
          customerId: result.order.customerId,
          productId: result.order.productId,
          quantityUnits: result.order.quantityUnits,
          pricePerUnit: parseFloat(result.order.pricePerUnit),
          totalAmount: parseFloat(result.order.totalAmount),
          orderType: result.order.orderType,
          status: result.order.status,
          challanId: result.order.challanId,
          createdAt: result.order.createdAt,
          updatedAt: result.order.updatedAt,
          product: result.order.product ? {
            ...result.order.product,
            pricePerUnit: parseFloat(result.order.product.pricePerUnit)
          } : null,
          customer: result.order.customer ? {
            ...result.order.customer,
            outstandingDue: parseFloat(result.order.customer.outstandingDue),
            deliveryDays: result.order.customer.deliveryDays || []
          } : null
        },
        customerOutstandingDue: parseFloat(result.customer.outstandingDue)
      }
    });
  } catch (error) {
    console.error('Update order error:', error);
    
    // Handle foreign key constraint errors
    if (error.code === 'P2003') {
      return res.status(400).json({
        success: false,
        message: 'Invalid customer or product ID'
      });
    }

    res.status(500).json({
      success: false,
      message: 'Failed to update order',
      error: error.message
    });
  }
};

// Delete order
const deleteOrder = async (req, res) => {
  try {
    const { id } = req.params;
    const orderId = parseInt(id);

    if (isNaN(orderId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid order ID'
      });
    }

    // Check if order exists - get full data for audit log
    const existingOrder = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        customer: {
          select: {
            id: true,
            name: true,
            entityName: true,
            outstandingDue: true
          }
        },
        product: {
          select: {
            id: true,
            name: true,
            pricePerUnit: true
          }
        },
        payments: true
      }
    });

    if (!existingOrder) {
      return res.status(404).json({
        success: false,
        message: 'Order not found'
      });
    }

    // Check if order is completed (has challan)
    if (existingOrder.status === 'COMPLETED') {
      return res.status(400).json({
        success: false,
        message: 'Cannot delete completed order. Order has been assigned to a challan.'
      });
    }

    // Use transaction to ensure data consistency
    await prisma.$transaction(async (tx) => {
      // Calculate total payments made for this order
      const totalPayments = existingOrder.payments.reduce((sum, p) => sum + parseFloat(p.amountPaid), 0);
      const orderAmount = parseFloat(existingOrder.totalAmount);
      
      // Adjust customer's outstanding due (subtract order amount, add back payments)
      const currentOutstandingDue = parseFloat(existingOrder.customer.outstandingDue);
      const newOutstandingDue = Math.max(0, currentOutstandingDue - orderAmount + totalPayments);

      // Update customer's outstanding due
      await tx.customer.update({
        where: { id: existingOrder.customerId },
        data: {
          outstandingDue: newOutstandingDue
        }
      });

      // Delete order (payments will be deleted automatically due to cascade)
      await tx.order.delete({
        where: { id: orderId }
      });
    });

    // Log audit
    await logAudit({
      action: 'DELETE',
      entityType: 'ORDER',
      entityId: orderId,
      user: req.user,
      oldData: existingOrder,
      description: `Order #${orderId} deleted`
    });

    res.json({
      success: true,
      message: 'Order deleted successfully'
    });
  } catch (error) {
    console.error('Delete order error:', error);
    
    res.status(500).json({
      success: false,
      message: 'Failed to delete order',
      error: error.message
    });
  }
};

// Resolve price for a customer-product combination (for frontend preview)
const resolvePrice = async (req, res) => {
  try {
    const { customerId, productId } = req.query;
    
    if (!customerId || !productId) {
      return res.status(400).json({
        success: false,
        message: 'customerId and productId are required'
      });
    }

    const priceResolution = await resolveProductPrice(parseInt(customerId), parseInt(productId));
    
    if (priceResolution.error) {
      return res.status(400).json({
        success: false,
        message: priceResolution.error,
        price: null
      });
    }

    res.json({
      success: true,
      price: priceResolution.price
    });
  } catch (error) {
    console.error('Resolve price error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to resolve price',
      error: error.message
    });
  }
};

module.exports = {
  createOrder,
  createSpecialOrder,
  getAllOrders,
  getOrderById,
  updateOrder,
  deleteOrder,
  resolvePrice
};


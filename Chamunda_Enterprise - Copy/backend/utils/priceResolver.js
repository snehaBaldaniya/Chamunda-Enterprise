const prisma = require('./prisma');

/**
 * Resolves the unit price for a product based on customer's pricing type
 * @param {number} customerId - Customer ID
 * @param {number} productId - Product ID
 * @returns {Promise<{price: number, error: string|null}>}
 */
async function resolveProductPrice(customerId, productId) {
  try {
    // Fetch customer with pricing type
    const customer = await prisma.customer.findUnique({
      where: { id: customerId },
      select: { pricingType: true }
    });

    if (!customer) {
      return { price: null, error: 'Customer not found' };
    }

    // Fetch product with all price fields
    const product = await prisma.product.findUnique({
      where: { id: productId },
      select: {
        pricePerUnit: true, // Legacy/default price
        retailPrice: true,
        wholesalePrice: true
      }
    });

    if (!product) {
      return { price: null, error: 'Product not found' };
    }

    let resolvedPrice = null;

    switch (customer.pricingType) {
      case 'RETAIL':
        // Use retailPrice if available, otherwise fall back to pricePerUnit
        resolvedPrice = product.retailPrice !== null 
          ? parseFloat(product.retailPrice) 
          : parseFloat(product.pricePerUnit);
        break;

      case 'WHOLESALE':
        // Use wholesalePrice if available, otherwise fall back to pricePerUnit
        resolvedPrice = product.wholesalePrice !== null 
          ? parseFloat(product.wholesalePrice) 
          : parseFloat(product.pricePerUnit);
        break;

      case 'CUSTOM':
        // Fetch custom price for this customer-product combination
        const customPrice = await prisma.customerProductPrice.findUnique({
          where: {
            customerId_productId: {
              customerId: customerId,
              productId: productId
            }
          },
          select: { pricePerUnit: true }
        });

        if (!customPrice) {
          return { 
            price: null, 
            error: `Custom price not defined for customer and product. Please configure custom pricing first.` 
          };
        }

        resolvedPrice = parseFloat(customPrice.pricePerUnit);
        break;

      default:
        // Fallback to legacy pricePerUnit
        resolvedPrice = parseFloat(product.pricePerUnit);
    }

    // Validate resolved price
    if (resolvedPrice === null || isNaN(resolvedPrice) || resolvedPrice < 0) {
      return { 
        price: null, 
        error: `Invalid price resolved for customer pricing type: ${customer.pricingType}` 
      };
    }

    return { price: resolvedPrice, error: null };
  } catch (error) {
    console.error('Price resolution error:', error);
    return { price: null, error: `Failed to resolve price: ${error.message}` };
  }
}

module.exports = { resolveProductPrice };

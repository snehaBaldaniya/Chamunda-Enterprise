# Database Migration Guide

## Important: Multiple Delivery Days Support

The schema has been updated to support **multiple delivery days** per customer. This requires a database migration.

### Steps to Migrate:

1. **Backup your database** (if you have existing data)

2. **Run the migration:**
   ```bash
   cd backend
   npx prisma migrate dev --name add_multiple_delivery_days
   ```

3. **If you have existing customers**, you may need to migrate their single `deliveryDay` to the new `deliveryDays` relationship. You can do this with a script:

   ```javascript
   // migrate-delivery-days.js
   const { PrismaClient } = require('@prisma/client');
   const prisma = new PrismaClient();

   async function migrate() {
     // This script assumes you still have the old deliveryDay column
     // If migration already removed it, skip this step
     const customers = await prisma.customer.findMany({
       where: {
         deliveryDays: {
           none: {}
         }
       }
     });

     for (const customer of customers) {
       // If customer has old deliveryDay value, migrate it
       if (customer.deliveryDay) {
         await prisma.customerDeliveryDay.create({
           data: {
             customerId: customer.id,
             deliveryDay: customer.deliveryDay
           }
         });
       }
     }
   }

   migrate()
     .catch(console.error)
     .finally(() => prisma.$disconnect());
   ```

### What Changed:

- **Before**: `Customer.deliveryDay` (single enum value)
- **After**: `Customer.deliveryDays` (many-to-many relationship via `CustomerDeliveryDay` junction table)

### API Changes:

- **Create Customer**: Now accepts `deliveryDays` array instead of `deliveryDay` string
- **Update Customer**: Now accepts `deliveryDays` array instead of `deliveryDay` string
- **Get Customer**: Returns `deliveryDays` array in response

### Frontend Changes:

- Customer forms now use checkboxes for multiple delivery days
- Order creation form displays all delivery days for selected customer




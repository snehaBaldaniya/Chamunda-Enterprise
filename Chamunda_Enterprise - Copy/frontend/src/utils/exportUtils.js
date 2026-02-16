import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

// Export to Excel
export const exportToExcel = (data, filename, sheetName = 'Sheet1') => {
  const worksheet = XLSX.utils.json_to_sheet(data);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);
  XLSX.writeFile(workbook, `${filename}.xlsx`);
};

// Export to PDF
export const exportToPDF = (title, headers, rows, filename) => {
  const doc = new jsPDF();
  
  // Add title
  doc.setFontSize(16);
  doc.text(title, 14, 15);
  
  // Add date
  doc.setFontSize(10);
  doc.text(`Generated on: ${new Date().toLocaleString('en-IN')}`, 14, 22);
  
  // Add table
  autoTable(doc, {
    head: [headers],
    body: rows,
    startY: 30,
    styles: { fontSize: 8 },
    headStyles: { fillColor: [14, 165, 233] }, // Primary color
  });
  
  doc.save(`${filename}.pdf`);
};

// Export Sales Report to Excel with Multiple Sheets
export const exportSalesReportToExcel = (salesData, reportType, dateRange, ordersData = null) => {
  const workbook = XLSX.utils.book_new();
  
  // Get all products for column headers - try from salesData first, then from ordersData
  let allProducts = salesData.detailed?.productSales?.map(p => ({
    id: p.productId,
    name: p.productName
  })) || [];
  
  // If no products from salesData, extract from ordersData
  if (allProducts.length === 0 && ordersData && Array.isArray(ordersData) && ordersData.length > 0) {
    const productMap = new Map();
    ordersData.forEach(order => {
      if (order.product && order.product.id) {
        productMap.set(order.product.id, order.product.name);
      }
    });
    allProducts = Array.from(productMap.entries()).map(([id, name]) => ({ id: parseInt(id), name }));
  }
  
  // Summary Sheet (add first)
  const summaryData = [
    ['Sales Report Summary'],
    ['Report Type', reportType],
    ['Date Range', `${dateRange.startDate}${dateRange.endDate && dateRange.endDate !== dateRange.startDate ? ' to ' + dateRange.endDate : ''}`],
    ['Total Sales', `${salesData.summary?.totalSales?.toFixed(2) || '0.00'}`],
    ['Total Payments (Collected Amount)', `${salesData.summary?.totalPayments?.toFixed(2) || '0.00'}`],
    ['Total Pending Collection (Outstanding Due)', `${salesData.summary?.pendingCollection?.toFixed(2) || '0.00'}`],
  ];
  const summaryWorksheet = XLSX.utils.aoa_to_sheet(summaryData);
  XLSX.utils.book_append_sheet(workbook, summaryWorksheet, 'Summary');
  
  // Sheet 1: Customer Details
  const customerSheetData = [];
  const customerHeaders = ['Customer Name', 'Entity Name', 'Area', 'Route'];
  allProducts.forEach(p => customerHeaders.push(p.name));
  customerHeaders.push('Total Amount', 'Collected Amount', 'Outstanding Due');
  customerSheetData.push(customerHeaders);
  
  // Process customer data
  console.log('Export - ordersData type:', typeof ordersData, 'isArray:', Array.isArray(ordersData), 'length:', ordersData?.length);
  console.log('Export - first order sample:', ordersData && ordersData.length > 0 ? JSON.stringify(ordersData[0], null, 2) : 'no orders');
  
  if (!ordersData) {
    console.warn('Export - ordersData is null or undefined');
  } else if (!Array.isArray(ordersData)) {
    console.warn('Export - ordersData is not an array:', typeof ordersData);
  } else if (ordersData.length === 0) {
    console.warn('Export - ordersData is an empty array');
  }
  
  if (ordersData && Array.isArray(ordersData) && ordersData.length > 0) {
    console.log('Export - Processing', ordersData.length, 'orders');
    const customerMap = {};
    
    ordersData.forEach((order, index) => {
      if (!order) {
        console.warn(`Export - Order at index ${index} is null or undefined`);
        return;
      }
      
      const custId = order.customerId;
      if (!custId) {
        console.warn(`Export - Order at index ${index} has no customerId:`, order);
        return;
      }
      
      if (!customerMap[custId]) {
        customerMap[custId] = {
          customerName: order.customer?.name || '',
          entityName: order.customer?.entityName || '',
          area: order.customer?.area || '',
          route: order.customer?.route || '',
          products: {},
          totalAmount: 0,
          collectedAmount: 0,
          outstandingDue: parseFloat(order.customer?.outstandingDue || 0)
        };
      }
      
      const productId = order.productId;
      const productName = order.product?.name || '';
      if (!customerMap[custId].products[productId]) {
        customerMap[custId].products[productId] = 0;
      }
      customerMap[custId].products[productId] += order.quantityUnits || 0;
      customerMap[custId].totalAmount += parseFloat(order.totalAmount || 0);
      
      const orderPayments = order.payments?.reduce((sum, p) => sum + parseFloat(p.amountPaid || 0), 0) || 0;
      customerMap[custId].collectedAmount += orderPayments;
    });
    
    console.log('Export - Customer map created with', Object.keys(customerMap).length, 'customers');
    
    Object.values(customerMap).forEach(customer => {
      const row = [
        customer.customerName,
        customer.entityName,
        customer.area,
        customer.route
      ];
      allProducts.forEach(p => {
        row.push(customer.products[p.id] || 0);
      });
      row.push(customer.totalAmount.toFixed(2));
      row.push(customer.collectedAmount.toFixed(2));
      row.push(customer.outstandingDue.toFixed(2));
      customerSheetData.push(row);
    });
    
    // Add grand total row
    const grandTotalRow = ['Grand Total', '', '', ''];
    let grandTotal = 0;
    allProducts.forEach(p => {
      const productTotal = Object.values(customerMap).reduce((sum, c) => sum + (c.products[p.id] || 0), 0);
      grandTotalRow.push(productTotal);
    });
    const totalAmount = Object.values(customerMap).reduce((sum, c) => sum + c.totalAmount, 0);
    const totalCollected = Object.values(customerMap).reduce((sum, c) => sum + c.collectedAmount, 0);
    const totalOutstanding = Object.values(customerMap).reduce((sum, c) => sum + c.outstandingDue, 0);
    grandTotalRow.push(totalAmount.toFixed(2));
    grandTotalRow.push(totalCollected.toFixed(2));
    grandTotalRow.push(totalOutstanding.toFixed(2));
    customerSheetData.push(grandTotalRow);
  } else {
    // Add a message row if no data
    const noDataRow = ['No customer data available for the selected date range'];
    for (let i = 1; i < customerHeaders.length; i++) {
      noDataRow.push('');
    }
    customerSheetData.push(noDataRow);
  }
  
  const customerWorksheet = XLSX.utils.aoa_to_sheet(customerSheetData);
  XLSX.utils.book_append_sheet(workbook, customerWorksheet, 'Customer Details');
  
  // Sheet 2: Van Details
  const vanSheetData = [];
  const vanHeaders = ['Van Number', 'Driver Name'];
  allProducts.forEach(p => vanHeaders.push(p.name));
  vanHeaders.push('Total');
  vanSheetData.push(vanHeaders);
  
  if (ordersData && Array.isArray(ordersData) && ordersData.length > 0) {
    const vanMap = {};
    
    ordersData.forEach(order => {
      if (order.challan && order.challan.van) {
        const vanId = order.challan.vanId;
        if (!vanMap[vanId]) {
          vanMap[vanId] = {
            vanNumber: order.challan.van.vanNumber || '',
            driverName: order.challan.van.driverName || '',
            products: {},
            total: 0
          };
        }
        
        const productId = order.productId;
        if (!vanMap[vanId].products[productId]) {
          vanMap[vanId].products[productId] = 0;
        }
        vanMap[vanId].products[productId] += order.quantityUnits;
        vanMap[vanId].total += parseFloat(order.totalAmount || 0);
      }
    });
    
    Object.values(vanMap).forEach(van => {
      const row = [van.vanNumber, van.driverName];
      allProducts.forEach(p => {
        row.push(van.products[p.id] || 0);
      });
      row.push(van.total.toFixed(2));
      vanSheetData.push(row);
    });
    
    // Add grand total row
    const vanGrandTotalRow = ['Grand Total', ''];
    let vanGrandTotal = 0;
    allProducts.forEach(p => {
      const productTotal = Object.values(vanMap).reduce((sum, v) => sum + (v.products[p.id] || 0), 0);
      vanGrandTotalRow.push(productTotal);
    });
    const vanTotalAmount = Object.values(vanMap).reduce((sum, v) => sum + v.total, 0);
    vanGrandTotalRow.push(vanTotalAmount.toFixed(2));
    vanSheetData.push(vanGrandTotalRow);
  } else {
    // Add a message row if no data
    const noDataRow = ['No van data available for the selected date range'];
    for (let i = 1; i < vanHeaders.length; i++) {
      noDataRow.push('');
    }
    vanSheetData.push(noDataRow);
  }
  
  const vanWorksheet = XLSX.utils.aoa_to_sheet(vanSheetData);
  XLSX.utils.book_append_sheet(workbook, vanWorksheet, 'Van Details');
  
  // Sheet 3: Route Details
  const routeSheetData = [];
  const routeHeaders = ['Route'];
  allProducts.forEach(p => routeHeaders.push(p.name));
  routeHeaders.push('Total');
  routeSheetData.push(routeHeaders);
  
  if (ordersData && Array.isArray(ordersData) && ordersData.length > 0) {
    const routeMap = {};
    
    ordersData.forEach(order => {
      const route = order.customer?.route;
      if (route) {
        if (!routeMap[route]) {
          routeMap[route] = {
            route: route,
            products: {},
            total: 0
          };
        }
        
        const productId = order.productId;
        if (!routeMap[route].products[productId]) {
          routeMap[route].products[productId] = 0;
        }
        routeMap[route].products[productId] += order.quantityUnits;
        routeMap[route].total += parseFloat(order.totalAmount || 0);
      }
    });
    
    Object.keys(routeMap).sort((a, b) => parseInt(a) - parseInt(b)).forEach(routeKey => {
      const route = routeMap[routeKey];
      const row = [route.route];
      allProducts.forEach(p => {
        row.push(route.products[p.id] || 0);
      });
      row.push(route.total.toFixed(2));
      routeSheetData.push(row);
    });
    
    // Add grand total row
    const routeGrandTotalRow = ['Grand Total'];
    allProducts.forEach(p => {
      const productTotal = Object.values(routeMap).reduce((sum, r) => sum + (r.products[p.id] || 0), 0);
      routeGrandTotalRow.push(productTotal);
    });
    const routeTotalAmount = Object.values(routeMap).reduce((sum, r) => sum + r.total, 0);
    routeGrandTotalRow.push(routeTotalAmount.toFixed(2));
    routeSheetData.push(routeGrandTotalRow);
  } else {
    // Add a message row if no data
    const noDataRow = ['No route data available for the selected date range'];
    for (let i = 1; i < routeHeaders.length; i++) {
      noDataRow.push('');
    }
    routeSheetData.push(noDataRow);
  }
  
  const routeWorksheet = XLSX.utils.aoa_to_sheet(routeSheetData);
  XLSX.utils.book_append_sheet(workbook, routeWorksheet, 'Route Details');
  
  // Sheet 4: Order Summary
  const orderSummarySheetData = [];
  const orderSummaryHeaders = [
    'Order ID',
    'Customer Name',
    'Entity Name',
    'Product Name',
    'Quantity',
    'Unit Price',
    'Total Amount',
    'Order Type',
    'Status',
    'Van Number',
    'Driver Name',
    'Route',
    'Area',
    'Order Date',
    'Created At'
  ];
  orderSummarySheetData.push(orderSummaryHeaders);
  
  if (ordersData && Array.isArray(ordersData) && ordersData.length > 0) {
    ordersData.forEach(order => {
      const row = [
        order.id || '',
        order.customer?.name || '',
        order.customer?.entityName || '',
        order.product?.name || '',
        order.quantityUnits || 0,
        order.product?.pricePerUnit || 0,
        parseFloat(order.totalAmount || 0).toFixed(2),
        order.orderType || 'daily',
        order.status || '',
        order.van?.vanNumber || '',
        order.van?.driverName || '',
        order.customer?.route?.name || '',
        order.customer?.area || '',
        order.orderDate ? new Date(order.orderDate).toLocaleDateString('en-IN') : '',
        order.createdAt ? new Date(order.createdAt).toLocaleString('en-IN') : ''
      ];
      orderSummarySheetData.push(row);
    });
  } else {
    // Add a message row if no data
    const noDataRow = ['No order data available for the selected date range'];
    for (let i = 1; i < orderSummaryHeaders.length; i++) {
      noDataRow.push('');
    }
    orderSummarySheetData.push(noDataRow);
  }
  
  const orderSummaryWorksheet = XLSX.utils.aoa_to_sheet(orderSummarySheetData);
  XLSX.utils.book_append_sheet(workbook, orderSummaryWorksheet, 'Order Summary');
  
  const endDateStr = dateRange.endDate && dateRange.endDate !== dateRange.startDate ? `_to_${dateRange.endDate}` : '';
  XLSX.writeFile(workbook, `Sales_Report_${reportType}_${dateRange.startDate}${endDateStr}.xlsx`);
};

// Export Sales Report to PDF with Multiple Pages
export const exportSalesReportToPDF = (salesData, reportType, dateRange, ordersData = null) => {
  const doc = new jsPDF();
  
  // Get all products for column headers - try from salesData first, then from ordersData
  let allProducts = salesData.detailed?.productSales?.map(p => ({
    id: p.productId,
    name: p.productName
  })) || [];
  
  // If no products from salesData, extract from ordersData
  if (allProducts.length === 0 && ordersData && Array.isArray(ordersData) && ordersData.length > 0) {
    const productMap = new Map();
    ordersData.forEach(order => {
      if (order.product && order.product.id) {
        productMap.set(order.product.id, order.product.name);
      }
    });
    allProducts = Array.from(productMap.entries()).map(([id, name]) => ({ id: parseInt(id), name }));
  }
  
  // Page 1: Customer Details
  doc.setFontSize(16);
  doc.text('Sales Report - Customer Details', 14, 15);
  
  doc.setFontSize(10);
  doc.text(`Date Range: ${dateRange.startDate}${dateRange.endDate && dateRange.endDate !== dateRange.startDate ? ' to ' + dateRange.endDate : ''}`, 14, 22);
  doc.text(`Generated on: ${new Date().toLocaleString('en-IN')}`, 14, 28);
  
  if (ordersData && ordersData.length > 0) {
    const customerMap = {};
    
    ordersData.forEach(order => {
      const custId = order.customerId;
      if (!customerMap[custId]) {
        customerMap[custId] = {
          customerName: order.customer?.name || '',
          entityName: order.customer?.entityName || '',
          area: order.customer?.area || '',
          route: order.customer?.route || '',
          products: {},
          totalAmount: 0,
          collectedAmount: 0,
          outstandingDue: parseFloat(order.customer?.outstandingDue || 0)
        };
      }
      
      const productId = order.productId;
      if (!customerMap[custId].products[productId]) {
        customerMap[custId].products[productId] = 0;
      }
      customerMap[custId].products[productId] += order.quantityUnits;
      customerMap[custId].totalAmount += parseFloat(order.totalAmount || 0);
      
      const orderPayments = order.payments?.reduce((sum, p) => sum + parseFloat(p.amountPaid || 0), 0) || 0;
      customerMap[custId].collectedAmount += orderPayments;
    });
    
    // Build table data
    const customerTableData = Object.values(customerMap).map(customer => {
      const row = [
        customer.customerName,
        customer.entityName,
        customer.area || '',
        customer.route?.toString() || ''
      ];
      allProducts.forEach(p => {
        row.push((customer.products[p.id] || 0).toString());
      });
      row.push(customer.totalAmount.toFixed(2));
      row.push(customer.collectedAmount.toFixed(2));
      row.push(customer.outstandingDue.toFixed(2));
      return row;
    });
    
    const customerHeaders = ['Customer Name', 'Entity Name', 'Area', 'Route'];
    allProducts.forEach(p => customerHeaders.push(p.name));
    customerHeaders.push('Total Amount', 'Collected Amount', 'Outstanding Due');
  
  autoTable(doc, {
      head: [customerHeaders],
      body: customerTableData,
      startY: 35,
      styles: { fontSize: 7 },
    headStyles: { fillColor: [14, 165, 233] },
  });
  }
  
  // Page 2: Van Details
  doc.addPage();
  doc.setFontSize(16);
  doc.text('Sales Report - Van Details', 14, 15);
  
  doc.setFontSize(10);
  doc.text(`Date Range: ${dateRange.startDate}${dateRange.endDate && dateRange.endDate !== dateRange.startDate ? ' to ' + dateRange.endDate : ''}`, 14, 22);
  
  if (ordersData && ordersData.length > 0) {
    const vanMap = {};
    
    ordersData.forEach(order => {
      if (order.challan && order.challan.van) {
        const vanId = order.challan.vanId;
        if (!vanMap[vanId]) {
          vanMap[vanId] = {
            vanNumber: order.challan.van.vanNumber || '',
            driverName: order.challan.van.driverName || '',
            products: {},
            total: 0
          };
        }
        
        const productId = order.productId;
        if (!vanMap[vanId].products[productId]) {
          vanMap[vanId].products[productId] = 0;
        }
        vanMap[vanId].products[productId] += order.quantityUnits;
        vanMap[vanId].total += parseFloat(order.totalAmount || 0);
      }
    });
    
    const vanTableData = Object.values(vanMap).map(van => {
      const row = [van.vanNumber, van.driverName];
      allProducts.forEach(p => {
        row.push((van.products[p.id] || 0).toString());
      });
      row.push(van.total.toFixed(2));
      return row;
    });
    
    const vanHeaders = ['Van Number', 'Driver Name'];
    allProducts.forEach(p => vanHeaders.push(p.name));
    vanHeaders.push('Total');
    
    autoTable(doc, {
      head: [vanHeaders],
      body: vanTableData,
      startY: 30,
      styles: { fontSize: 7 },
      headStyles: { fillColor: [14, 165, 233] },
    });
  }
  
  // Page 3: Route Details
  doc.addPage();
  doc.setFontSize(16);
  doc.text('Sales Report - Route Details', 14, 15);
  
  doc.setFontSize(10);
  doc.text(`Date Range: ${dateRange.startDate}${dateRange.endDate && dateRange.endDate !== dateRange.startDate ? ' to ' + dateRange.endDate : ''}`, 14, 22);
  
  if (ordersData && ordersData.length > 0) {
    const routeMap = {};
    
    ordersData.forEach(order => {
      const route = order.customer?.route;
      if (route) {
        if (!routeMap[route]) {
          routeMap[route] = {
            route: route,
            products: {},
            total: 0
          };
        }
        
        const productId = order.productId;
        if (!routeMap[route].products[productId]) {
          routeMap[route].products[productId] = 0;
        }
        routeMap[route].products[productId] += order.quantityUnits;
        routeMap[route].total += parseFloat(order.totalAmount || 0);
      }
    });
    
    const routeTableData = Object.keys(routeMap).sort((a, b) => parseInt(a) - parseInt(b)).map(routeKey => {
      const route = routeMap[routeKey];
      const row = [route.route.toString()];
      allProducts.forEach(p => {
        row.push((route.products[p.id] || 0).toString());
      });
      row.push(route.total.toFixed(2));
      return row;
    });
    
    const routeHeaders = ['Route'];
    allProducts.forEach(p => routeHeaders.push(p.name));
    routeHeaders.push('Total');
    
    autoTable(doc, {
      head: [routeHeaders],
      body: routeTableData,
      startY: 30,
      styles: { fontSize: 7 },
      headStyles: { fillColor: [14, 165, 233] },
    });
  }
  
  // Summary Page
  doc.addPage();
  doc.setFontSize(16);
  doc.text('Sales Report - Summary', 14, 15);
  
  doc.setFontSize(10);
  doc.text(`Report Type: ${reportType.charAt(0).toUpperCase() + reportType.slice(1)}`, 14, 22);
  doc.text(`Date Range: ${dateRange.startDate}${dateRange.endDate && dateRange.endDate !== dateRange.startDate ? ' to ' + dateRange.endDate : ''}`, 14, 28);
  doc.text(`Generated on: ${new Date().toLocaleString('en-IN')}`, 14, 34);
  
  const summaryData = [
    ['Total Sales', `${salesData.summary?.totalSales?.toFixed(2) || '0.00'}`],
    ['Total Payments (Collected Amount)', `${salesData.summary?.totalPayments?.toFixed(2) || '0.00'}`],
    ['Total Pending Collection (Outstanding Due)', `${salesData.summary?.pendingCollection?.toFixed(2) || '0.00'}`],
  ];
  
  autoTable(doc, {
    head: [['Metric', 'Value']],
    body: summaryData,
    startY: 45,
    styles: { fontSize: 10 },
    headStyles: { fillColor: [14, 165, 233] },
  });
  
  const endDateStr = dateRange.endDate && dateRange.endDate !== dateRange.startDate ? `_to_${dateRange.endDate}` : '';
  doc.save(`Sales_Report_${reportType}_${dateRange.startDate}${endDateStr}.pdf`);
};

// Export Collection Report to Excel
export const exportCollectionReportToExcel = (payments) => {
  const data = [];
  
  data.push(['Collection Report']);
  data.push(['Generated on', new Date().toLocaleString('en-IN')]);
  data.push([]);
  data.push(['Order ID', 'Customer Name', 'Entity Name', 'Product', 'Order Amount', 'Payment Amount', 'Date Paid']);
  
  payments.forEach((payment) => {
    data.push([
      payment.orderId,
      payment.customerName || '',
      payment.entityName || '',
      payment.productName || '',
      `₹${payment.orderAmount?.toFixed(2) || '0.00'}`,
      `₹${payment.amountPaid?.toFixed(2) || '0.00'}`,
      new Date(payment.datePaid).toLocaleDateString('en-IN'),
    ]);
  });
  
  const totalCollection = payments.reduce((sum, p) => sum + parseFloat(p.amountPaid || 0), 0);
  data.push([]);
  data.push(['Total Collection', `₹${totalCollection.toFixed(2)}`]);
  
  const worksheet = XLSX.utils.aoa_to_sheet(data);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Collection Report');
  XLSX.writeFile(workbook, `Collection_Report_${new Date().toISOString().split('T')[0]}.xlsx`);
};

// Export Collection Report to PDF
export const exportCollectionReportToPDF = (payments) => {
  const doc = new jsPDF();
  
  doc.setFontSize(16);
  doc.text('Collection Report', 14, 15);
  
  doc.setFontSize(10);
  doc.text(`Generated on: ${new Date().toLocaleString('en-IN')}`, 14, 22);
  
  const rows = payments.map((payment) => [
    payment.orderId.toString(),
    payment.customerName || '',
    payment.entityName || '',
    payment.productName || '',
    `₹${payment.orderAmount?.toFixed(2) || '0.00'}`,
    `₹${payment.amountPaid?.toFixed(2) || '0.00'}`,
    new Date(payment.datePaid).toLocaleDateString('en-IN'),
  ]);
  
  const totalCollection = payments.reduce((sum, p) => sum + parseFloat(p.amountPaid || 0), 0);
  
  autoTable(doc, {
    head: [['Order ID', 'Customer', 'Entity', 'Product', 'Order Amount', 'Payment', 'Date']],
    body: rows,
    startY: 30,
    styles: { fontSize: 8 },
    headStyles: { fillColor: [14, 165, 233] },
    foot: [['', '', '', '', 'Total Collection', `₹${totalCollection.toFixed(2)}`, '']],
  });
  
  doc.save(`Collection_Report_${new Date().toISOString().split('T')[0]}.pdf`);
};

// Export Challan to Excel
export const exportChallanToExcel = (challans, date) => {
  challans.forEach((challan, index) => {
    const data = [];
    
    data.push(['Challan Details']);
    data.push(['Challan ID', challan.challanId]);
    data.push(['Date', new Date(challan.date).toLocaleDateString('en-IN')]);
    data.push(['Van Number', challan.vanNumber]);
    data.push(['Driver Name', challan.driverName]);
    data.push(['Total Collection', `₹${challan.totalCollection.toFixed(2)}`]);
    data.push(['Total Orders', challan.orderCount]);
    data.push([]);
    data.push(['Order List']);
    data.push(['Order #', 'Customer Name', 'Entity Name', 'Phone', 'Product', 'Quantity', 'Price/Unit', 'Amount']);
    
    challan.orders.forEach((order) => {
      data.push([
        order.orderId,
        order.customerName,
        order.customerEntityName,
        order.customerPhoneNumber,
        order.productName,
        order.quantity,
        `₹${order.pricePerUnit.toFixed(2)}`,
        `₹${order.amountToBeCollected.toFixed(2)}`,
      ]);
    });
    
    const worksheet = XLSX.utils.aoa_to_sheet(data);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, `Challan_${challan.challanId}`);
    XLSX.writeFile(workbook, `Challan_${challan.challanId}_${date}.xlsx`);
  });
};

// Export Challan to PDF
export const exportChallanToPDF = (challans, date) => {
  challans.forEach((challan) => {
    const doc = new jsPDF();
    
    // Header
    doc.setFontSize(16);
    doc.text('Chamunda Enterprise', 14, 15);
    doc.setFontSize(14);
    doc.text('Delivery Challan', 14, 22);
    
    // Challan Details
    doc.setFontSize(10);
    doc.text(`Challan ID: #${challan.challanId}`, 14, 30);
    doc.text(`Date: ${new Date(challan.date).toLocaleDateString('en-IN')}`, 14, 36);
    doc.text(`Van Number: ${challan.vanNumber}`, 14, 42);
    doc.text(`Driver Name: ${challan.driverName}`, 14, 48);
    
    // Order List
    const rows = challan.orders.map((order) => [
      order.orderId.toString(),
      order.customerName,
      order.customerEntityName,
      order.customerPhoneNumber,
      order.productName,
      order.quantity.toString(),
      `₹${order.pricePerUnit.toFixed(2)}`,
      `₹${order.amountToBeCollected.toFixed(2)}`,
    ]);
    
    autoTable(doc, {
      head: [['Order #', 'Customer', 'Entity', 'Phone', 'Product', 'Qty', 'Price/Unit', 'Amount']],
      body: rows,
      startY: 55,
      styles: { fontSize: 7 },
      headStyles: { fillColor: [14, 165, 233] },
      foot: [['', '', '', '', '', '', 'Total', `₹${challan.totalCollection.toFixed(2)}`]],
    });
    
    doc.save(`Challan_${challan.challanId}_${date}.pdf`);
  });
};


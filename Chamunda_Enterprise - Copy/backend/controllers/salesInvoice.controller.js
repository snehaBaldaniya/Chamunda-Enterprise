const prisma = require('../utils/prisma');

// Helper: get next invoice number (e.g. INV-2025-26-0001)
function getNextInvoiceNumber() {
  const now = new Date();
  const year = now.getFullYear();
  const shortYear = year % 100;
  const nextYear = (shortYear + 1) % 100;
  const suffix = `${year.toString().slice(-2)}_${nextYear.toString().padStart(2, '0')}`;
  return suffix; // return suffix part; we'll prepend "G" or "INV" and pad number
}

// Get next invoice number for display (before save)
const getNextInvoiceNumberApi = async (req, res) => {
  try {
    const lastInv = await prisma.salesInvoice.findFirst({
      where: { invoiceNumber: { not: null } },
      orderBy: { id: 'desc' },
      select: { invoiceNumber: true }
    });
    let nextNum = 1;
    if (lastInv && lastInv.invoiceNumber) {
      const match = lastInv.invoiceNumber.match(/(\d+)$/);
      if (match) nextNum = parseInt(match[1], 10) + 1;
    }
    const year = new Date().getFullYear();
    const suffix = `${(year % 100)}${((year % 100) + 1) % 100}`;
    const invoiceNumber = `G${suffix.padStart(2, '0')}${String(nextNum).padStart(4, '0')}`;
    res.json({ success: true, data: { invoiceNumber, nextSeq: nextNum } });
  } catch (error) {
    console.error('Get next invoice number error:', error);
    res.status(500).json({ success: false, message: 'Failed to get next invoice number' });
  }
};

// Stats: total invoices, total paid, total unpaid
const getStats = async (req, res) => {
  try {
    const [invoices, finalized] = await Promise.all([
      prisma.salesInvoice.count(),
      prisma.salesInvoice.findMany({
        where: { status: 'FINALIZED' },
        select: { grandTotal: true, paidAmount: true }
      })
    ]);
    const totalPaid = finalized.reduce((s, i) => s + Number(i.paidAmount), 0);
    const totalUnpaid = finalized.reduce((s, i) => s + (Number(i.grandTotal) - Number(i.paidAmount)), 0);
    res.json({
      success: true,
      data: {
        totalInvoices: invoices,
        totalPaid: Math.round(totalPaid * 100) / 100,
        totalUnpaid: Math.round(totalUnpaid * 100) / 100
      }
    });
  } catch (error) {
    console.error('Invoice stats error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch stats' });
  }
};

// List invoices with filters
const listInvoices = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = Math.min(parseInt(req.query.limit) || 20, 100);
    const skip = (page - 1) * limit;
    const startDate = req.query.startDate;
    const endDate = req.query.endDate;
    const customerId = req.query.customerId ? parseInt(req.query.customerId) : null;
    const status = req.query.status; // DRAFT, FINALIZED, or payment status: unpaid, partially_paid, paid
    const search = (req.query.search || '').trim();

    const where = {};

    if (startDate || endDate) {
      where.invoiceDate = {};
      if (startDate) {
        const d = new Date(startDate);
        d.setHours(0, 0, 0, 0);
        where.invoiceDate.gte = d;
      }
      if (endDate) {
        const d = new Date(endDate);
        d.setHours(23, 59, 59, 999);
        where.invoiceDate.lte = d;
      }
    }
    if (customerId) where.customerId = customerId;
    if (status === 'DRAFT' || status === 'FINALIZED') {
      where.status = status;
    } else if (status === 'unpaid') {
      where.status = 'FINALIZED';
      where.paidAmount = 0;
    }
    if (search) {
      where.OR = [
        { invoiceNumber: { contains: search } },
        { referenceNumber: { contains: search } },
        { customer: { name: { contains: search } } },
        { customer: { entityName: { contains: search } } }
      ];
    }

    const addPaymentStatus = (inv) => {
      const paid = Number(inv.paidAmount);
      const total = Number(inv.grandTotal);
      if (inv.status !== 'FINALIZED') return 'draft';
      if (paid <= 0) return 'unpaid';
      if (paid >= total) return 'paid';
      return 'partially_paid';
    };

    let invoices;
    let total;

    if (status === 'partially_paid' || status === 'paid') {
      where.status = 'FINALIZED';
      const all = await prisma.salesInvoice.findMany({
        where,
        include: {
          customer: { select: { id: true, name: true, entityName: true, phoneNumber: true, address: true } },
          createdBy: { select: { id: true, name: true } }
        },
        orderBy: { createdAt: 'desc' }
      });
      const withStatus = all.map(inv => ({ ...inv, paymentStatus: addPaymentStatus(inv) }));
      const filtered = withStatus.filter(inv => inv.paymentStatus === status);
      total = filtered.length;
      invoices = filtered.slice(skip, skip + limit);
    } else {
      [invoices, total] = await Promise.all([
        prisma.salesInvoice.findMany({
          where,
          include: {
            customer: { select: { id: true, name: true, entityName: true, phoneNumber: true, address: true } },
            createdBy: { select: { id: true, name: true } }
          },
          orderBy: { createdAt: 'desc' },
          skip,
          take: limit
        }),
        prisma.salesInvoice.count({ where })
      ]);
      invoices = invoices.map(inv => ({ ...inv, paymentStatus: addPaymentStatus(inv) }));
    }

    const totalPages = Math.ceil(total / limit);
    res.json({
      success: true,
      data: invoices,
      pagination: { page, limit, total, totalPages }
    });
  } catch (error) {
    console.error('List invoices error:', error);
    res.status(500).json({ success: false, message: 'Failed to list invoices', error: error.message });
  }
};

// Get single invoice by id
const getInvoiceById = async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) return res.status(400).json({ success: false, message: 'Invalid invoice ID' });
    const invoice = await prisma.salesInvoice.findUnique({
      where: { id },
      include: {
        customer: true,
        createdBy: { select: { id: true, name: true, signatureImageUrl: true } },
        items: { orderBy: { sortOrder: 'asc' } },
        payments: { orderBy: { paymentDate: 'desc' } }
      }
    });
    if (!invoice) return res.status(404).json({ success: false, message: 'Invoice not found' });
    res.json({ success: true, data: invoice });
  } catch (error) {
    console.error('Get invoice error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch invoice' });
  }
};

// Create invoice (draft) - invoice number generated on first save
const createInvoice = async (req, res) => {
  try {
    const userId = req.user.id;
    const body = req.body;
    const lastInv = await prisma.salesInvoice.findFirst({
      where: { invoiceNumber: { not: null } },
      orderBy: { id: 'desc' },
      select: { invoiceNumber: true }
    });
    let nextNum = 1;
    if (lastInv && lastInv.invoiceNumber) {
      const match = lastInv.invoiceNumber.match(/(\d+)$/);
      if (match) nextNum = parseInt(match[1], 10) + 1;
    }
    const y = new Date().getFullYear() % 100;
    const invoiceNumber = `G${String(y).padStart(2, '0')}${String((y + 1) % 100).padStart(2, '0')}${String(nextNum).padStart(4, '0')}`;

    const invoiceDate = body.invoiceDate ? new Date(body.invoiceDate) : new Date();
    const dueDate = body.dueDate ? new Date(body.dueDate) : new Date(invoiceDate.getTime() + 30 * 24 * 60 * 60 * 1000);
    const subtotal = Number(body.subtotal) || 0;
    const totalDiscount = Number(body.totalDiscount) || 0;
    const cgstTotal = Number(body.cgstTotal) || 0;
    const sgstTotal = Number(body.sgstTotal) || 0;
    const igstTotal = Number(body.igstTotal) || 0;
    const roundOff = Number(body.roundOff) || 0;
    const grandTotal = Number(body.grandTotal) || 0;

    const inv = await prisma.salesInvoice.create({
      data: {
        invoiceNumber,
        invoiceDate,
        dueDate,
        placeOfSupply: body.placeOfSupply || '',
        referenceNumber: body.referenceNumber || null,
        status: 'DRAFT',
        customerId: body.customerId,
        billingAddress: body.billingAddress || null,
        contactNumber: body.contactNumber || null,
        subtotal,
        totalDiscount,
        cgstTotal,
        sgstTotal,
        igstTotal,
        roundOff,
        grandTotal,
        paidAmount: 0,
        createdById: userId
      }
    });

    const items = (body.items || []).map((row, idx) => ({
      salesInvoiceId: inv.id,
      productId: row.productId || null,
      productName: row.productName || '',
      hsn: row.hsn || null,
      quantity: Number(row.quantity) || 0,
      rate: Number(row.rate) || 0,
      discountAmount: Number(row.discountAmount) || 0,
      discountPercent: row.discountPercent != null ? Number(row.discountPercent) : null,
      taxPercent: Number(row.taxPercent) || 0,
      taxAmount: Number(row.taxAmount) || 0,
      lineTotal: Number(row.lineTotal) || 0,
      sortOrder: idx
    }));
    if (items.length) {
      await prisma.salesInvoiceItem.createMany({ data: items });
    }

    const created = await prisma.salesInvoice.findUnique({
      where: { id: inv.id },
      include: {
        customer: true,
        createdBy: { select: { id: true, name: true, signatureImageUrl: true } },
        items: { orderBy: { sortOrder: 'asc' } },
        payments: true
      }
    });
    res.status(201).json({ success: true, message: 'Invoice saved as draft', data: created });
  } catch (error) {
    console.error('Create invoice error:', error);
    res.status(500).json({ success: false, message: 'Failed to create invoice', error: error.message });
  }
};

// Update invoice (draft only)
const updateInvoice = async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) return res.status(400).json({ success: false, message: 'Invalid invoice ID' });
    const inv = await prisma.salesInvoice.findUnique({ where: { id }, include: { items: true } });
    if (!inv) return res.status(404).json({ success: false, message: 'Invoice not found' });
    if (inv.status !== 'DRAFT') return res.status(400).json({ success: false, message: 'Only draft invoices can be edited' });

    const body = req.body;
    const invoiceDate = body.invoiceDate ? new Date(body.invoiceDate) : inv.invoiceDate;
    const dueDate = body.dueDate ? new Date(body.dueDate) : inv.dueDate;

    await prisma.salesInvoice.update({
      where: { id },
      data: {
        invoiceDate,
        dueDate,
        placeOfSupply: body.placeOfSupply !== undefined ? body.placeOfSupply : inv.placeOfSupply,
        referenceNumber: body.referenceNumber !== undefined ? body.referenceNumber : inv.referenceNumber,
        customerId: body.customerId !== undefined ? body.customerId : inv.customerId,
        billingAddress: body.billingAddress !== undefined ? body.billingAddress : inv.billingAddress,
        contactNumber: body.contactNumber !== undefined ? body.contactNumber : inv.contactNumber,
        subtotal: Number(body.subtotal) ?? inv.subtotal,
        totalDiscount: Number(body.totalDiscount) ?? inv.totalDiscount,
        cgstTotal: Number(body.cgstTotal) ?? inv.cgstTotal,
        sgstTotal: Number(body.sgstTotal) ?? inv.sgstTotal,
        igstTotal: Number(body.igstTotal) ?? inv.igstTotal,
        roundOff: Number(body.roundOff) ?? inv.roundOff,
        grandTotal: Number(body.grandTotal) ?? inv.grandTotal
      }
    });

    await prisma.salesInvoiceItem.deleteMany({ where: { salesInvoiceId: id } });
    const items = (body.items || []).map((row, idx) => ({
      salesInvoiceId: id,
      productId: row.productId || null,
      productName: row.productName || '',
      hsn: row.hsn || null,
      quantity: Number(row.quantity) || 0,
      rate: Number(row.rate) || 0,
      discountAmount: Number(row.discountAmount) || 0,
      discountPercent: row.discountPercent != null ? Number(row.discountPercent) : null,
      taxPercent: Number(row.taxPercent) || 0,
      taxAmount: Number(row.taxAmount) || 0,
      lineTotal: Number(row.lineTotal) || 0,
      sortOrder: idx
    }));
    if (items.length) await prisma.salesInvoiceItem.createMany({ data: items });

    const updated = await prisma.salesInvoice.findUnique({
      where: { id },
      include: {
        customer: true,
        createdBy: { select: { id: true, name: true, signatureImageUrl: true } },
        items: { orderBy: { sortOrder: 'asc' } },
        payments: true
      }
    });
    res.json({ success: true, message: 'Draft updated', data: updated });
  } catch (error) {
    console.error('Update invoice error:', error);
    res.status(500).json({ success: false, message: 'Failed to update invoice', error: error.message });
  }
};

// Finalize invoice
const finalizeInvoice = async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) return res.status(400).json({ success: false, message: 'Invalid invoice ID' });
    const inv = await prisma.salesInvoice.findUnique({ where: { id } });
    if (!inv) return res.status(404).json({ success: false, message: 'Invoice not found' });
    if (inv.status !== 'DRAFT') return res.status(400).json({ success: false, message: 'Invoice is already finalized' });

    await prisma.salesInvoice.update({
      where: { id },
      data: { status: 'FINALIZED' }
    });
    const updated = await prisma.salesInvoice.findUnique({
      where: { id },
      include: {
        customer: true,
        createdBy: { select: { id: true, name: true, signatureImageUrl: true } },
        items: { orderBy: { sortOrder: 'asc' } },
        payments: true
      }
    });
    res.json({ success: true, message: 'Invoice finalized', data: updated });
  } catch (error) {
    console.error('Finalize invoice error:', error);
    res.status(500).json({ success: false, message: 'Failed to finalize invoice', error: error.message });
  }
};

// Record payment
const recordPayment = async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) return res.status(400).json({ success: false, message: 'Invalid invoice ID' });
    const inv = await prisma.salesInvoice.findUnique({ where: { id } });
    if (!inv) return res.status(404).json({ success: false, message: 'Invoice not found' });
    if (inv.status !== 'FINALIZED') return res.status(400).json({ success: false, message: 'Only finalized invoices can receive payments' });

    const { amount, paymentMode, paymentDate } = req.body;
    const amt = Number(amount);
    if (!amt || amt <= 0) return res.status(400).json({ success: false, message: 'Invalid payment amount' });

    const currentPaid = Number(inv.paidAmount);
    const newPaid = currentPaid + amt;
    const grandTotal = Number(inv.grandTotal);

    await prisma.$transaction([
      prisma.salesInvoicePayment.create({
        data: {
          salesInvoiceId: id,
          amount: amt,
          paymentMode: paymentMode || null,
          paymentDate: paymentDate ? new Date(paymentDate) : new Date()
        }
      }),
      prisma.salesInvoice.update({
        where: { id },
        data: { paidAmount: Math.min(newPaid, grandTotal) }
      })
    ]);

    const updated = await prisma.salesInvoice.findUnique({
      where: { id },
      include: {
        customer: true,
        createdBy: { select: { id: true, name: true, signatureImageUrl: true } },
        items: { orderBy: { sortOrder: 'asc' } },
        payments: { orderBy: { paymentDate: 'desc' } }
      }
    });
    res.json({ success: true, message: 'Payment recorded', data: updated });
  } catch (error) {
    console.error('Record payment error:', error);
    res.status(500).json({ success: false, message: 'Failed to record payment', error: error.message });
  }
};

// Delete invoice (admin only) - cascade deletes items and payments
const deleteInvoice = async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) return res.status(400).json({ success: false, message: 'Invalid invoice ID' });
    if (req.user.role !== 'OWNER') return res.status(403).json({ success: false, message: 'Only admin can delete invoices' });

    const inv = await prisma.salesInvoice.findUnique({ where: { id } });
    if (!inv) return res.status(404).json({ success: false, message: 'Invoice not found' });

    await prisma.salesInvoicePayment.deleteMany({ where: { salesInvoiceId: id } });
    await prisma.salesInvoiceItem.deleteMany({ where: { salesInvoiceId: id } });
    await prisma.salesInvoice.delete({ where: { id } });

    res.json({ success: true, message: 'Invoice deleted' });
  } catch (error) {
    console.error('Delete invoice error:', error);
    res.status(500).json({ success: false, message: 'Failed to delete invoice', error: error.message });
  }
};

module.exports = {
  getNextInvoiceNumberApi,
  getStats,
  listInvoices,
  getInvoiceById,
  createInvoice,
  updateInvoice,
  finalizeInvoice,
  recordPayment,
  deleteInvoice
};

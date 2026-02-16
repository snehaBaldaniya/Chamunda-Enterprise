import { useState, useEffect, useRef } from 'react';
import { useParams, useSearchParams, Link } from 'react-router-dom';
import api from '../services/api';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

const LOGO_URL = '/logo/CE.png';

function round2(n) {
  return Math.round((n || 0) * 100) / 100;
}

// Amount in words (Indian numbering) for invoice - matches original layout
function amountInWords(num) {
  const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  const toWords = (n) => {
    if (n === 0) return '';
    if (n < 20) return ones[n];
    if (n < 100) return tens[Math.floor(n / 10)] + (n % 10 ? ' ' + ones[n % 10] : '');
    if (n < 1000) return ones[Math.floor(n / 100)] + ' Hundred' + (n % 100 ? ' ' + toWords(n % 100) : '');
    if (n < 100000) return toWords(Math.floor(n / 1000)) + ' Thousand' + (n % 1000 ? ' ' + toWords(n % 1000) : '');
    if (n < 10000000) return toWords(Math.floor(n / 100000)) + ' Lakh' + (n % 100000 ? ' ' + toWords(n % 100000) : '');
    return toWords(Math.floor(n / 10000000)) + ' Crore' + (n % 10000000 ? ' ' + toWords(n % 10000000) : '');
  };
  const intPart = Math.floor(num);
  const decPart = Math.round((num - intPart) * 100);
  let str = toWords(intPart) ? toWords(intPart) + ' Rupees' : 'Zero Rupees';
  if (decPart > 0) str += ' and ' + (decPart < 20 ? ones[decPart] : tens[Math.floor(decPart / 10)] + (decPart % 10 ? ' ' + ones[decPart % 10] : '')) + ' Paise';
  return str + ' Only';
}

// Financial year from invoice date (e.g. 25_26 for 2025-26)
function getFinancialYear(invoiceDate) {
  if (!invoiceDate) return '';
  const d = new Date(invoiceDate);
  const y = d.getFullYear() % 100;
  const next = (y + 1) % 100;
  return `${y}_${String(next).padStart(2, '0')}`;
}

// Build PDF matching Ahir_Anilbhai_Sales_Invoice_25_26_G2375.pdf layout; returns doc for .save()
function buildInvoicePDF(jsPDFLib, autoTableLib, invoice, profile, id, round2Fn, amountInWordsFn, getFY) {
  const doc = new jsPDFLib();
  const pageW = doc.internal.pageSize.getWidth();
  let y = 14;

  doc.setFontSize(16);
  doc.setFont(undefined, 'bold');
  doc.text(profile.companyName || 'Chamunda Enterprise', 14, y);
  doc.setFont(undefined, 'normal');
  y += 6;
  doc.setFontSize(9);
  const addr = [profile.address, `${profile.city}, ${profile.state} - ${profile.pincode}`].filter(Boolean).join(', ');
  doc.text(addr, 14, y);
  y += 5;
  if (profile.gstin) doc.text(`GSTIN: ${profile.gstin}`, 14, y);
  y += 5;
  if (profile.fssaiLicenseNumber) doc.text(`FSSAI No: ${profile.fssaiLicenseNumber}`, 14, y);
  y += 8;

  doc.setFontSize(12);
  doc.setFont(undefined, 'bold');
  doc.text('Sales Invoice', pageW - 14, 18);
  doc.setFont(undefined, 'normal');
  doc.setFontSize(8);
  doc.text('(Tax Invoice)', pageW - 14, 23);
  doc.setFontSize(9);
  doc.text(`Invoice No.  ${invoice.invoiceNumber || id}`, pageW - 14, 29);
  doc.text(`Date  ${invoice.invoiceDate ? new Date(invoice.invoiceDate).toLocaleDateString('en-IN') : ''}`, pageW - 14, 34);
  doc.text(`Due Date  ${invoice.dueDate ? new Date(invoice.dueDate).toLocaleDateString('en-IN') : ''}`, pageW - 14, 39);
  if (invoice.placeOfSupply) doc.text(`Place of Supply  ${invoice.placeOfSupply}`, pageW - 14, 44);
  if (invoice.referenceNumber) doc.text(`Ref.  ${invoice.referenceNumber}`, pageW - 14, 49);

  y = Math.max(y, 52);
  doc.setFontSize(9);
  doc.setFont(undefined, 'bold');
  doc.text('Bill To', 14, y);
  doc.setFont(undefined, 'normal');
  y += 5;
  doc.text(invoice.customer?.entityName || invoice.customer?.name || '', 14, y);
  y += 5;
  if (invoice.billingAddress) doc.text(invoice.billingAddress, 14, y);
  y += 4;
  if (invoice.contactNumber) doc.text(`Ph: ${invoice.contactNumber}`, 14, y);
  y += 8;

  const headers = [['#', 'Description of Goods', 'HSN', 'Qty', 'Rate (₹)', 'Discount (₹)', 'Tax %', 'Tax (₹)', 'Amount (₹)']];
  const rows = (invoice.items || []).map((item, i) => [
    i + 1,
    item.productName || '',
    item.hsn || '-',
    Number(item.quantity),
    Number(item.rate).toFixed(2),
    Number(item.discountAmount).toFixed(2),
    Number(item.taxPercent) + '%',
    Number(item.taxAmount).toFixed(2),
    Number(item.lineTotal).toFixed(2),
  ]);
  autoTableLib(doc, {
    head: headers,
    body: rows,
    startY: y,
    styles: { fontSize: 8 },
    headStyles: { fillColor: [55, 55, 55], fontSize: 7 },
    columnStyles: { 0: { cellWidth: 8 }, 1: { cellWidth: 45 }, 2: { cellWidth: 15 }, 3: { cellWidth: 15 }, 4: { cellWidth: 22 }, 5: { cellWidth: 22 }, 6: { cellWidth: 12 }, 7: { cellWidth: 22 }, 8: { cellWidth: 25 } },
  });
  y = doc.lastAutoTable.finalY + 6;

  const subtotal = round2Fn(Number(invoice.subtotal));
  const totalDiscount = round2Fn(Number(invoice.totalDiscount));
  const cgst = round2Fn(Number(invoice.cgstTotal));
  const sgst = round2Fn(Number(invoice.sgstTotal));
  const igst = round2Fn(Number(invoice.igstTotal));
  const roundOff = round2Fn(Number(invoice.roundOff));
  const grandTotal = round2Fn(Number(invoice.grandTotal));

  doc.setFontSize(8);
  doc.text('Amount in Words:', 14, y);
  y += 5;
  const words = amountInWordsFn(grandTotal);
  doc.setFont(undefined, 'italic');
  doc.text(words.length > 90 ? words.substring(0, 90) + '...' : words, 14, y, { maxWidth: 100 });
  doc.setFont(undefined, 'normal');
  y += 10;

  doc.text(`Subtotal:     ₹${subtotal.toFixed(2)}`, pageW - 55, y);
  y += 5;
  doc.text(`Discount:     ₹${totalDiscount.toFixed(2)}`, pageW - 55, y);
  y += 5;
  doc.text(`CGST:         ₹${cgst.toFixed(2)}`, pageW - 55, y);
  y += 5;
  doc.text(`SGST:         ₹${sgst.toFixed(2)}`, pageW - 55, y);
  y += 5;
  doc.text(`IGST:         ₹${igst.toFixed(2)}`, pageW - 55, y);
  y += 5;
  doc.text(`Round Off:    ₹${roundOff.toFixed(2)}`, pageW - 55, y);
  y += 5;
  doc.setFont(undefined, 'bold');
  doc.setFontSize(10);
  doc.text(`Grand Total:  ₹${grandTotal.toFixed(2)}`, pageW - 55, y);
  y += 10;

  doc.setFont(undefined, 'normal');
  doc.setFontSize(8);
  doc.text('Authorized Signatory', 14, y);
  doc.text(invoice.createdBy?.name || '', 14, y + 5);
  doc.setFont(undefined, 'bold');
  doc.text('For Chamunda Enterprise', 14, y + 11);

  const invNum = invoice.invoiceNumber || id;
  const fy = getFY(invoice.invoiceDate);
  const customerName = (invoice.customer?.entityName || invoice.customer?.name || 'Invoice').replace(/[^a-zA-Z0-9]/g, '_');
  const filename = fy ? `${customerName}_Sales_Invoice_${fy}_${invNum}.pdf` : `Invoice_${invNum}.pdf`;
  doc.save(filename);
}

export default function BillView() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const printRef = useRef(null);
  const [invoice, setInvoice] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const pdfTriggered = useRef(false);

  useEffect(() => {
    (async () => {
      try {
        const [invRes, profRes] = await Promise.all([
          api.get(`/sales-invoices/${id}`),
          api.get('/company-profile'),
        ]);
        if (invRes.data.success) setInvoice(invRes.data.data);
        if (profRes.data.success && profRes.data.data) setProfile(profRes.data.data);
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  useEffect(() => {
    if (loading || !invoice || !profile || pdfTriggered.current) return;
    if (searchParams.get('pdf') === '1') {
      pdfTriggered.current = true;
      buildInvoicePDF(jsPDF, autoTable, invoice, profile, id, round2, amountInWords, getFinancialYear);
    }
  }, [loading, invoice, profile, id, searchParams]);

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadPDF = () => {
    if (!invoice || !profile) return;
    buildInvoicePDF(jsPDF, autoTable, invoice, profile, id, round2, amountInWords, getFinancialYear);
  };

  if (loading || !invoice) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-primary-600 border-r-transparent" />
      </div>
    );
  }

  const grandTotal = round2(Number(invoice.grandTotal));
  const paidAmount = round2(Number(invoice.paidAmount));
  const balance = round2(grandTotal - paidAmount);
  const invNum = invoice.invoiceNumber || id;

  return (
    <div className="max-w-4xl mx-auto">
      <div className="mb-4 flex gap-2 no-print">
        <Link to="/dashboard/bills" className="px-4 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 bg-white hover:bg-gray-50">Back to Bills</Link>
        <button type="button" onClick={handlePrint} className="px-4 py-2 bg-primary-600 text-white rounded-md text-sm font-medium hover:bg-primary-700">Print</button>
        <button type="button" onClick={handleDownloadPDF} className="px-4 py-2 bg-gray-600 text-white rounded-md text-sm font-medium hover:bg-gray-700">Download PDF</button>
      </div>

      {/* Layout matching Ahir_Anilbhai_Sales_Invoice_25_26_G2375.pdf - Chamunda Enterprise original */}
      <div ref={printRef} className="bg-white shadow rounded-lg p-6 print:shadow-none invoice-layout">
        {/* Top: Logo + Company | Right: SALES INVOICE + details */}
        <div className="flex justify-between items-start border-b-2 border-gray-800 pb-3 mb-3">
          <div className="flex items-start gap-3">
            <img src={LOGO_URL} alt="Chamunda Enterprise" className="h-16 w-auto object-contain" onError={(e) => { e.target.style.display = 'none'; }} />
            <div>
              <h1 className="text-lg font-bold text-gray-900 uppercase">{profile?.companyName || 'Chamunda Enterprise'}</h1>
              <p className="text-xs text-gray-700 leading-tight mt-0.5">{profile?.address}</p>
              <p className="text-xs text-gray-700">{profile?.city}, {profile?.state} - {profile?.pincode}</p>
              {profile?.gstin && <p className="text-xs text-gray-700 font-medium mt-0.5">GSTIN: {profile.gstin}</p>}
              {profile?.fssaiLicenseNumber && <p className="text-xs text-gray-700">FSSAI No: {profile.fssaiLicenseNumber}</p>}
            </div>
          </div>
          <div className="text-right">
            <h2 className="text-base font-bold text-gray-900 uppercase tracking-wide">Sales Invoice</h2>
            <p className="text-xs text-gray-600 mt-0.5">(Tax Invoice)</p>
            <table className="text-xs mt-2 text-right border-0">
              <tbody>
                <tr><td className="text-gray-600 pr-2 py-0.5">Invoice No.</td><td className="font-semibold">{invNum}</td></tr>
                <tr><td className="text-gray-600 pr-2 py-0.5">Date</td><td>{invoice.invoiceDate ? new Date(invoice.invoiceDate).toLocaleDateString('en-IN') : ''}</td></tr>
                <tr><td className="text-gray-600 pr-2 py-0.5">Due Date</td><td>{invoice.dueDate ? new Date(invoice.dueDate).toLocaleDateString('en-IN') : ''}</td></tr>
                {invoice.placeOfSupply && <tr><td className="text-gray-600 pr-2 py-0.5">Place of Supply</td><td>{invoice.placeOfSupply}</td></tr>}
                {invoice.referenceNumber && <tr><td className="text-gray-600 pr-2 py-0.5">Ref.</td><td>{invoice.referenceNumber}</td></tr>}
              </tbody>
            </table>
          </div>
        </div>

        {/* Bill To - Customer */}
        <div className="mb-3 pb-2 border-b border-gray-200">
          <p className="text-xs font-semibold text-gray-700 uppercase mb-1">Bill To</p>
          <p className="font-semibold text-gray-900">{invoice.customer?.entityName || invoice.customer?.name}</p>
          {invoice.billingAddress && <p className="text-sm text-gray-700">{invoice.billingAddress}</p>}
          {invoice.contactNumber && <p className="text-sm text-gray-700">Ph: {invoice.contactNumber}</p>}
        </div>

        {/* Items table - same structure as original PDF */}
        <table className="min-w-full border border-gray-300 text-sm">
          <thead className="bg-gray-100">
            <tr>
              <th className="border border-gray-300 px-2 py-1.5 text-left text-xs font-semibold text-gray-700">#</th>
              <th className="border border-gray-300 px-2 py-1.5 text-left text-xs font-semibold text-gray-700">Description of Goods</th>
              <th className="border border-gray-300 px-2 py-1.5 text-center text-xs font-semibold text-gray-700">HSN</th>
              <th className="border border-gray-300 px-2 py-1.5 text-right text-xs font-semibold text-gray-700">Qty</th>
              <th className="border border-gray-300 px-2 py-1.5 text-right text-xs font-semibold text-gray-700">Rate (₹)</th>
              <th className="border border-gray-300 px-2 py-1.5 text-right text-xs font-semibold text-gray-700">Discount (₹)</th>
              <th className="border border-gray-300 px-2 py-1.5 text-right text-xs font-semibold text-gray-700">Tax %</th>
              <th className="border border-gray-300 px-2 py-1.5 text-right text-xs font-semibold text-gray-700">Tax (₹)</th>
              <th className="border border-gray-300 px-2 py-1.5 text-right text-xs font-semibold text-gray-700">Amount (₹)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {(invoice.items || []).map((item, i) => (
              <tr key={i}>
                <td className="border border-gray-200 px-2 py-1.5">{i + 1}</td>
                <td className="border border-gray-200 px-2 py-1.5">{item.productName}</td>
                <td className="border border-gray-200 px-2 py-1.5 text-center">{item.hsn || '-'}</td>
                <td className="border border-gray-200 px-2 py-1.5 text-right">{Number(item.quantity)}</td>
                <td className="border border-gray-200 px-2 py-1.5 text-right">₹{Number(item.rate).toFixed(2)}</td>
                <td className="border border-gray-200 px-2 py-1.5 text-right">₹{Number(item.discountAmount).toFixed(2)}</td>
                <td className="border border-gray-200 px-2 py-1.5 text-right">{Number(item.taxPercent)}%</td>
                <td className="border border-gray-200 px-2 py-1.5 text-right">₹{Number(item.taxAmount).toFixed(2)}</td>
                <td className="border border-gray-200 px-2 py-1.5 text-right font-medium">₹{Number(item.lineTotal).toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* Totals + Amount in Words */}
        <div className="mt-3 flex justify-between gap-6">
          <div className="flex-1">
            <p className="text-xs font-semibold text-gray-700 mb-1">Amount in Words</p>
            <p className="text-sm text-gray-800 italic">{amountInWords(grandTotal)}</p>
          </div>
          <div className="w-56 space-y-1 text-sm">
            <div className="flex justify-between"><span>Subtotal</span><span>₹{round2(Number(invoice.subtotal)).toFixed(2)}</span></div>
            <div className="flex justify-between"><span>Total Discount</span><span>₹{round2(Number(invoice.totalDiscount)).toFixed(2)}</span></div>
            <div className="flex justify-between"><span>CGST</span><span>₹{round2(Number(invoice.cgstTotal)).toFixed(2)}</span></div>
            <div className="flex justify-between"><span>SGST</span><span>₹{round2(Number(invoice.sgstTotal)).toFixed(2)}</span></div>
            <div className="flex justify-between"><span>IGST</span><span>₹{round2(Number(invoice.igstTotal)).toFixed(2)}</span></div>
            <div className="flex justify-between"><span>Round Off</span><span>₹{round2(Number(invoice.roundOff)).toFixed(2)}</span></div>
            <div className="flex justify-between font-bold text-base border-t border-gray-300 pt-2 mt-1"><span>Grand Total</span><span>₹{grandTotal.toFixed(2)}</span></div>
            <div className="flex justify-between text-gray-600"><span>Paid</span><span>₹{paidAmount.toFixed(2)}</span></div>
            <div className="flex justify-between font-medium text-red-600"><span>Balance</span><span>₹{balance.toFixed(2)}</span></div>
          </div>
        </div>

        {profile?.termsAndConditions && (
          <div className="mt-4 pt-3 border-t border-gray-200 text-xs text-gray-600">
            <p className="font-semibold text-gray-700 mb-1">Terms & Conditions</p>
            <div className="whitespace-pre-wrap">{profile.termsAndConditions}</div>
          </div>
        )}

        {/* Signature block - as in original: For Chamunda Enterprise */}
        <div className="mt-6 pt-4 border-t border-gray-300 flex justify-between items-end">
          <div>
            {invoice.createdBy?.signatureImageUrl && <img src={invoice.createdBy.signatureImageUrl} alt="Signature" className="h-14 w-36 object-contain mb-1" />}
            <p className="text-xs font-semibold text-gray-800">Authorized Signatory</p>
            <p className="text-sm font-medium text-gray-900">{invoice.createdBy?.name}</p>
            <p className="text-xs font-semibold text-gray-700 mt-1">For Chamunda Enterprise</p>
          </div>
          {(profile?.customerCareMobile || profile?.customerCareEmail) && (
            <div className="text-right text-xs text-gray-600">
              {profile.customerCareMobile && <p>Customer Care: {profile.customerCareMobile}</p>}
              {profile.customerCareEmail && <p>{profile.customerCareEmail}</p>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

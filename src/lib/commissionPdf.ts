import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatDateTime, formatRupiah, shortOrderId } from './format';

export interface CommissionPdfStoreRecap {
  storeId: string;
  storeName: string;
  completedCount: number;
  productSales: number;
  totalCommission: number;
  unbilledCommission: number;
}

export interface CommissionPdfOrderRow {
  id: string;
  createdAt: string;
  storeName: string;
  subtotal: number;
  rate: number;
  commissionAmount: number;
  statusLabel: string;
}

export interface GenerateCommissionPdfInput {
  periodLabel: string;
  fileSlug: string;
  storeName?: string | null;
  storeRecap: CommissionPdfStoreRecap[];
  orders: CommissionPdfOrderRow[];
}

function formatRate(rate: number): string {
  if (!Number.isFinite(rate)) return '0%';
  return `${Number.isInteger(rate) ? rate : rate.toFixed(2).replace(/\.?0+$/, '')}%`;
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
}

/**
 * Generates and downloads a branded DepokLaris Commission Report PDF
 * directly in the browser (no popup/window.open, ready to share via WhatsApp).
 */
export function downloadCommissionPdf(input: GenerateCommissionPdfInput): string {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 14;
  const contentWidth = pageWidth - marginX * 2;
  const isSingleStore = Boolean(input.storeName);

  // Header banner
  doc.setFillColor(6, 95, 70); // #065F46
  doc.rect(0, 0, pageWidth, 30, 'F');
  doc.setFillColor(245, 158, 11); // #F59E0B accent bar
  doc.rect(0, 30, pageWidth, 2, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text('DepokLaris', marginX, 14);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(209, 250, 229);
  doc.text(
    isSingleStore
      ? 'Laporan & Rekap Komisi Penjualan Toko'
      : 'Laporan Rekap Komisi Platform',
    marginX,
    21
  );

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(255, 255, 255);
  doc.text(`Periode: ${input.periodLabel}`, pageWidth - marginX, 14, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(209, 250, 229);
  doc.text(`Dicetak: ${formatDateTime(new Date().toISOString())}`, pageWidth - marginX, 21, {
    align: 'right',
  });

  let cursorY = 40;

  // Store recipient line
  if (isSingleStore && input.storeName) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(100, 116, 139);
    doc.text('Ditujukan kepada Toko:', marginX, cursorY);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(30, 41, 59);
    doc.text(input.storeName, marginX, cursorY + 6);
    cursorY += 13;
  }

  // Totals
  const totalOrders = input.orders.length;
  const totalSales = input.orders.reduce((sum, o) => sum + o.subtotal, 0);
  const totalCommission = input.orders.reduce((sum, o) => sum + o.commissionAmount, 0);
  const totalUnbilled = input.storeRecap.reduce((sum, s) => sum + s.unbilledCommission, 0);

  // 4 Summary KPI Boxes
  const gap = 3;
  const boxW = (contentWidth - gap * 3) / 4;
  const boxH = 19;
  const kpis = [
    { label: 'Pesanan Selesai', value: String(totalOrders), accent: [30, 41, 59] as const },
    { label: 'Penjualan Produk', value: formatRupiah(totalSales), accent: [30, 41, 59] as const },
    { label: 'Total Komisi', value: formatRupiah(totalCommission), accent: [11, 138, 75] as const },
    { label: 'Belum Ditagih', value: formatRupiah(totalUnbilled), accent: [217, 119, 6] as const },
  ];

  kpis.forEach((kpi, idx) => {
    const x = marginX + idx * (boxW + gap);
    doc.setFillColor(236, 253, 245); // #ECFDF5
    doc.setDrawColor(209, 250, 229);
    doc.roundedRect(x, cursorY, boxW, boxH, 2.5, 2.5, 'FD');

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(kpi.label, x + 3.5, cursorY + 6.5);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(kpi.accent[0], kpi.accent[1], kpi.accent[2]);
    doc.text(kpi.value, x + 3.5, cursorY + 13.5);
  });

  cursorY += boxH + 8;

  // Store recap table (only when exporting all stores)
  if (!isSingleStore && input.storeRecap.length > 0) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(30, 41, 59);
    doc.text('Rekap Komisi per Toko', marginX, cursorY);
    cursorY += 3;

    autoTable(doc, {
      startY: cursorY,
      margin: { left: marginX, right: marginX },
      head: [
        [
          'Nama Toko',
          'Pesanan Selesai',
          'Total Penjualan',
          'Total Komisi',
          'Belum Ditagih',
        ],
      ],
      body: input.storeRecap.map((row) => [
        row.storeName,
        String(row.completedCount),
        formatRupiah(row.productSales),
        formatRupiah(row.totalCommission),
        formatRupiah(row.unbilledCommission),
      ]),
      styles: {
        font: 'helvetica',
        fontSize: 8.5,
        cellPadding: 2.8,
        textColor: [30, 41, 59],
        lineColor: [226, 232, 240],
        lineWidth: 0.2,
      },
      headStyles: {
        fillColor: [236, 253, 245],
        textColor: [6, 95, 70],
        fontStyle: 'bold',
      },
      columnStyles: {
        1: { halign: 'right' },
        2: { halign: 'right' },
        3: { halign: 'right', fontStyle: 'bold', textColor: [11, 138, 75] },
        4: { halign: 'right', fontStyle: 'bold', textColor: [217, 119, 6] },
      },
    });

    const lastY = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY;
    cursorY = (lastY ?? cursorY + 20) + 9;
  }

  // Detail orders table
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(30, 41, 59);
  doc.text('Detail Pesanan Selesai', marginX, cursorY);
  cursorY += 3;

  autoTable(doc, {
    startY: cursorY,
    margin: { left: marginX, right: marginX },
    head: [
      [
        'Kode Order',
        'Tanggal',
        ...(isSingleStore ? [] : ['Toko']),
        'Subtotal Produk',
        'Rate',
        'Komisi',
        'Status',
      ],
    ],
    body: input.orders.map((o) => [
      shortOrderId(o.id),
      formatDateTime(o.createdAt),
      ...(isSingleStore ? [] : [o.storeName]),
      formatRupiah(o.subtotal),
      formatRate(o.rate),
      formatRupiah(o.commissionAmount),
      o.statusLabel,
    ]),
    foot: [
      [
        'TOTAL',
        '',
        ...(isSingleStore ? [] : ['']),
        formatRupiah(totalSales),
        '',
        formatRupiah(totalCommission),
        '',
      ],
    ],
    styles: {
      font: 'helvetica',
      fontSize: 8.2,
      cellPadding: 2.6,
      textColor: [30, 41, 59],
      lineColor: [226, 232, 240],
      lineWidth: 0.2,
    },
    headStyles: {
      fillColor: [6, 95, 70],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    footStyles: {
      fillColor: [236, 253, 245],
      textColor: [6, 95, 70],
      fontStyle: 'bold',
    },
    columnStyles: isSingleStore
      ? {
          2: { halign: 'right' },
          3: { halign: 'right' },
          4: { halign: 'right', fontStyle: 'bold', textColor: [11, 138, 75] },
          5: { halign: 'center' },
        }
      : {
          3: { halign: 'right' },
          4: { halign: 'right' },
          5: { halign: 'right', fontStyle: 'bold', textColor: [11, 138, 75] },
          6: { halign: 'center' },
        },
    didDrawPage: (data) => {
      const pageNum = data.pageNumber;
      const totalPages = doc.getNumberOfPages();
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(100, 116, 139);
      doc.text(
        'DepokLaris — Marketplace UMKM Kota Depok',
        marginX,
        pageHeight - 8
      );
      doc.text(
        `Halaman ${pageNum} dari ${totalPages}`,
        pageWidth - marginX,
        pageHeight - 8,
        { align: 'right' }
      );
    },
  });

  // Closing note for single-store statement
  const finalY =
    (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? cursorY;
  if (isSingleStore && finalY < pageHeight - 28) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    doc.text(
      'Catatan: Komisi dihitung hanya dari subtotal produk pesanan berstatus selesai (ongkir tidak termasuk).',
      marginX,
      finalY + 9
    );
    doc.text(
      'Mohon konfirmasi pembayaran komisi kepada Admin DepokLaris. Terima kasih atas kerja samanya!',
      marginX,
      finalY + 14
    );
  }

  const storePart = input.storeName ? `-${slugify(input.storeName)}` : '';
  const filename = `komisi-depoklaris${storePart}-${slugify(input.fileSlug)}.pdf`;
  doc.save(filename);
  return filename;
}

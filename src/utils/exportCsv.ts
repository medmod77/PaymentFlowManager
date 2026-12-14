import { MeetingMinutes, PurchaseRequest, CashRequisition } from '../types';

/**
 * Exports Meeting Minutes rows to a clean, Persian-encoded CSV file
 * compatible directly with Microsoft Excel, LibreOffice, and ERP accounting software.
 * Uses UTF-8 BOM (\uFEFF) to ensure Persian letters render properly without mojibake.
 */
export function exportMeetingMinutesToCSV(
  meeting: MeetingMinutes,
  requests: PurchaseRequest[]
): void {
  const meetingItems = requests.filter((r) => meeting.itemIds.includes(r.id));

  const headers = [
    'شماره صورت‌جلسه',
    'تاریخ جلسه',
    'ردیف',
    'کد رهگیری',
    'نام کالا و خدمات',
    'دسته‌بندی',
    'واحد متقاضی',
    'تعداد درخواستی انبار',
    'واحد سنجش',
    'مقدار خرید قطعی',
    'نام تامین‌کننده',
    'قیمت واحد (تومان)',
    'مبلغ کل (تومان)',
    'شماره فاکتور/پیش‌فاکتور',
    'نحوه پرداخت',
    'اولویت پرداخت',
    'تایید مدیر کارخانه',
    'تاریخ تایید مدیر',
    'کارشناس ثبت مالی',
    'توضیحات مالی',
  ];

  const rows = meetingItems.map((item, index) => {
    const qty = item.financeDetails.purchasedQty || item.requestedQty;
    const unitPrice = item.financeDetails.unitPrice || 0;
    const totalPrice = item.financeDetails.totalPrice || qty * unitPrice;

    return [
      `"${meeting.meetingNumber}"`,
      `"${meeting.meetingDate}"`,
      index + 1,
      `"${item.trackingCode}"`,
      `"${(item.title || '').replace(/"/g, '""')}"`,
      `"${item.category}"`,
      `"${item.department}"`,
      item.requestedQty,
      `"${item.unit}"`,
      qty,
      `"${(item.financeDetails.supplierName || 'تعیین نشده').replace(/"/g, '""')}"`,
      unitPrice,
      totalPrice,
      `"${item.financeDetails.invoiceNumber || ''}"`,
      `"${item.financeDetails.paymentMethod || ''}"`,
      `"${item.financeDetails.paymentPriority || ''}"`,
      `"${item.managerApproval.managerName || ''}"`,
      `"${item.managerApproval.approvedAt || ''}"`,
      `"${item.financeDetails.financeOfficerName || ''}"`,
      `"${(item.financeDetails.financeNotes || '').replace(/"/g, '""')}"`,
    ];
  });

  // Calculate sum row
  const grandTotal = meetingItems.reduce(
    (sum, item) => sum + (item.financeDetails.totalPrice || 0),
    0
  );

  const totalRow = [
    `"جمع کل صورت‌جلسه"`,
    `""`,
    `""`,
    `""`,
    `"${meetingItems.length} قلم کالا"`,
    `""`,
    `""`,
    `""`,
    `""`,
    `""`,
    `""`,
    `""`,
    grandTotal,
    `""`,
    `""`,
    `""`,
    `""`,
    `""`,
    `""`,
    `""`,
  ];

  const csvContent =
    '\uFEFF' + // UTF-8 BOM for Microsoft Excel Persian text rendering
    [headers.join(','), ...rows.map((e) => e.join(',')), totalRow.join(',')].join('\r\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  const cleanFileName = `صورت‌جلسه_${meeting.meetingNumber.replace(/[\/\\]/g, '-')}_${meeting.meetingDate.replace(/[\/\\]/g, '-')}.csv`;
  link.setAttribute('download', cleanFileName);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Exports all completed purchases across the system to CSV for Accounting & Auditing
 */
export function exportAllPurchasesToCSV(requests: PurchaseRequest[]): void {
  const headers = [
    'کد رهگیری',
    'وضعیت چرخه',
    'نام کالا و خدمات',
    'دسته‌بندی',
    'واحد متقاضی',
    'تعداد درخواستی',
    'واحد سنجش',
    'مقدار خرید قطعی',
    'نام تامین‌کننده',
    'قیمت واحد (تومان)',
    'مبلغ کل (تومان)',
    'شماره فاکتور',
    'روش پرداخت',
    'اولویت پرداخت',
    'تاریخ درخواست',
    'مسئول انبار',
    'مدیر تاییدکننده',
    'کارشناس مالی',
  ];

  const rows = requests.map((item) => {
    const qty = item.financeDetails.purchasedQty || item.requestedQty;
    const unitPrice = item.financeDetails.unitPrice || 0;
    const totalPrice = item.financeDetails.totalPrice || qty * unitPrice;

    return [
      `"${item.trackingCode}"`,
      `"${item.status}"`,
      `"${(item.title || '').replace(/"/g, '""')}"`,
      `"${item.category}"`,
      `"${item.department}"`,
      item.requestedQty,
      `"${item.unit}"`,
      qty,
      `"${(item.financeDetails.supplierName || 'تعیین نشده').replace(/"/g, '""')}"`,
      unitPrice,
      totalPrice,
      `"${item.financeDetails.invoiceNumber || ''}"`,
      `"${item.financeDetails.paymentMethod || ''}"`,
      `"${item.financeDetails.paymentPriority || ''}"`,
      `"${item.requestedDate}"`,
      `"${item.registeredBy}"`,
      `"${item.managerApproval.managerName || ''}"`,
      `"${item.financeDetails.financeOfficerName || ''}"`,
    ];
  });

  const csvContent =
    '\uFEFF' +
    [headers.join(','), ...rows.map((e) => e.join(','))].join('\r\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', `گزارش_جامع_خرید_و_تدارکات_کارخانه.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Exports Cash Requisitions Meeting Minutes (واریز مستقیم توسط خزانه‌داری تهران)
 * Formatted for Tehran HQ treasury and accounting software import.
 */
export function exportCashMeetingMinutesToCSV(
  meeting: MeetingMinutes,
  cashRequisitions: CashRequisition[]
): void {
  const items = cashRequisitions.filter(
    (c) => (meeting.cashItemIds || []).includes(c.id) || (meeting.itemIds || []).includes(c.id)
  );

  const headers = [
    'شماره صورت‌جلسه',
    'تاریخ جلسه',
    'ردیف',
    'کد رهگیری',
    'شرح و ادله درخواست وجه',
    'واحد متقاضی',
    'ذینفع / تامین‌کننده',
    'شماره شبا',
    'بانک عامل',
    'مبلغ درخواستی (تومان)',
    'رتبه اولویت',
    'فوریت زمانی',
    'تاثیر بر خط تولید',
    'نحوه تسویه',
    'سررسید واریز',
    'وضعیت تایید مدیر',
    'شماره نامه ارسالی به تهران',
  ];

  const rows = items.map((item, index) => {
    return [
      `"${meeting.meetingNumber}"`,
      `"${meeting.meetingDate}"`,
      index + 1,
      `"${item.trackingCode}"`,
      `"${(item.title + ' - ' + (item.reason || '')).replace(/"/g, '""')}"`,
      `"${item.department}"`,
      `"${(item.beneficiaryName || '').replace(/"/g, '""')}"`,
      `"${item.shebaNumber || ''}"`,
      `"${item.bankName || ''}"`,
      item.amountTomans,
      `"${item.priorityRank === 'A_CRITICAL' ? 'رتبه A (بحرانی)' : item.priorityRank === 'B_HIGH' ? 'رتبه B (بالا)' : 'رتبه C (عادی)'}"`,
      `"${item.urgency === 'EMERGENCY' ? 'بحرانی' : item.urgency === 'HIGH' ? 'بالا' : 'عادی'}"`,
      `"${item.productionImpact === 'FULL_STOP' ? 'توقف کامل خط' : item.productionImpact === 'NEXT_SHIFT_RISK' ? 'ریسک شیفت بعد' : 'افت راندمان/عادی'}"`,
      `"مستقیم توسط خزانه‌داری دفتر مرکزی تهران واریز می‌گردد"`,
      `"${item.dueDate}"`,
      `"${item.status === 'APPROVED_BY_MANAGER' || item.status === 'SENT_TO_TEHRAN' ? 'تایید مدیر کارخانه' : 'در انتظار تایید'}"`,
      `"${item.tehranLetterNo || meeting.trackingLetterNo || ''}"`,
    ];
  });

  const grandTotal = items.reduce((sum, item) => sum + item.amountTomans, 0);

  const totalRow = [
    `"جمع کل درخواست‌های وجه تهران"`,
    `""`,
    `""`,
    `""`,
    `"${items.length} فقره درخواست وجه"`,
    `""`,
    `""`,
    `""`,
    `""`,
    grandTotal,
    `""`,
    `""`,
    `""`,
    `"واریز مستقیم از تهران"`,
    `""`,
    `""`,
    `""`,
  ];

  const csvContent =
    '\uFEFF' +
    [headers.join(','), ...rows.map((e) => e.join(',')), totalRow.join(',')].join('\r\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  const cleanFileName = `صورت‌جلسه_درخواست_وجه_تهران_${meeting.meetingNumber.replace(/[\/\\]/g, '-')}.csv`;
  link.setAttribute('download', cleanFileName);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Exports Supplier Performance Ledger to CSV
 */
export function exportSupplierPerformanceToCSV(
  suppliers: Array<{
    name: string;
    totalSpend: number;
    orderCount: number;
    percentShare: number;
    categories: string[];
  }>
): void {
  const headers = [
    'رتبه',
    'نام تامین‌کننده / شرکت همکار',
    'مجموع گردش مالی (تومان)',
    'تعداد سفارش‌های خرید',
    'سهم از کل تدارکات (درصد)',
    'دسته‌بندی اقلام تامین‌شده',
  ];

  const rows = suppliers.map((sup, idx) => [
    idx + 1,
    `"${(sup.name || '').replace(/"/g, '""')}"`,
    sup.totalSpend,
    sup.orderCount,
    `"${sup.percentShare.toFixed(1)}%"`,
    `"${(sup.categories || []).join('، ').replace(/"/g, '""')}"`,
  ]);

  const csvContent =
    '\uFEFF' +
    [headers.join(','), ...rows.map((e) => e.join(','))].join('\r\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', `عملکرد_تامین‌کنندگان_کارخانه.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}


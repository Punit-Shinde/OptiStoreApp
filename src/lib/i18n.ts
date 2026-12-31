export type AppLanguage = 'en_simple' | 'hinglish';

export interface Translations {
  navigation: {
    home: string;
    pos: string;
    inventory: string;
    register: string;
    khata: string;
    staff: string;
    accounts: string;
    reports: string;
  };
  pos: {
    searchPlaceholder: string;
    quickAdd: string;
    quickAddHint: string;
    chargeButton: string;
    cashTendered: string;
    upiTendered: string;
    khataCredit: string;
    changeDue: string;
  };
  register: {
    shiftActive: string;
    noShift: string;
    reconcileBtn: string;
    openShiftBtn: string;
    expectedCash: string;
    actualCounted: string;
    differenceShort: (amount: string) => string;
    differenceSurplus: (amount: string) => string;
  };
  khata: {
    toReceive: string;
    toPay: string;
    giveCreditBtn: string;
    gotPaymentBtn: string;
    dueBalance: (balance: string) => string;
    advanceBalance: (balance: string) => string;
    sendReminder: string;
  };
  inventory: {
    allStock: string;
    lowStock: string;
    rawMaterials: string;
    assemblies: string;
    produceBtn: string;
    batchSize: string;
  };
  payroll: {
    present: string;
    halfDay: string;
    absent: string;
    payAdvance: string;
    settleSalary: string;
  };
  accounting: {
    totalSales: string;
    purchaseCost: string;
    operatingExpenses: string;
    netProfit: string;
    gstPayable: string;
  };
  alerts: {
    cartEmptyTitle: string;
    cartEmptyMsg: string;
    shiftRequiredTitle: string;
    shiftRequiredMsg: string;
    saleSuccessToast: (invNum: string, totalAmt: string) => string;
  };
  search: {
    placeholder: string;
  };
  /** The card at the top of each page */
  hero: {
    /** Under the app name in the header */
    app: string;
    billing: string;
    bills: string;
    billsNote: string;
    stock: string;
    khata: string;
    register: string;
    staff: string;
    accounts: string;
    reports: string;
    morning: string;
    afternoon: string;
    evening: string;
  };
}

export const TRANSLATIONS: Record<AppLanguage, Translations> = {
  en_simple: {
    navigation: {
      home: 'Home',
      pos: 'POS',
      inventory: 'Stock',
      register: 'Register',
      khata: 'Khata',
      staff: 'Staff',
      accounts: 'Accounts',
      reports: 'Reports',
    },
    pos: {
      searchPlaceholder: 'Search products, scan barcode...',
      quickAdd: 'Quick Items',
      quickAddHint: 'Tap any item to start a bill',
      chargeButton: 'Charge',
      cashTendered: 'Cash Tendered',
      upiTendered: 'UPI / Online',
      khataCredit: 'Customer Khata',
      changeDue: 'Change Return',
    },
    register: {
      shiftActive: 'Register Shift Active',
      noShift: 'No Shift Open',
      reconcileBtn: 'Reconcile & Close Shift',
      openShiftBtn: 'Open New Shift',
      expectedCash: 'Expected Cash',
      actualCounted: 'Actual Counted',
      differenceShort: (amount: string) => `Shortage: -${amount}`,
      differenceSurplus: (amount: string) => `Surplus: +${amount}`,
    },
    khata: {
      toReceive: 'Total to Receive (Lena Hai)',
      toPay: 'Total to Pay (Dena Hai)',
      giveCreditBtn: 'Give Credit (Udhar Diya)',
      gotPaymentBtn: 'Got Payment (Jama Kiya)',
      dueBalance: (balance: string) => `Due: ${balance}`,
      advanceBalance: (balance: string) => `Advance: ${balance}`,
      sendReminder: 'Send WhatsApp Reminder',
    },
    inventory: {
      allStock: 'All Stock',
      lowStock: 'Low Stock',
      rawMaterials: 'Raw Materials',
      assemblies: 'Finished Assemblies',
      produceBtn: 'Produce Assembly',
      batchSize: 'Batch Production Size',
    },
    payroll: {
      present: 'P (Full)',
      halfDay: 'H (Half)',
      absent: 'A (Absent)',
      payAdvance: 'Pay Advance',
      settleSalary: 'Settle Salary',
    },
    accounting: {
      totalSales: 'Total Sales',
      purchaseCost: 'Purchase Cost (COGS)',
      operatingExpenses: 'Operating Expenses',
      netProfit: 'Net Profit',
      gstPayable: 'Net GST to Pay',
    },
    alerts: {
      cartEmptyTitle: 'Empty Cart',
      cartEmptyMsg: 'Please add items to cart before checkout.',
      shiftRequiredTitle: 'Cash Register Shift Required',
      shiftRequiredMsg: 'You must open a register shift with an opening float before accepting cash payments.',
      saleSuccessToast: (invNum: string, totalAmt: string) => `Sale #${invNum} for ${totalAmt} completed!`,
    },
    search: {
      placeholder: 'Search all options, settings & modules...',
    },
    hero: {
      app: 'Billing, stock and khata',
      billing: 'Add items and take payment',
      bills: 'Bills',
      billsNote: 'Past bills, returns and dues',
      stock: 'Products, prices and stock levels',
      khata: 'Who owes you, and who you owe',
      register: 'Cash in your drawer',
      staff: 'Attendance and salaries',
      accounts: 'Profit, GST and expenses',
      reports: 'Based on your completed sales',
      morning: 'Good morning',
      afternoon: 'Good afternoon',
      evening: 'Good evening',
    },
  },

  hinglish: {
    navigation: {
      home: 'Home',
      pos: 'Bikri (POS)',
      inventory: 'Stock (Inventory)',
      register: 'Galla (Register)',
      khata: 'Khata (CRM)',
      staff: 'Staff',
      accounts: 'Hisab (Accounts)',
      reports: 'Reports',
    },
    pos: {
      searchPlaceholder: 'Items khojein, barcode scan karein...',
      quickAdd: 'Jaldi Bikne Wale Items',
      quickAddHint: 'Bill shuru karne ke liye kisi item par tap karein',
      chargeButton: 'Payment Lein',
      cashTendered: 'Cash Mila',
      upiTendered: 'UPI / Online Payment',
      khataCredit: 'Udhar Khata (Credit)',
      changeDue: 'Wapas Dene Hain (Change)',
    },
    register: {
      shiftActive: 'Shift Chalu Hai (Active)',
      noShift: 'Koi Shift Chalu Nahi Hai',
      reconcileBtn: 'Galla Milayein Aur Shift Band Karein',
      openShiftBtn: 'Nayi Shift Kholein',
      expectedCash: 'Galle me Hona Chahiye',
      actualCounted: 'Gine Hue Rupaye',
      differenceShort: (amount: string) => `Kam Pade: -${amount}`,
      differenceSurplus: (amount: string) => `Jyada Nikle: +${amount}`,
    },
    khata: {
      toReceive: 'Market se Lena Hai (To Receive)',
      toPay: 'Supplier ko Dena Hai (To Pay)',
      giveCreditBtn: 'Udhar Diya (Debit)',
      gotPaymentBtn: 'Jama Kiya (Credit)',
      dueBalance: (balance: string) => `Lena Baki: ${balance}`,
      advanceBalance: (balance: string) => `Advance Jama: ${balance}`,
      sendReminder: 'WhatsApp Reminder Bhejein',
    },
    inventory: {
      allStock: 'Sabhi Items',
      lowStock: 'Khatam Hone Wala Stock',
      rawMaterials: 'Kacha Maal (Raw Materials)',
      assemblies: 'Taiyar Maal (Assemblies)',
      produceBtn: 'Maal Banayein (Produce)',
      batchSize: 'Kitna Maal Banana Hai',
    },
    payroll: {
      present: 'P (Pura Din)',
      halfDay: 'H (Aadha Din)',
      absent: 'A (Chutti)',
      payAdvance: 'Advance Kharcha',
      settleSalary: 'Tankhwah Hisab',
    },
    accounting: {
      totalSales: 'Kul Bikri (Sales)',
      purchaseCost: 'Kharid Lagat (COGS)',
      operatingExpenses: 'Dukaan ke Kharche',
      netProfit: 'Asli Munafa (In-Hand Profit)',
      gstPayable: 'Sarkar ko Bharna GST',
    },
    alerts: {
      cartEmptyTitle: 'Cart Khali Hai',
      cartEmptyMsg: 'Payment lene se pehle bill me item add karein.',
      shiftRequiredTitle: 'Shift Kholna Zaroori Hai',
      shiftRequiredMsg: 'Cash lene se pehle register shift open karein.',
      saleSuccessToast: (invNum: string, totalAmt: string) => `Bill #${invNum} (${totalAmt}) safalta se ban gaya!`,
    },
    search: {
      placeholder: 'Sabhi features, settings aur options khojein...',
    },
    hero: {
      app: 'Billing, stock aur khata',
      billing: 'Item jodein aur payment lein',
      bills: 'Bills',
      billsNote: 'Purane bill, return aur baaki',
      stock: 'Items, daam aur stock',
      khata: 'Kisse lena hai, kisko dena hai',
      register: 'Galle ka cash',
      staff: 'Hazri aur salary',
      accounts: 'Munafa, GST aur kharcha',
      reports: 'Poori hui bikri ke hisab se',
      morning: 'Suprabhat',
      afternoon: 'Namaste',
      evening: 'Shubh sandhya',
    },
  },
};

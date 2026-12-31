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
      pos: 'Billing',
      inventory: 'Stock',
      register: 'Cash',
      khata: 'Khata',
      staff: 'Staff',
      accounts: 'Accounts',
      reports: 'Reports',
    },
    pos: {
      searchPlaceholder: 'Search or scan an item...',
      quickAdd: 'Quick Items',
      quickAddHint: 'Tap an item to start a bill',
      chargeButton: 'Take Payment',
      cashTendered: 'Cash',
      upiTendered: 'UPI',
      khataCredit: 'Udhar (Khata)',
      changeDue: 'Give Back',
    },
    register: {
      shiftActive: 'Cash drawer is open',
      noShift: 'Cash drawer is not open',
      reconcileBtn: 'Count Cash and Close',
      openShiftBtn: 'Open Cash Drawer',
      expectedCash: 'Should be',
      actualCounted: 'You counted',
      differenceShort: (amount: string) => `Less cash: -${amount}`,
      differenceSurplus: (amount: string) => `Extra cash: +${amount}`,
    },
    khata: {
      toReceive: 'You will get',
      toPay: 'You will pay',
      giveCreditBtn: 'Give Udhar',
      gotPaymentBtn: 'Got Payment',
      dueBalance: (balance: string) => `Due: ${balance}`,
      advanceBalance: (balance: string) => `Advance: ${balance}`,
      sendReminder: 'Send Reminder on WhatsApp',
    },
    inventory: {
      allStock: 'All Stock',
      lowStock: 'Low Stock',
      rawMaterials: 'Raw Materials',
      assemblies: 'Items I Make',
      produceBtn: 'Make Items',
      batchSize: 'How many to make',
    },
    payroll: {
      present: 'P (Full day)',
      halfDay: 'H (Half day)',
      absent: 'A (Absent)',
      payAdvance: 'Pay Advance',
      settleSalary: 'Pay Salary',
    },
    accounting: {
      totalSales: 'Total sales',
      purchaseCost: 'Cost of items sold',
      operatingExpenses: 'Expenses',
      netProfit: 'Final profit',
      gstPayable: 'GST to pay',
    },
    alerts: {
      cartEmptyTitle: 'No Items Yet',
      cartEmptyMsg: 'Add an item to the bill first.',
      shiftRequiredTitle: 'Cash Drawer Not Open',
      shiftRequiredMsg: 'Open the cash drawer and enter your starting cash before you take cash.',
      saleSuccessToast: (invNum: string, totalAmt: string) => `Bill #${invNum} for ${totalAmt} is saved.`,
    },
    search: {
      placeholder: 'Search the app',
    },
    hero: {
      app: 'Billing and stock',
      billing: 'Add items and take payment',
      bills: 'Bills',
      billsNote: 'Old bills, returns and unpaid bills',
      stock: 'Products, prices and how much is left',
      khata: 'Who owes you, and who you owe',
      register: 'Cash in your drawer',
      staff: 'Attendance and salaries',
      accounts: 'Profit, GST and expenses',
      reports: 'From your paid bills',
      morning: 'Good morning',
      afternoon: 'Good afternoon',
      evening: 'Good evening',
    },
  },

  hinglish: {
    navigation: {
      home: 'Home',
      pos: 'Billing',
      inventory: 'Stock',
      register: 'Galla',
      khata: 'Khata',
      staff: 'Staff',
      accounts: 'Hisab',
      reports: 'Reports',
    },
    pos: {
      searchPlaceholder: 'Item dhoondein ya scan karein...',
      quickAdd: 'Jaldi Bikne Wale',
      quickAddHint: 'Bill banane ke liye item par tap karein',
      chargeButton: 'Payment Lein',
      cashTendered: 'Cash',
      upiTendered: 'UPI',
      khataCredit: 'Udhar (Khata)',
      changeDue: 'Wapas Dena Hai',
    },
    register: {
      shiftActive: 'Galla khula hai',
      noShift: 'Galla band hai',
      reconcileBtn: 'Cash Ginein aur Band Karein',
      openShiftBtn: 'Galla Kholein',
      expectedCash: 'Itna hona chahiye',
      actualCounted: 'Aapne gina',
      differenceShort: (amount: string) => `Kam cash: -${amount}`,
      differenceSurplus: (amount: string) => `Zyada cash: +${amount}`,
    },
    khata: {
      toReceive: 'Lena hai',
      toPay: 'Dena hai',
      giveCreditBtn: 'Udhar Diya',
      gotPaymentBtn: 'Payment Mila',
      dueBalance: (balance: string) => `Baaki: ${balance}`,
      advanceBalance: (balance: string) => `Advance: ${balance}`,
      sendReminder: 'WhatsApp Par Yaad Dilayein',
    },
    inventory: {
      allStock: 'Sab Items',
      lowStock: 'Kam Stock',
      rawMaterials: 'Kaccha Maal',
      assemblies: 'Banaya Hua Maal',
      produceBtn: 'Maal Banayein',
      batchSize: 'Kitna banana hai',
    },
    payroll: {
      present: 'P (Poora din)',
      halfDay: 'H (Aadha din)',
      absent: 'A (Chutti)',
      payAdvance: 'Advance Dein',
      settleSalary: 'Salary Dein',
    },
    accounting: {
      totalSales: 'Kul bikri',
      purchaseCost: 'Bike hue maal ka kharid daam',
      operatingExpenses: 'Kharcha',
      netProfit: 'Asli munafa',
      gstPayable: 'GST bharna hai',
    },
    alerts: {
      cartEmptyTitle: 'Bill Khali Hai',
      cartEmptyMsg: 'Pehle bill mein item jodein.',
      shiftRequiredTitle: 'Galla Band Hai',
      shiftRequiredMsg: 'Cash lene se pehle galla kholein aur shuru ka cash likhein.',
      saleSuccessToast: (invNum: string, totalAmt: string) => `Bill #${invNum} (${totalAmt}) ban gaya.`,
    },
    search: {
      placeholder: 'App mein dhoondein',
    },
    hero: {
      app: 'Billing aur stock',
      billing: 'Item jodein aur payment lein',
      bills: 'Bills',
      billsNote: 'Purane bill, return aur baaki',
      stock: 'Items, daam aur stock',
      khata: 'Kisse lena hai, kisko dena hai',
      register: 'Galle ka cash',
      staff: 'Hazri aur salary',
      accounts: 'Munafa, GST aur kharcha',
      reports: 'Paid bills ke hisab se',
      morning: 'Good morning',
      afternoon: 'Namaste',
      evening: 'Good evening',
    },
  },
};

import { useStore } from 'zustand';
import { createStore } from 'zustand/vanilla';
import type { AppFeatureFlags } from './businessConfig';
import type { PrimaryTab } from './store';

/**
 * The product tours. A step names a button by its `target`, which the page marks with `tourRef`.
 * A tour only shows and explains: it never presses, saves, sends or deletes anything.
 */

/** What decides which steps make sense right now */
export interface TourContext {
  flags: AppFeatureFlags;
  isDrawerOpen: boolean;
}

export interface TourStep {
  /** The marked button to point at. Without one, or when it is not on screen, the card shows in the centre. */
  target?: string;
  title: string;
  text: string;
  /** The page shown behind the step. Without one, the page stays as it is. */
  tab?: PrimaryTab;
  /** The window the button is in. Without one it is on the page itself. */
  window?: 'search' | 'assistant';
  /** Leaves the step out when it does not apply, such as for a feature that is turned off */
  when?: (context: TourContext) => boolean;
}

export type TourId =
  | 'firstDay'
  | 'search'
  | 'assistant'
  | 'home'
  | 'billing'
  | 'stock'
  | 'khata'
  | 'cash'
  | 'staff'
  | 'accounts'
  | 'reports';

export interface Tour {
  id: TourId;
  title: string;
  detail: string;
  steps: TourStep[];
  /** Leaves the whole tour out */
  when?: (context: TourContext) => boolean;
}

// Stage 5
const FIRST_DAY: TourStep[] = [
  {
    tab: 'Home',
    title: 'Welcome to OptiStore',
    text: 'This short tour shows you how to start. It only shows things: nothing is added or saved.',
  },
  {
    target: 'corner.menu',
    title: 'The menu',
    text: 'This round button opens every page: Billing, Stock, Reports and more.',
  },
  {
    tab: 'Inventory',
    target: 'stock.add',
    title: 'Add your first product',
    text: 'On the Stock page, tap Add Product. Enter the name, the price and how many you have.',
  },
  {
    tab: 'Home',
    target: 'home.drawer',
    title: 'Open the cash drawer',
    text: 'Tap Open here each morning and enter the cash you have. You need this before you take cash.',
    when: ({ flags, isDrawerOpen }) => flags.enableCashRegister && !isDrawerOpen,
  },
  {
    tab: 'POS',
    target: 'billing.quick',
    title: 'Make your first bill',
    text: 'On the Billing page, your products show here. Tap one to add it to the bill, then tap Take Payment.',
  },
  {
    tab: 'Home',
    target: 'corner.search',
    title: 'Search',
    text: 'Cannot find something? Tap here and type what you need, such as printer or backup.',
  },
  {
    tab: 'Home',
    target: 'corner.assistant',
    title: 'Store Assistant',
    text: 'Tap to ask about your store in your own words. Hold the button to speak.',
  },
  {
    tab: 'Home',
    target: 'header.account',
    title: 'See a tour again',
    text: 'Tap your picture, then Help. All the tours are in Product Tours.',
  },
];

// Stage 6
const SEARCH: TourStep[] = [
  {
    tab: 'Home',
    target: 'corner.search',
    title: 'Search button',
    text: 'Tap this button to find any page or setting in the app.',
  },
  {
    target: 'search.box',
    window: 'search',
    title: 'Search box',
    text: 'Type what you need in a word or two, such as add product, printer or backup.',
  },
  {
    target: 'search.categories',
    window: 'search',
    title: 'Categories',
    text: 'Tap one, such as Billing or Stock, to see only that part. Swipe sideways for more.',
  },
  {
    target: 'search.results',
    window: 'search',
    title: 'Results',
    text: 'Common jobs show first, and change as you type. Tap one to open its page.',
  },
  {
    target: 'search.close',
    window: 'search',
    title: 'Close search',
    text: 'Tap the cross to close Search and go back to your page.',
  },
];
const ASSISTANT: TourStep[] = [
  {
    tab: 'Home',
    target: 'corner.assistant',
    title: 'Assistant button',
    text: 'Tap this button to type your question. Hold it to speak, and the answer is read aloud.',
  },
  {
    target: 'assistant.switch',
    window: 'assistant',
    title: 'Switch assistant',
    text: 'Tap the name at the top to pick another assistant. Each one knows its own part of the shop and has its own chats.',
  },
  {
    target: 'assistant.questions',
    window: 'assistant',
    title: 'Ready questions',
    text: 'A new chat starts with ready questions. Tap one to ask it without typing.',
  },
  {
    target: 'assistant.box',
    window: 'assistant',
    title: 'Message box and @',
    text: 'Type your question here. Type @ to pick a saved name from a list.',
  },
  {
    target: 'assistant.commands',
    window: 'assistant',
    title: 'All commands with /',
    text: 'Tap the slash button, or type / in an empty box, to see everything the assistant can do.',
  },
  {
    target: 'assistant.plus',
    window: 'assistant',
    title: 'The + button',
    text: 'Add a photo, such as a supplier bill, or mention a name. Search the Web opens your browser.',
  },
  {
    target: 'assistant.model',
    window: 'assistant',
    title: 'Choose who answers',
    text: 'Tap here to pick the Store Assistant, which needs no download, or an AI model that runs on a phone with enough memory.',
  },
  {
    target: 'assistant.model',
    window: 'assistant',
    title: 'Reply style',
    text: 'The same menu has the reply style, from Concise to Detailed. It is only for replies an AI model writes.',
  },
  {
    target: 'assistant.model',
    window: 'assistant',
    title: 'AI Settings',
    text: 'Open AI Settings from this menu. Choose what Local AI remembers, how many days chats are kept, and write your shop notes.',
  },
  {
    target: 'assistant.mic',
    window: 'assistant',
    title: 'Mic and language',
    text: 'Tap the mic to speak, then check the words before you send. The button next to it changes between English and Hindi.',
  },
  {
    target: 'assistant.chats',
    window: 'assistant',
    title: 'Past chats and New chat',
    text: 'The clock button shows your past chats. The pencil button starts a new chat.',
  },
  {
    window: 'assistant',
    title: 'You confirm every change',
    text: 'When you ask for a change to your records, the assistant shows it first. Nothing is saved until you confirm.',
  },
];

// Stage 7
const HOME: TourStep[] = [
  {
    tab: 'Home',
    target: 'home.sales',
    title: "Today's sales",
    text: 'Your sales today without GST, the number of bills, and what you sold yesterday.',
  },
  {
    tab: 'Home',
    target: 'home.quick',
    title: 'Quick buttons',
    text: 'Shortcuts to your most common jobs, such as New Bill, Add Product and Scan Bill.',
  },
  {
    tab: 'Home',
    target: 'home.drawer',
    title: 'Cash drawer',
    text: 'Shows the cash that should be in your drawer. The button takes you to the Cash page to open or close it.',
    when: ({ flags }) => flags.enableCashRegister,
  },
  {
    tab: 'Home',
    target: 'home.udhar',
    title: 'Udhar to receive',
    text: 'The total your customers owe you. Tap it to open Khata.',
    when: ({ flags }) => flags.enableKhataCRM,
  },
  {
    tab: 'Home',
    target: 'corner.search',
    title: 'Search',
    text: 'Find any page or setting from here.',
  },
  {
    tab: 'Home',
    target: 'corner.assistant',
    title: 'Store Assistant',
    text: 'Tap to ask about your store in your own words. Hold the button to speak.',
  },
  {
    tab: 'Home',
    target: 'home.alerts',
    title: 'Alerts',
    text: 'The bell shows low stock, UPI bills not marked paid, and when it is time to back up.',
  },
];
const BILLING: TourStep[] = [
  {
    tab: 'POS',
    target: 'billing.search',
    title: 'Find an item',
    text: 'Type a name, or tap the barcode button to scan an item with the camera.',
  },
  {
    tab: 'POS',
    target: 'billing.customer',
    title: 'Choose the customer',
    text: 'Tap Select Khata to pick a customer. If one is already picked, tap Change to pick another.',
  },
  {
    tab: 'POS',
    target: 'billing.quick',
    title: 'Quick Items',
    text: 'While the bill is empty, products from your Stock show here. Tap one to add it to the bill.',
  },
  {
    tab: 'POS',
    target: 'billing.past',
    title: 'Past Bills',
    text: 'See old bills here. Open one to share it, print it or return items.',
  },
];
const STOCK: TourStep[] = [
  {
    tab: 'Inventory',
    target: 'stock.tabs',
    title: 'Choose what to see',
    text: 'Show all your items, only the ones low on stock, or only raw materials.',
    when: ({ flags }) => flags.enableInventoryBOM,
  },
  {
    tab: 'Inventory',
    target: 'stock.tabs',
    title: 'Choose what to see',
    text: 'Show all your items, or only the ones low on stock.',
    when: ({ flags }) => !flags.enableInventoryBOM,
  },
  {
    tab: 'Inventory',
    target: 'stock.search',
    title: 'Find a product',
    text: 'Type a name, item code or barcode to find a product in your stock.',
  },
  {
    tab: 'Inventory',
    target: 'stock.scan',
    title: 'Scan Supplier Bill',
    text: 'Take a photo of a supplier bill. You check the items before they are added to stock.',
  },
  {
    tab: 'Inventory',
    target: 'stock.add',
    title: 'Add Product',
    text: 'Add an item yourself, with its name, price and how many you have.',
  },
];
const KHATA: TourStep[] = [
  {
    tab: 'Khata',
    target: 'khata.totals',
    title: 'To receive and to pay',
    text: 'You will get is what customers owe you. You will pay is what you owe your suppliers.',
  },
  {
    tab: 'Khata',
    target: 'khata.people',
    title: 'Customers and Suppliers',
    text: 'Switch between the people who buy from you and the people you buy from.',
  },
];
const CASH: TourStep[] = [
  {
    tab: 'Register',
    target: 'cash.open',
    title: 'Open Cash Drawer',
    text: 'Start here each day. Enter the cash you have, then you can take cash and pay from the drawer.',
    when: ({ isDrawerOpen }) => !isDrawerOpen,
  },
  {
    tab: 'Register',
    target: 'cash.in',
    title: 'Cash In',
    text: 'Use this when you put cash in the drawer yourself, such as change from the bank. Cash sales are counted for you.',
    when: ({ isDrawerOpen }) => isDrawerOpen,
  },
  {
    tab: 'Register',
    target: 'cash.out',
    title: 'Cash Out',
    text: 'Use this when cash leaves the drawer, such as for tea, fuel, or cash the owner takes.',
    when: ({ isDrawerOpen }) => isDrawerOpen,
  },
  {
    tab: 'Register',
    target: 'cash.count',
    title: 'Count Cash and Close',
    text: 'At the end of the day, count your notes and coins here. You see any difference before you close the drawer.',
    when: ({ isDrawerOpen }) => isDrawerOpen,
  },
];
const STAFF: TourStep[] = [
  {
    tab: 'Payroll',
    target: 'staff.add',
    title: 'Add Staff',
    text: 'Add each person with their name, phone and pay.',
  },
  {
    tab: 'Payroll',
    target: 'staff.date',
    title: 'Attendance date',
    text: 'In Attendance, move the day with the arrows or pick a date. You can correct past days too.',
  },
  {
    tab: 'Payroll',
    target: 'staff.tabs',
    title: 'Attendance and Salary',
    text: 'Mark each day in Attendance. Pay people and see their month in Salary and Calendar.',
  },
];
const ACCOUNTS: TourStep[] = [
  {
    tab: 'Accounting',
    target: 'accounts.period',
    title: 'Choose the period',
    text: 'See your accounts for today, this month, this financial year or all time.',
  },
  {
    tab: 'Accounting',
    target: 'accounts.sections',
    title: 'Profit, GST and Expenses',
    text: 'Switch between your profit, your GST and the list of your expenses.',
  },
  {
    tab: 'Accounting',
    target: 'accounts.expense',
    title: 'Add an expense',
    text: 'Tap + Expense to add rent, electricity, tea or repairs, so your profit is right.',
  },
  {
    tab: 'Accounting',
    target: 'accounts.share',
    title: 'Share your accounts',
    text: 'Share with CA or Partner makes a short summary of the period you chose. You pick who gets it.',
  },
];
const REPORTS: TourStep[] = [
  {
    tab: 'Analytics',
    target: 'reports.period',
    title: 'Choose the dates',
    text: 'See the last 7, 30 or 90 days, or this financial year.',
  },
  {
    tab: 'Analytics',
    target: 'reports.tabs',
    title: 'Overview, Payments, Products',
    text: 'See sales and profit, how customers paid, and what sold the most.',
  },
  {
    tab: 'Analytics',
    target: 'reports.share',
    title: 'Share your report',
    text: 'Share makes a short summary for the dates you chose. You pick who gets it.',
  },
];

export const TOURS: Tour[] = [
  { id: 'firstDay', title: 'First Day', detail: 'Add a product, open the drawer and make a bill', steps: FIRST_DAY },
  { id: 'search', title: 'Search', detail: 'Find any page or setting', steps: SEARCH },
  { id: 'assistant', title: 'Store Assistant', detail: 'Ask, speak, and choose who answers', steps: ASSISTANT },
  { id: 'home', title: 'Home', detail: 'Your day at a glance', steps: HOME },
  { id: 'billing', title: 'Billing', detail: 'Make a bill and find past bills', steps: BILLING },
  { id: 'stock', title: 'Stock', detail: 'Products and supplier bills', steps: STOCK },
  {
    id: 'khata',
    title: 'Khata',
    detail: 'Who owes you, and whom you owe',
    steps: KHATA,
    when: ({ flags }) => flags.enableKhataCRM,
  },
  {
    id: 'cash',
    title: 'Cash',
    detail: 'The cash drawer, from opening to closing',
    steps: CASH,
    when: ({ flags }) => flags.enableCashRegister,
  },
  {
    id: 'staff',
    title: 'Staff',
    detail: 'Attendance and salary',
    steps: STAFF,
    when: ({ flags }) => flags.enableStaffPayroll,
  },
  { id: 'accounts', title: 'Accounts', detail: 'Profit, GST and expenses', steps: ACCOUNTS },
  { id: 'reports', title: 'Reports', detail: 'Sales over time', steps: REPORTS },
];

/** The tours that fit this store, each with only the steps that apply. Empty ones are left out. */
export const toursFor = (context: TourContext): Tour[] =>
  TOURS.filter((tour) => !tour.when || tour.when(context))
    .map((tour) => ({ ...tour, steps: tour.steps.filter((step) => !step.when || step.when(context)) }))
    .filter((tour) => tour.steps.length > 0);

/** The running tour. Its steps are fixed when it starts, so they cannot shift while it runs. */
export const runningTour = createStore<{ tour: Tour | null; index: number }>(() => ({ tour: null, index: 0 }));
export const startTour = (tour: Tour) => runningTour.setState({ tour, index: 0 });
export const goToTourStep = (index: number) => runningTour.setState({ index });
export const stopTour = () => runningTour.setState({ tour: null, index: 0 });
export const useTourRunning = () => useStore(runningTour, (state) => state.tour !== null);

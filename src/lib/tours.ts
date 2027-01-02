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
const SEARCH: TourStep[] = [];
const ASSISTANT: TourStep[] = [];

// Stage 7
const HOME: TourStep[] = [];
const BILLING: TourStep[] = [];
const STOCK: TourStep[] = [];
const KHATA: TourStep[] = [];
const CASH: TourStep[] = [];
const STAFF: TourStep[] = [];
const ACCOUNTS: TourStep[] = [];
const REPORTS: TourStep[] = [];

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

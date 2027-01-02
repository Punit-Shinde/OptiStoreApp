import type { PrimaryTab } from './store';

interface GuideStep {
  /** Shown behind the guide, so the text must not send people to it */
  tab: PrimaryTab;
  title: string;
  text: string;
}

const STEPS: GuideStep[] = [
  {
    tab: 'Inventory',
    title: 'Add your first product',
    text: 'This is your Stock page. Tap Add Product here, or scan a supplier bill. The round button below opens every page.',
  },
  {
    tab: 'Home',
    title: 'Enter your starting cash',
    text: 'This is Home. Tap Open here and enter the cash in your drawer. You need this before you take cash.',
  },
  {
    tab: 'POS',
    title: 'Make your first bill',
    text: 'This is Billing. Tap an item to add it to the bill, then tap Take Payment.',
  },
];

export const guideSteps = (cashRegister: boolean): GuideStep[] =>
  STEPS.filter((step) => step.tab !== 'Home' || cashRegister);

import { Share } from 'react-native';
import { customAlert as Alert } from './customAlert';

export const rupees = (paise: number) =>
  `${paise < 0 ? '-' : ''}₹${(Math.abs(paise) / 100).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

export interface SummarySection {
  heading: string;
  rows: [label: string, value: string][];
}

/** Plain text laid out for WhatsApp, where *text* shows as bold. */
export function buildSummary(params: {
  title: string;
  tradeName: string;
  gstin?: string;
  period: string;
  sections: SummarySection[];
}): string {
  const { title, tradeName, gstin, period, sections } = params;
  const today = new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  return [
    `*${title}*`,
    tradeName,
    ...(gstin ? [`GSTIN: ${gstin}`] : []),
    `Period: ${period} (as of ${today})`,
    ...sections.map((s) => `\n*${s.heading}*\n${s.rows.map(([label, value]) => `${label}: ${value}`).join('\n')}`),
    '\nPrepared from store records in OptiStore. Please verify before filing.',
  ].join('\n');
}

export async function shareText(message: string): Promise<void> {
  try {
    await Share.share({ message });
  } catch (err: any) {
    if (err?.name === 'AbortError') return; // the user closed the share sheet
    Alert.alert('Could not share', 'Sharing is not available on this device.');
  }
}

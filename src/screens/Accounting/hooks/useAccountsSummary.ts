import { chargesGst } from '../../../lib/taxEngine';
import { shareText, buildSummary } from '../../../lib/shareSummary';
import { formatPaise } from '../../../lib/utils';
import { useAppStore } from '../../../lib/store';
import { isReady } from '../../../stores/resource';
import type { Accounts } from './useAccounts';

/** Profit, margins and GST worked out from the accounts, and sharing them */
export function useAccountsSummary(accounts: Accounts) {
  const { businessProfile } = useAppStore('businessProfile');
  const {
    status,
    grossRevenuePaise,
    cogsPaise,
    noCostPaise,
    generalExpensesPaise,
    salaryExpensesPaise,
    gstSummary,
    itcPaise,
    fyLabel,
    selectedPeriod,
  } = accounts;

  const isLoading = !isReady(status);

  // Derived P&L Metrics
  const grossProfitPaise = grossRevenuePaise - cogsPaise;
  const totalOperatingExpensesPaise = generalExpensesPaise + salaryExpensesPaise;
  const netProfitPaise = grossProfitPaise - totalOperatingExpensesPaise;
  const grossMargin = grossRevenuePaise > 0 ? ((grossProfitPaise / grossRevenuePaise) * 100).toFixed(1) : '0.0';
  const netMargin = grossRevenuePaise > 0 ? ((netProfitPaise / grossRevenuePaise) * 100).toFixed(1) : '0.0';

  // Derived GST Metrics
  const totalOutputGstPaise = gstSummary.reduce((sum, h) => sum + h.tax_total, 0);
  // GST paid on purchases can only be claimed by a store with a GSTIN
  const hasGst = chargesGst(businessProfile);
  const claimablePaise = hasGst ? itcPaise : 0;
  const netGstLiabilityPaise = totalOutputGstPaise - claimablePaise;

  const handleShareSummary = () => {
    const now = new Date();
    const period = {
      today: 'Today',
      mtd: now.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }),
      ytd: `${fyLabel} to date`,
      all: 'All time',
    }[selectedPeriod];
    shareText(
      buildSummary({
        title: 'Accounts',
        tradeName: businessProfile.tradeName,
        gstin: businessProfile.gstin,
        period,
        sections: [
          {
            heading: 'Profit and loss',
            rows: [
              ['Sales (without GST)', formatPaise(grossRevenuePaise)],
              ['Cost of items sold', formatPaise(cogsPaise)],
              ['Profit before expenses', formatPaise(grossProfitPaise)],
              ['Expenses', formatPaise(generalExpensesPaise)],
              ['Staff pay', formatPaise(salaryExpensesPaise)],
              [`Final profit (${netMargin}%)`, formatPaise(netProfitPaise)],
              ...(noCostPaise ? [['Sales with no cost price', formatPaise(noCostPaise)] as [string, string]] : []),
            ],
          },
          {
            heading: 'GST',
            rows: [
              ['CGST on sales', formatPaise(gstSummary.reduce((sum, h) => sum + h.cgst_total, 0))],
              ['SGST on sales', formatPaise(gstSummary.reduce((sum, h) => sum + h.sgst_total, 0))],
              ['IGST on sales', formatPaise(gstSummary.reduce((sum, h) => sum + h.igst_total, 0))],
              ['Total GST on sales', formatPaise(totalOutputGstPaise)],
              ['GST paid on purchases', formatPaise(claimablePaise)],
              [
                netGstLiabilityPaise >= 0 ? 'GST to pay' : 'Extra GST paid, use it next time',
                formatPaise(Math.abs(netGstLiabilityPaise)),
              ],
            ],
          },
          ...(gstSummary.length
            ? [
                {
                  heading: 'Sales by HSN',
                  rows: gstSummary.map((h): [string, string] => [
                    `HSN ${h.hsn_code}`,
                    `${formatPaise(h.taxable_amount)} + tax ${formatPaise(h.tax_total)}`,
                  ]),
                },
              ]
            : []),
        ],
      }),
    );
  };

  const cogsShare =
    grossRevenuePaise > 0 ? Math.min(100, Math.max(0, Math.round((cogsPaise / grossRevenuePaise) * 100))) : 0;
  const expShare =
    grossRevenuePaise > 0
      ? Math.min(100 - cogsShare, Math.max(0, Math.round((totalOperatingExpensesPaise / grossRevenuePaise) * 100)))
      : 0;
  const profitShare = Math.max(0, 100 - cogsShare - expShare);
  const gstCompareMax = Math.max(1, totalOutputGstPaise, claimablePaise);

  return {
    cogsShare,
    expShare,
    netProfitPaise,
    profitShare,
    netMargin,
    grossMargin,
    grossProfitPaise,
    hasGst,
    totalOutputGstPaise,
    gstCompareMax,
    claimablePaise,
    netGstLiabilityPaise,
    isLoading,
    handleShareSummary,
  };
}

export type AccountsSummary = ReturnType<typeof useAccountsSummary>;

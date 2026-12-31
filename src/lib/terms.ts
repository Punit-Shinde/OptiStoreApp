/** Raise this when the terms change in a way owners must know about. It is saved with their acceptance. */
export const TERMS_VERSION = '1';
export const TERMS_DATE = '31 December 2026';

/** Shown at sign up, on the login page and in Account > Terms and Privacy. */
export const TERMS: { title: string; text: string }[] = [
  {
    title: 'Using OptiStore',
    text: 'OptiStore helps you bill customers and keep stock, Khata, staff and expense records. You are responsible for what is entered, and for who can use this phone and your password.',
  },
  {
    title: 'Where your data is kept',
    text: 'Your store records are saved on this phone. They leave it only when you choose to: for example when you back up to your own Google Drive, share a file, print, or send a message on WhatsApp.',
  },
  {
    title: "Your customers' and staff's details",
    text: 'You decide which names, phone numbers and dues to save. Please collect only what you need, tell people why you keep it, and remove it when they ask, as Indian data protection law expects.',
  },
  {
    title: 'Bills and GST',
    text: 'GST is worked out from the rates, state and GSTIN you enter. Please check your bills and reports with your CA before filing. OptiStore does not file returns or give tax advice.',
  },
  {
    title: 'Payments and udhar',
    text: 'OptiStore only records payments. It does not hold or move money. UPI payments go straight to the UPI ID you enter, so check that the money has arrived before you mark a bill as paid.',
  },
  {
    title: 'Store Assistant',
    text: 'The AI model runs on this phone, but downloading it, web search and voice may use the internet. It can make mistakes, so check an answer before you act on it.',
  },
  {
    title: 'Backups',
    text: 'If this phone is lost, reset or damaged, records without a backup cannot be recovered. Please back up regularly and keep your recovery code safe.',
  },
  {
    title: 'Limits',
    text: 'OptiStore is provided as it is. As far as the law allows, we are not responsible for losses caused by wrong entries, missing backups, or a fault in the phone or another app.',
  },
];

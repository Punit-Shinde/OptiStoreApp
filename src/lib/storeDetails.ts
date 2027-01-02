import { getGstinState, INDIAN_STATES } from './taxEngine';

interface StoreDetails {
  phone: string;
  gstin: string;
  upiId: string;
  stateCode: string;
}

/** 10 digits with or without +91 or 0, or an 11 digit toll free number */
const isPhone = (text: string) => /^(?:91|0)?\d{10}$|^1[89]00\d{7}$/.test(text.replace(/\D/g, ''));
/** "shop@okaxis". An email has a dot after the @, a UPI ID never does. */
const isUpiId = (text: string) => /^[\w.-]{2,256}@[a-z][a-z\d]+$/i.test(text);

/**
 * The first detail that would print a wrong bill, or null.
 * A detail that is the same as the saved one is let through, so an old mistake does not stop other changes.
 */
export function storeDetailProblem(
  details: StoreDetails,
  saved: Partial<StoreDetails> = {},
): { field: keyof StoreDetails; message: string } | null {
  const isNew = (key: keyof StoreDetails) => details[key].trim() !== (saved[key] || '').trim();
  const gstin = details.gstin.trim().toUpperCase();
  const gstinState = getGstinState(gstin);
  if (gstin && !gstinState && gstin !== (saved.gstin || '').trim().toUpperCase()) {
    return { field: 'gstin', message: 'This GSTIN is not valid. Correct it, or leave it empty.' };
  }
  if (gstinState && gstinState !== details.stateCode) {
    const name = INDIAN_STATES.find((state) => state.code === gstinState)?.name;
    return { field: 'stateCode', message: `Your GSTIN is from ${name}. Choose that state, or correct the GSTIN.` };
  }
  if (details.phone.trim() && isNew('phone') && !isPhone(details.phone)) {
    return { field: 'phone', message: 'Enter a 10 digit phone number, or leave it empty.' };
  }
  if (details.upiId.trim() && isNew('upiId') && !isUpiId(details.upiId.trim())) {
    return { field: 'upiId', message: 'A UPI ID looks like store@upi. Copy it from your UPI app.' };
  }
  return null;
}

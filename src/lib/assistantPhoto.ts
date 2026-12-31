import type * as SQLite from 'expo-sqlite';
import * as ImageManipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { matching, wordsOf, type AssistantStore } from './assistantCommands';
import { compressAndStoreMedia } from './mediaEngine';
import { readTextInPhoto } from './scannerEngine';
import { rupees } from './shareSummary';
import { answerQuestion, type AssistantAnswer } from './storeAssistant';

/** Put in the message box by "Use as Product Photo". The product name follows it. */
export const PRODUCT_PHOTO_PREFIX = 'use as photo of ';

/** Returns null when the owner cancels. Throws a message that can be shown as it is. */
export async function pickPhoto(from: 'camera' | 'gallery'): Promise<string | null> {
  if (from === 'camera' && !(await ImagePicker.requestCameraPermissionsAsync()).granted) {
    throw new Error('Allow the camera for OptiStore in your phone settings to take a photo.');
  }
  // Not cropped, so a whole bill fits
  const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.9 };
  let result: ImagePicker.ImagePickerResult;
  try {
    result =
      from === 'camera'
        ? await ImagePicker.launchCameraAsync(options)
        : await ImagePicker.launchImageLibraryAsync(options);
  } catch (err) {
    console.warn('[AssistantPhoto] Could not get a photo:', err);
    throw new Error(from === 'camera' ? 'The camera could not be opened.' : 'Your photos could not be opened.');
  }
  return result.canceled ? null : result.assets[0]?.uri || null;
}

/** Product photos are square, so take the middle of the picture instead of squashing it. */
async function storeProductPhoto(uri: string): Promise<string> {
  const { width, height } = await ImageManipulator.manipulateAsync(uri, []);
  const size = Math.min(width, height);
  const square = await ImageManipulator.manipulateAsync(uri, [
    {
      crop: {
        originX: Math.floor((width - size) / 2),
        originY: Math.floor((height - size) / 2),
        width: size,
        height: size,
      },
    },
  ]);
  return compressAndStoreMedia(square.uri, 'PRODUCT');
}

/** Answers a message sent with a photo. The photo is read on this phone and is not sent anywhere. */
export async function answerPhoto(
  question: string,
  uri: string,
  db: SQLite.SQLiteDatabase,
  store: AssistantStore,
): Promise<AssistantAnswer> {
  const text = question.trim().replace(/[?!.\s]+$/, '');

  if (text.toLowerCase() === PRODUCT_PHOTO_PREFIX.trim()) {
    return {
      text: 'Which product is this photo for?',
      actions: [{ label: 'Pick a Product', type: 'productPhoto', uri }],
    };
  }
  const wanted = text.match(
    /^(?:(?:use|set|save|add) )?(?:this )?(?:as )?(?:the |a )?(?:product )?(?:photo|picture|image) (?:of|for|to) (.+)$/i,
  )?.[1];
  if (wanted) {
    const found = matching(store.products, wanted, (p) => p.sku);
    if (!found.length) return { text: `I could not find a product called "${wanted}". Nothing was changed.` };
    if (found.length > 1) {
      return {
        text: 'Which product do you mean?',
        actions: found
          .slice(0, 6)
          .map((p) => ({ label: p.name, type: 'ask', question: `${PRODUCT_PHOTO_PREFIX}${p.sku}` })),
      };
    }
    const item = found[0];
    const title = `Use this as the photo of ${item.name}?`;
    return {
      text: title,
      confirm: {
        title,
        lines: [
          item.imageUrl ? 'This replaces the photo it has now.' : 'It has no photo yet.',
          'The middle of the picture is used.',
        ],
        confirmLabel: 'Save Photo',
        run: async () => {
          await store.updateProduct(item.id, { imageUrl: await storeProductPhoto(uri) });
          return `The photo of ${item.name} is saved.`;
        },
      },
    };
  }

  if (text && !/\b(this|photo|picture|image|read|scan)\b/i.test(text)) {
    const answer = await answerQuestion(question, db, store);
    return {
      ...answer,
      text: `${answer.text}\n\nThe photo was not used for this. To use it, send it without a message.`,
    };
  }

  const actions: AssistantAnswer['actions'] = [
    { label: 'Enter as Supplier Bill', type: 'supplierBill', uri },
    { label: 'Use as Product Photo', type: 'productPhoto', uri },
  ];
  let lines: string[] = [];
  try {
    lines = (await readTextInPhoto(uri))
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
  } catch (err) {
    console.warn('[AssistantPhoto] Could not read the photo:', err);
  }
  if (!lines.length) {
    return {
      text: 'I could not find any text in this photo. I can read printed English text, but I cannot tell what an object is.',
      actions,
    };
  }
  const seen = new Set(wordsOf(lines.join(' ')));
  const items = store.products.filter((p) => p.name.length > 2 && wordsOf(p.name).every((w) => seen.has(w)));
  return {
    text:
      `I can read this in the photo:\n${lines.slice(0, 8).join('\n')}${lines.length > 8 ? `\n...and ${lines.length - 8} more lines` : ''}` +
      (items.length
        ? `\n\nFrom your products:\n${items
            .slice(0, 5)
            .map(
              (p) =>
                `• ${p.name}: ${rupees(Math.round(p.sellingPrice * 100))}, ${p.stockQuantity} ${p.unit || 'pcs'} in stock`,
            )
            .join('\n')}`
        : ''),
    source: 'your photo, read on this phone',
    actions,
  };
}

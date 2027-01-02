import { soundingWord } from './soundsLike';

/**
 * Hindi voice typing comes back in Hindi letters, but names, products and commands here use English letters.
 * This writes it the way people type it: "रवि को 500 उधार दो" becomes "Ravi ko 500 udhar do".
 */

/** Spellings that look the same are made equal: no dots under letters, one kind of nasal sign */
const clean = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\u093c/g, '')
    .replace(/\u0901/g, '\u0902')
    .replace(/[\u200b-\u200d]/g, '');

const HINDI = /[\u0900-\u097f]/;

/** "हिंदी=hindi" lines, with more than one spelling before the = */
const pairs = (text: string) =>
  new Map(
    text
      .trim()
      .split(/\s*\n\s*/)
      .flatMap((line) => {
        const [hindi, latin] = line.split('=');
        return hindi.split('/').map((word) => [clean(word.trim()), latin.trim()] as const);
      }),
  );

const WORDS = pairs(`
को=ko
ने=ne
का=ka
की=ki
के=ke
से=se
में=mein
पर/पे=par
है=hai
हैं=hain
और=and
क्या=kya
कौन=kaun
किसने=kisne
उधार/उधारी/क्रेडिट=udhar
बकाया=udhar
खाता/खाते=khata
नकद/नगद/कैश=cash
यूपीआई/यूपीआइ/ऑनलाइन/पेटीएम/फोनपे=upi
बैंक=bank
रुपये/रुपए/रुपया/रूपये/रूपए/रुपयों=
दिया/दी=diya
दिए/दिये=diye
दे=de
देना/देने=dena
लेना/लेने=lena
मिला/मिली=mila
मिले=mile
आज/टुडे=aaj
कल=kal
कितना/कितनी/कितने=kitna
बिका/बिकी/बिके=bika
बिक्री/सेल्स=bikri
बेचो/बेचें=becho
बेच/सेल=bech
बेचा/बेचे=becha
बचा/बची/बचे=left
स्टॉक/स्टाक/माल=stock
दाम/कीमत/भाव/रेट/प्राइस=price
मुनाफा/फायदा/लाभ/प्रॉफिट=munafa
खर्च/खर्चा/खर्चे=kharcha
हिसाब=hisab
गल्ला/गल्ले=galla
ग्राहक/कस्टमर=customer
सप्लायर=supplier
स्टाफ=staff
हाजिर/उपस्थित/प्रेजेंट/प्रेसेंट=present
गैरहाजिर/अनुपस्थित/एब्सेंट/अब्सेंट=absent
हाफ=half
डे=day
एडवांस=advance
वेतन/तनख्वाह/सैलरी=salary
ऐड/एड/जोड/जोडो/जोडें=add
करो/करें/करना=karo
कर=kar
हटाओ/हटा/निकालो/निकाल=hatao
बिल=bill
महीने/महीना=mahine
हफ्ते/हफ्ता=hafte
इस=is
पिछले/पिछला=pichle
साल=saal
सबसे=sabse
ज्यादा=zyada
कम=kam
खत्म=khatam
पीस/नग=pcs
जीएसटी=gst
रिसीव्ड=received
मार्क=mark
चाय=chai
`);

/** 0 to 99, in order */
const COUNT = clean(
  'शून्य एक दो तीन चार पांच छह सात आठ नौ दस ग्यारह बारह तेरह चौदह पंद्रह सोलह सत्रह अठारह उन्नीस ' +
    'बीस इक्कीस बाईस तेईस चौबीस पच्चीस छब्बीस सत्ताईस अट्ठाईस उनतीस तीस इकतीस बत्तीस तैंतीस चौंतीस पैंतीस छत्तीस सैंतीस अड़तीस उनतालीस ' +
    'चालीस इकतालीस बयालीस तैंतालीस चौवालीस पैंतालीस छियालीस सैंतालीस अड़तालीस उनचास पचास इक्यावन बावन तिरपन चौवन पचपन छप्पन सत्तावन अट्ठावन उनसठ ' +
    'साठ इकसठ बासठ तिरसठ चौंसठ पैंसठ छियासठ सड़सठ अड़सठ उनहत्तर सत्तर इकहत्तर बहत्तर तिहत्तर चौहत्तर पचहत्तर छिहत्तर सतहत्तर अठहत्तर उन्यासी ' +
    'अस्सी इक्यासी बयासी तिरासी चौरासी पचासी छियासी सत्तासी अट्ठासी नवासी नब्बे इक्यानवे बानवे तिरानवे चौरानवे पचानवे छियानवे सत्तानवे अट्ठानवे निन्यानवे',
).split(' ');
const NUMBERS = new Map(COUNT.map((word, n) => [word, n]));
for (const [word, n] of Object.entries({ पाँच: 5, छः: 6, छे: 6, पन्द्रह: 15, अठाईस: 28 })) NUMBERS.set(clean(word), n);
const SCALES = new Map(
  Object.entries({ सौ: 100, हजार: 1000, हज़ार: 1000, लाख: 100000 }).map(([word, n]) => [clean(word), n]),
);
/** One and a half, two and a half: said before सौ or हजार */
const PARTS = new Map(Object.entries({ डेढ़: 1.5, ढाई: 2.5 }).map(([word, n]) => [clean(word), n]));
/** After these, दो means "give" and not 2 */
const BEFORE_GIVE = new Set(['उधार', 'उधारी', 'दे', 'कर', 'जोड', 'बेच', 'हटा', 'निकाल', 'एडवांस'].map(clean));

const LETTERS: Record<string, string> = Object.fromEntries(
  (
    'अ:a आ:a इ:i ई:i उ:u ऊ:u ऋ:ri ए:e ऐ:ai ऍ:e ऑ:o ओ:o औ:au ' +
    'ा:a ि:i ी:i ु:u ू:u ृ:ri े:e ै:ai ॅ:e ॉ:o ो:o ौ:au ं:n ः:h ्: ' +
    'क:k ख:kh ग:g घ:gh ङ:n च:ch छ:chh ज:j झ:jh ञ:n ट:t ठ:th ड:d ढ:dh ण:n त:t थ:th द:d ध:dh न:n ' +
    'प:p फ:f ब:b भ:bh म:m य:y र:r ल:l ळ:l व:v श:sh ष:sh स:s ह:h'
  )
    .split(' ')
    .filter(Boolean)
    .map((pair) => pair.split(':')),
);
const CONSONANT = /[\u0915-\u0939]/;
const JOINS = /[\u093e-\u094d]/;

/** Writes one Hindi word in English letters, by sound */
function spell(word: string): string {
  let out = '';
  for (let i = 0; i < word.length; i++) {
    const letter = word[i];
    out += LETTERS[letter] ?? (HINDI.test(letter) ? '' : letter);
    const next = word[i + 1];
    // A consonant carries an "a", except at the end of a word
    if (CONSONANT.test(letter) && next && !JOINS.test(next)) out += 'a';
  }
  return out;
}

/** `names` are the names in the shop, so a spoken name is written the way it is saved. */
export function hindiToHinglish(text: string, names: string[] = []): string {
  const plain = clean(text)
    .replace(/[\u0966-\u096f]/g, (digit) => String(digit.charCodeAt(0) - 0x0966))
    .replace(/[।,?!]/g, (mark) => (mark === ',' ? '' : ' '));
  if (!HINDI.test(plain)) return text;
  const said = plain
    .replace(/थ्री डी/g, '3D')
    .replace(/गूगल पे|फोन पे/g, 'upi')
    .split(/\s+/)
    .filter(Boolean);
  const aboutStock = said.some((word) => WORDS.get(word) === 'stock');

  const out: string[] = [];
  // The number being said: "दो हजार पांच सौ" is 2000 + 5 x 100
  let total = 0;
  let current: number | null = null;
  const endNumber = () => {
    if (current !== null || total) out.push(String(total + (current ?? 0)));
    total = 0;
    current = null;
  };

  said.forEach((word, i) => {
    const scale = SCALES.get(word);
    if (scale) {
      if (scale === 100) current = (current ?? 1) * 100;
      else {
        total += (current ?? 1) * scale;
        current = null;
      }
      return;
    }
    const isGive = word === 'दो' && (i === said.length - 1 || BEFORE_GIVE.has(said[i - 1]));
    const isPart = PARTS.has(word) && SCALES.has(said[i + 1]);
    const number = isGive
      ? undefined
      : isPart
        ? PARTS.get(word)
        : /^\d+$/.test(word) && (SCALES.has(said[i + 1]) || total || (current ?? 0) >= 100)
          ? Number(word)
          : NUMBERS.get(word);
    if (number !== undefined) {
      // Only the tens and units can follow a hundred or a thousand
      const fits = current === null || (current >= 100 && current % 100 === 0 && number < 100);
      if (!fits) endNumber();
      current = (current ?? 0) + number;
      return;
    }
    endNumber();
    if (isGive) out.push('do');
    else if (word === 'बाकी') out.push(aboutStock ? 'left' : 'udhar');
    else if (WORDS.has(word)) out.push(WORDS.get(word)!);
    else if (!HINDI.test(word)) out.push(word);
    else {
      const spelled = spell(word);
      out.push(soundingWord(spelled, names) ?? spelled);
    }
  });
  endNumber();
  return out.filter(Boolean).join(' ');
}

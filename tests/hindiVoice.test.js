const test = require('node:test');
const assert = require('node:assert/strict');
const { createShop } = require('./helpers/assistantStore');

const NAMES = ['Ravi Kumar', 'Meena', 'Apex Rubber', 'Asha', '3D TOP', 'Seat and Cover', 'Bell', 'BAMBOO TOP'];

test('Hindi speech is written with English letters, numbers and saved names', () => {
  const { hindiToHinglish } = createShop().load('lib/hindiVoice');
  const cases = {
    'मीना को 500 उधार दो': 'Meena ko 500 udhar do',
    'मीना ने दो सौ रुपये कैश दिए': 'Meena ne 200 cash diye',
    'दो बेल बेचो': '2 Bell becho',
    '10 थ्री डी टॉप जोड़ो': '10 3D TOP add',
    '५ 3डी टॉप ऐड करो': '5 3D TOP add karo',
    'बैंबू टॉप कितना बचा है': 'BAMBOO TOP kitna left hai',
    'सीट कवर का रेट क्या है': 'Seat Cover ka price kya hai',
    'आज कितना बिका': 'aaj kitna bika',
    'एपेक्स को डेढ़ हज़ार बैंक से दिए': 'Apex ko 1500 bank se diye',
    'दो हज़ार पाँच सौ पचास': '2550',
    'एक लाख 20 हजार': '120000',
    'मीना का कितना बाकी है': 'Meena ka kitna udhar hai',
    'स्टॉक में कितना बाकी है': 'stock mein kitna left hai',
    'सुनील ने पच्चीस दिए': 'sunil ne 25 diye',
    'add 10 bell': 'add 10 bell',
  };
  for (const [said, expected] of Object.entries(cases)) assert.equal(hindiToHinglish(said, NAMES), expected, said);
});

test('every Hindi number up to 99 is known', () => {
  const { hindiToHinglish } = createShop().load('lib/hindiVoice');
  const some = { उन्नीस: 19, पच्चीस: 25, उनतीस: 29, पचास: 50, उनसठ: 59, पचहत्तर: 75, नब्बे: 90, निन्यानवे: 99 };
  for (const [word, n] of Object.entries(some)) assert.equal(hindiToHinglish(word), String(n));
});

test('Hindi speech and Hinglish become changes to confirm', async (t) => {
  const shop = createShop();
  const { hindiToHinglish } = shop.load('lib/hindiVoice');
  const cases = [
    ['मीना को 500 उधार दो', /^Give ₹500\.00 credit to Meena/],
    ['मीना ने दो सौ रुपये कैश दिए', /^Record ₹200\.00 received from Meena.*CASH/],
    ['मीना ने 200 दिए', /How was it paid.*received 200 from Meena cash/],
    ['10 थ्री डी टॉप जोड़ो', /^Add 10 3D TOP/],
    ['3D टॉप 5 ऐड करो', /^Add 5 3D TOP/],
    ['दो थ्री डी टॉप बेचो कैश', /^(?=.*2 x 3D TOP).*Walk-in/],
    ['मीना को 2 थ्री डी टॉप बेचो यूपीआई', /2 x 3D TOP.*Meena/],
    ['चाय का 150 खर्चा कैश', /^Add expense of ₹150\.00.*chai/],
    ['आशा को 500 एडवांस दो कैश', /advance to Asha/],
    ['आशा को प्रेजेंट करो', /^Mark Asha present/],
    ['एपेक्स को 1000 बैंक से दिए', /What do you want to save.*pay supplier Apex Rubber 1000 bank/],
    ['आज कितना बिका', /^TEXT (No sales today|You made)/],
    ['मीना का कितना बाकी है', /Meena owes/],
    ['बैंबू टॉप कितना बचा है', /BAMBOO TOP: 1/],
    ['थ्री डी टॉप का रेट क्या है', /360/],
    ['is asha present today', /Asha:/],
  ];
  for (const [said, expected] of cases)
    await t.test(said, async () => assert.match((await shop.ask(hindiToHinglish(said, NAMES))).text, expected));
});

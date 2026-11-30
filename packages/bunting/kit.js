// The text kit for Node: the fake oracle (every grapheme half the font size) and a width() to match, and a sample set of
// feast captions in three scripts. The page builds the same kit from Pretext and a canvas (see the Pataka scene).
import { createFakeOracle } from '../type/oracle.fake.js';
import { clustersOf } from './bunting.js';

export const fakeKit = () => ({
  oracle: createFakeOracle(),
  fontOf: px => `400 ${px}px serif`,
  width: (text, px) => clustersOf(text).length * px * 0.5,
});

// SAMPLE COPY for a feast banner, in English, Konkani in Devanagari ('kok') and Konkani in Roman letters ('rom'). Not vetted by
// any organiser. Each caption has a short line (it reads best on a phone: about 30 characters at most) and a full line. The same
// four captions in all three: a welcome, Mass and music, the food, and everyone.
//
// REVIEW (a native Konkani reader, Goan usage): every 'kok' and 'rom' line below is Kathakar's first draft and no one who speaks
// Konkani has read it. The 'rom' lines are the 'kok' lines in Roman letters; Romi has no single standard, so the reader should
// also say which spelling Goan readers expect. What to check, caption by caption:
//   welcome  फेस्ताक येवकार / Festak yevkar. Is फेस्त the word a Goan uses for a parish feast? Is "भितर येयात, बसात आनी थंड कायतरी
//            पियेयात" (come in, sit, and have something cold to drink) how you would say it to a guest?
//   mass     नव वरांचेर इगर्जेंत मीस / Nov vorancher igorjent Mis. "At nine o'clock" with वरांचेर, "in the church" as इगर्जेंत,
//            and मीस for Mass.
//   table    सोरपोतेल आनी सानां ह्या वाटेन / Sorpotel ani sanam hya vatten. How sorpotel and sannas (plural) are spelled, and
//            "this way" as ह्या वाटेन. बदामाच्या झाडाखाला (under the almond tree) is carried over from the first draft.
//   all      सगळ्यांक येवकार, आनी सगळ्यांक जेवण / Soglleank yevkar, ani soglleank jevonn. Everyone welcome, and everyone eats.
// The curtain's sample playlist uses the same सगळ्यांक येवकार, so one reading settles both.
export const LANGS = {
  en: [
    { id: 'welcome', full: 'Welcome to the feast. Come in, sit down, and have something cold to drink.', short: 'Welcome to the feast. Come in.' },
    { id: 'mass', full: 'Mass at nine in the church, music after.', short: 'Mass at nine, music after.' },
    { id: 'table', full: 'Sorpotel and sannas are this way, under the almond tree.', short: 'Sorpotel and sannas this way.' },
    { id: 'all', full: 'Everyone is welcome, and everyone eats.', short: 'Everyone is welcome.' },
  ],
  kok: [
    { id: 'welcome', full: 'फेस्ताक येवकार. भितर येयात, बसात आनी थंड कायतरी पियेयात.', short: 'फेस्ताक येवकार. भितर येयात.' },
    { id: 'mass', full: 'नव वरांचेर इगर्जेंत मीस, उपरांत संगीत.', short: 'नव वरांचेर मीस, उपरांत संगीत.' },
    { id: 'table', full: 'सोरपोतेल आनी सानां ह्या वाटेन, बदामाच्या झाडाखाला.', short: 'सोरपोतेल आनी सानां ह्या वाटेन.' },
    { id: 'all', full: 'सगळ्यांक येवकार, आनी सगळ्यांक जेवण.', short: 'सगळ्यांक येवकार.' },
  ],
  rom: [
    { id: 'welcome', full: 'Festak yevkar. Bhitor yeat, bosat ani thond kaitari piyeat.', short: 'Festak yevkar. Bhitor yeat.' },
    { id: 'mass', full: 'Nov vorancher igorjent Mis, uprant sangit.', short: 'Nov vorancher Mis, uprant sangit.' },
    { id: 'table', full: 'Sorpotel ani sanam hya vatten, badamachea zhadakhala.', short: 'Sorpotel ani sanam hya vatten.' },
    { id: 'all', full: 'Soglleank yevkar, ani soglleank jevonn.', short: 'Soglleank yevkar.' },
  ],
};
export const captionsOf = (lang = 'en', size = 'short') => LANGS[lang].map(c => ({ id: c.id, text: size === 'full' ? c.full : c.short }));

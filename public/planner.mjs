import { temples } from './temples.mjs';

const cities = {
  Jaipur: /jaipur|jaypur|जयपुर/,
  Delhi: /delhi|dilli|दिल्ली/,
  Mumbai: /mumbai|bombay|मुंबई/,
  Udaipur: /udaipur|उदयपुर/,
  Jodhpur: /jodhpur|जोधपुर/,
  Ajmer: /ajmer|अजमेर/,
  Agra: /agra|आगरा/,
  Varanasi: /varanasi|banaras|वाराणसी|बनारस/,
};
const periods = [
  ['morning', /morning|sub[ah]+|savere|सवेरे|सुबह|प्रातः/],
  ['afternoon', /afternoon|dopahar|दोपहर/],
  ['evening', /evening|shaam|sham\b|शाम|संध्या/],
];
const accessWords = {
  wheelchair: /wheel\s?chair|व्हील\s?चेयर|पहिया कुर्सी/,
  stairs: /stairs?|step[- ]?free|steps?|seedh|sidhi|seedi|सीढ|सीढ़|सीड/,
};
const deityWords = {
  ganesh: /ganesh|ganpati|गणेश|गणपति/,
  krishna: /krishna|कृष्ण/,
  lakshmi: /lakshmi|laxmi|लक्ष्मी/,
  hanuman: /hanuman|हनुमान/,
  swaminarayan: /swaminarayan|स्वामीनारायण/,
};
const ritualWords = {
  aarti: /aarti|\barti\b|आरती/,
  pooja: /pooja|puja|पूजा/,
  darshan: /darshan|दर्शन/,
};
const clearWheelchair = /\bno wheel\s?chair (?:needed|required)\b|\b(?:don'?t|do not) need (?:a )?wheel\s?chair\b/g;
const clearStairs = /\bstairs? (?:are )?(?:fine|okay|ok)\b|seedh\w* (?:theek|thik)|सीढ[़]?ियाँ ठीक/g;
const clearAccess = /no (?:accessibility (?:needs?|restrictions?)|mobility (?:needs?|issues))|कोई (?:दिक्कत|समस्या) नहीं|no special access/;
const noPreference = /any (?:time|temple)|flexible|koi bhi|kabhi bhi|कोई भी|कभी भी/;

export function newSession(language = 'en') {
  return { language, requirements: {}, question: null, asked: [], history: [], planned: false };
}

export function normalize(text) {
  return text.toLowerCase().normalize('NFC')
    .replace(/[०-९]/g, digit => String('०१२३४५६७८९'.indexOf(digit)))
    .replace(/[’]/g, "'").replace(/\s+/g, ' ').trim();
}

function detectPlace(text, context) {
  const temple = temples.find(item => item.aliases.some(alias => text.includes(normalize(alias))));
  const city = Object.entries(cities).find(([, pattern]) => pattern.test(text))?.[0];
  if (city && city !== 'Jaipur') return { city, temple: null, unknownPlace: null };
  if (temple) return { city: 'Jaipur', temple: temple.id, unknownPlace: null, deity: temple.deity };
  const named = text.match(/\b(?:visit|go to|at)\s+(?:the\s+)?([a-z][a-z ]{1,45}?)\s+(?:temple|mandir)\b/)
    || text.match(/\b([a-z][a-z ]{1,35}?)\s+mandir\s+(?:jana|jaana)\b/)
    || text.match(/(?:^|\s)([\p{L}\p{M}]+(?: [\p{L}\p{M}]+)?) मंदिर/u);
  const name = named?.[1].trim();
  const companion = name && /(?:ke saath|ke sath|के साथ|में|mei?n|\bwith\b)/.test(name);
  const clockPhrase = name && /(?:^| )(?:baje|बजे)$/.test(name);
  if (name && !companion && !clockPhrase && !/^(?:a|to|a local|a nearby|any|a jaipur|a ganesh|a krishna|a hanuman|a hindu|mujhe|mujhe ek|ek|एक|किसी|किसी भी|मुझे|मुझे एक)$/.test(name)) {
    return { city: city || context.city, temple: null, unknownPlace: name };
  }
  if (city) return { city, unknownPlace: null };
  const inCity = text.match(/(?:temple|mandir)\s+in\s+([a-z]+)\b/)?.[1];
  if (inCity && !/^(?:the|a|an|morning|afternoon|evening|about)$/.test(inCity)) {
    return { city: null, temple: null, unknownPlace: inCity };
  }
  if (context.question === 'place' && /^[\p{L}\p{M}]+(?: [\p{L}\p{M}]+){0,2}$/u.test(text)
      && !noPreference.test(text) && !/^(?:yes|no|haan|हाँ|नहीं|not sure)$/.test(text)) {
    return { city: null, temple: null, unknownPlace: text };
  }
  return {};
}

function clockValue(hour, minute = '0', suffix = '') {
  let h = Number(hour);
  const m = Number(minute);
  if (m > 59 || h > 23 || (suffix && (h < 1 || h > 12))) return null;
  if (suffix) h = h % 12 + (suffix === 'pm' ? 12 : 0);
  return h * 60 + m;
}

export function extract(input, context = {}) {
  const text = normalize(input);
  const patch = detectPlace(text, context);
  const returning = text.match(/(?:\b(?:back|home|return|laut\w*|ghar)\b|लौट|वापस|घर).*?\b(?:before|by)\s*(?=\d{1,2}(?::\d{2}\b|\s*(?:am|pm)\b))(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b/);
  const beforeLunch = /(?:before|by) (?:lunch|noon)|lunch (?:se )?pehle|khane se pehle|दोपहर (?:के खाने )?से पहले|(?:लंच|खाने) से पहले/.test(text);
  if (beforeLunch) patch.deadline = 720;
  if (returning) patch.deadline = clockValue(...returning.slice(1));
  if (/no (?:return )?deadline|any return time|वापसी का समय तय नहीं/.test(text)) patch.deadline = null;

  const timeText = returning ? text.replace(returning[0], '') : text;
  const explicit = timeText.match(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/)
    || timeText.match(/\b(\d{1,2}):(\d{2})\b/);
  const local = timeText.match(/(?:सुबह|शाम|दोपहर|subah|shaam|dopahar)\s+(\d{1,2})(?:[:.](\d{2}))?\s*(?:बजे|baje)/);
  const period = periods.find(([, pattern]) => pattern.test(timeText))?.[0];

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
    if (explicit || local) {
    const match = explicit || local;
    const value = clockValue(match[1], match[2], match[3] || (local ? (period === 'morning' ? 'am' : 'pm') : ''));
    if (value !== null) {
      patch.exactTime = value;
      patch.period = value < 720 ? 'morning' : value < 960 ? 'afternoon' : 'evening';
    }
  } else if (period || beforeLunch || /any time|flexible|kabhi bhi|कभी भी/.test(text)) {
    patch.period = period || (beforeLunch ? 'morning' : 'any');
    patch.exactTime = null;
  }
  const duration = text.match(/\b(\d+(?:\.\d+)?)\s*(minutes?|mins?|hours?|hrs?|ghante|ghanta)\b|(\d+(?:\.\d+)?)\s*(मिनट|घंटे|घंटा)/);
  if (duration) {
    const units = duration[2] || duration[4];
    const value = Math.round(Number(duration[1] || duration[3]) * (/hour|hr|ghant|घंट/.test(units) ? 60 : 1));
    if (value > 0) patch.available = value;
  } else if (/half an hour|aadha ghanta|आधा घंटा/.test(text)) {
    patch.available = 30;
  } else if (/no time limit|समय की सीमा नहीं/.test(text)) {
    patch.available = null;
  }
  if (/\b(?:grandma|grandmother|grandpa|grandfather|elderly|senior|dadi|daadi|nani|dada|nana|buzurg)\b|दादी|नानी|दादा|नाना|बुज़ुर्ग|बुजुर्ग/.test(text)) patch.elder = true;
  if (/\b(?:alone|on my own|akele)\b|अकेल[ाीे]/.test(text)) patch.elder = false;
  const accessText = text.replace(clearWheelchair, '').replace(clearStairs, '');
  if (accessWords.wheelchair.test(accessText)) {
    patch.access = 'wheelchair';
  } else if (accessWords.stairs.test(accessText)) {
    patch.access = 'stairs';
  } else if (clearAccess.test(text) || accessText !== text ||
      (context.question === 'access' && /^(no|nahi|नहीं)[.!]?$/.test(text))) {
    patch.access = 'none';
  }
  const deity = Object.entries(deityWords).find(([, pattern]) => pattern.test(text))?.[0];
  const ritual = Object.entries(ritualWords).find(([, pattern]) => pattern.test(text))?.[0];
  if (deity) {
    patch.deity = deity;
    const previousTemple = temples.find(temple => temple.id === context.temple);
    if (previousTemple && previousTemple.deity !== deity && !patch.temple && !patch.unknownPlace) {
      patch.temple = null;
    }
  }
  if (ritual) patch.ritual = ritual;
  if (/any temple|koi bhi mandir|कोई भी मंदिर/.test(text)) {
    patch.temple = null;
    patch.deity = null;
    patch.unknownPlace = null;
  }
  if (/no ritual preference|any ritual|कोई भी पूजा/.test(text)) patch.ritual = null;
  if (/\bin hindi\b|hindi (?:mein|me)\b|हिंदी में|हिन्दी में/.test(text)) patch.language = 'hi';
  if (/\bin english\b|english (?:mein|me)\b|अंग्रेजी में|अंग्रेज़ी में/.test(text)) patch.language = 'en';
  if (/\bin hinglish\b|हिंग्लिश में/.test(text)) patch.language = 'mixed';
  return patch;
}

export function nextQuestion(requirements, asked) {
  if (requirements.city !== 'Jaipur') return asked.length >= 2 || asked.includes('place') ? null : 'place';
  if (requirements.unknownPlace) return asked.length >= 2 || asked.includes('place') ? null : 'place';
  if (asked.length >= 2) return null;
  if (!requirements.access && requirements.elder && !asked.includes('access')) return 'access';
  if (!requirements.period && !asked.includes('time')) return 'time';
  return null;
}

export function advance(session, input) {
  const patch = extract(input, { ...session.requirements, question: session.question });
  if (session.question === 'place' && !patch.city && !patch.unknownPlace && /^(?:yes|haan|हाँ|हां|जी)[.!]?$/i.test(input.trim())) {
    patch.city = 'Jaipur';
    patch.unknownPlace = null;
    patch.temple = null;
  }
  const meaningful = Object.keys(patch).length > 0;
  if (!meaningful && session.planned) return { ...session, retry: true };
  const requirements = { ...session.requirements, ...patch };
  const question = nextQuestion(requirements, session.asked);
  if (!meaningful && session.question) return { ...session, retry: true };
  const { language = session.language } = patch;
  return {
    language, requirements, question, retry: false, planned: !question,
    asked: question ? [...session.asked, question] : session.asked,
    history: [...session.history, input],
  };
}

export const timeLabel = minutes => {
  const hour = Math.floor(minutes / 60);
  return (hour % 12 || 12) + ':' + String(minutes % 60).padStart(2, '0') + (hour < 12 ? ' AM' : ' PM');
};

const asMinutes = time => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
const bounds = { morning: [300, 720, 540], afternoon: [720, 960, 750], evening: [960, 1320, 1020], any: [300, 1320, 540] };

export function schedule(temple, requirements) {
  const exact = requirements.exactTime;
  const [from, to, preferred] = exact == null ? bounds[requirements.period || 'any'] : [0, 1440, exact];
  const deadline = requirements.deadline ?? 1440;
  const latest = Math.min(to, deadline - (requirements.deadline != null ? 1 : 0));
  const duration = temple.minutes;
  if (duration > (requirements.available ?? Infinity)) return { kind: 'conflict' };
  const windows = temple.hours?.map(pair => pair.map(asMinutes)) || [[0, 1440]];
  for (const [opens, closes] of windows) {
    const first = Math.max(opens, from);
    const last = Math.min(closes, latest) - duration;
    if (last < first) continue;
    if (exact != null && (exact < first || exact > last)) continue;
    const start = exact ?? Math.max(first, Math.min(preferred, last));
    return { kind: temple.hours ? 'published' : 'unverified', start, end: start + duration };
  }
  return { kind: 'conflict' };
}

export function plan(requirements, dataset = temples) {
  if (requirements.city !== 'Jaipur' || requirements.unknownPlace) return { kind: 'location', options: [] };
  const access = requirements.access;
  const needsAccess = access === 'wheelchair' || access === 'stairs';
  const evaluated = dataset.filter(temple => !requirements.temple || temple.id === requirements.temple)
    .filter(temple => !requirements.deity || temple.deity === requirements.deity)
    .map(temple => {
      const suitable = access === 'wheelchair' ? temple.wheelchair : access === 'stairs' ? temple.stairs : true;
      return { temple, suitable, slot: schedule(temple, requirements),
        ritualMatch: !requirements.ritual || temple.rituals.includes(requirements.ritual) };
    })
    .filter(option => option.suitable !== false && option.slot.kind !== 'conflict');
  const accessVerified = evaluated.filter(option => option.suitable === true);
  const verified = accessVerified.filter(option => option.ritualMatch);
  const kind = !evaluated.length ? 'no-fit' : needsAccess && !accessVerified.length ? 'check-access'
    : !verified.length ? 'check-ritual' : 'recommend';
  const pool = verified.length ? verified : accessVerified.length ? accessVerified : evaluated;
  const score = option => Number(option.slot.kind === 'published') * 2 + Number(option.ritualMatch);
  const options = pool.sort((a, b) => score(b) - score(a) || a.temple.minutes - b.temple.minutes).slice(0, 2);
  return { kind, options };
}

import { advance, newSession, plan, timeLabel } from './planner.mjs';
import { temples } from './temples.mjs';
import { createVoice } from './speech.mjs';

const $ = id => document.getElementById(id);
const voice = createVoice();
let session = newSession();
let mode = 'ready';
let confirming = false;
let lastPlan = null;
let speechText = '';
let shareText = '';
let playingFrom = null;

const labels = {
  ready: ['Tap to speak', 'Ready to listen'],
  starting: ['Starting microphone', 'Check for a browser permission prompt.'],
  listening: ['Tap to finish', 'Listening…'],
  processing: ['Checking your request', 'Processing…'],
  confirm: ['Record again', 'Review or edit the words we heard.'],
  question: ['Tap to answer', 'Follow-up question'],
  planned: ['Tap to make a change', 'Itinerary ready'],
  speaking: ['Audio playing', 'Stop playback before using the microphone.'],
  error: ['Tap to retry', 'Check the message below or type instead.'],
};

const questions = {
  place: {
    en: 'This prototype covers Jaipur. Would you like to plan a visit there, or name a temple in Jaipur?',
    hi: 'अभी हम जयपुर की यात्रा की योजना बना सकते हैं। क्या आप जयपुर जाना चाहेंगे या वहाँ के किसी मंदिर का नाम बताएँगे?',
  },
  access: {
    en: 'Will anyone need a wheelchair or a route with no stairs?',
    hi: 'क्या किसी को व्हीलचेयर या बिना सीढ़ियों वाला रास्ता चाहिए?',
  },
  time: {
    en: 'Would you prefer morning, afternoon or evening? You can say “any time.”',
    hi: 'आप सुबह, दोपहर या शाम कब जाना चाहेंगे? आप कह सकते हैं, “कभी भी।”',
  },
};
const examples = {
  en: '“I’d like to visit a temple in Jaipur with my grandmother. She can’t climb stairs.”',
  hi: '“मुझे जयपुर में सुबह दादी के साथ मंदिर जाना है। उन्हें सीढ़ियाँ चढ़ने में दिक्कत होती है।”',
  mixed: '“Mujhe Jaipur mein dadi ke saath mandir jaana hai. Unhe seedhiyaan chadhne mein dikkat hoti hai.”',
};
const messages = {
  location: 'I couldn’t match the place you asked for. Say “Jaipur” or name a supported Jaipur temple such as Moti Dungri.',
  'check-access': 'I found no verified route that meets your access needs. These are places to contact before travelling.',
  'check-ritual': 'I couldn’t verify your requested ritual for these temples. Ask the temple about the ritual and its timing before leaving.',
  'no-fit': 'No temple in the dataset fits the current request. Try a different time, more time at the temple, or a different temple.',
  recommend: 'Here are options for your request. Confirm entry and darshan hours for your date before leaving.',
};
const summaries = {
  location: 'आपकी बताई जगह नहीं मिली। आप जयपुर या मोती डूंगरी मंदिर कह सकते हैं।',
  'check-access': 'आपकी ज़रूरत के अनुसार बिना सीढ़ियों वाला रास्ता सत्यापित नहीं है। जाने से पहले मंदिर से पूछें।',
  'check-ritual': 'आपकी बताई पूजा या आरती का समय सत्यापित नहीं है। जाने से पहले मंदिर से पूछें।',
  'no-fit': 'आपकी ज़रूरतों से मेल खाने वाला मंदिर नहीं मिला। आप समय या मंदिर बदल सकते हैं।',
  recommend: 'ये मंदिर आपकी यात्रा के विकल्प हैं। जाने से पहले मंदिर से दर्शन का समय पूछें।',
};

function state(next) {
  mode = next;
  const busy = ['starting', 'listening', 'processing', 'speaking'].includes(next);
  $('planner').dataset.voiceState = next;
  for (const opener of document.querySelectorAll('[data-guide]')) opener.disabled = busy;
  $('mic-title').textContent = labels[next][0];
  $('hint').textContent = labels[next][1];
  $('mic').setAttribute('aria-label', next === 'listening' ? 'Finish listening' : labels[next][0]);
  $('mic').classList.toggle('listening', next === 'listening');
  $('mic').disabled = !voice.canListen || (busy && next !== 'listening');
  $('language').disabled = busy;
  $('submit').disabled = busy;
  $('listen-question').disabled = busy && playingFrom !== 'listen-question';
  $('listen-plan').disabled = busy && playingFrom !== 'listen-plan';
  $('modify').disabled = busy;
}

const resting = () => confirming ? 'confirm' : session.question ? 'question' : session.planned ? 'planned' : 'ready';

function clearError() {
  $('error').hidden = true;
  $('error').textContent = '';
}

function showError(message) {
  $('error').textContent = message;
  $('error').hidden = false;
  $('text-panel').open = true;
  state('error');
}

function updateLanguage() {
  $('language').value = session.language;
  $('example').textContent = examples[session.language];
  $('example').lang = session.language === 'hi' ? 'hi' : 'en';
  if (session.question) renderQuestion();
}

function renderQuestion() {
  const question = questions[session.question];
  $('reply').hidden = !question;
  if (!question) return;
  const lang = session.language === 'hi' ? 'hi' : 'en';
  $('prompt').lang = lang;
  $('prompt').textContent = question[lang];
}

function renderConversation() {
  const r = session.requirements;
  const selected = temples.find(temple => temple.id === r.temple);
  const parts = [
    r.unknownPlace || selected?.name || r.city,
    r.exactTime != null ? timeLabel(r.exactTime) : r.period,
    r.available ? r.available + ' min available' : '',
    r.deadline != null ? 'back by ' + timeLabel(r.deadline) : '',
    r.elder ? 'older companion' : '',
    { stairs: 'step-free route', wheelchair: 'wheelchair route', none: 'no special access requested' }[r.access],
    r.deity, r.ritual,
  ].filter(Boolean);
  $('requirements').textContent = parts.length ? 'Your preferences · ' + parts.join(' · ') : 'Tell me where you’d like to go.';
  $('conversation').hidden = !session.history.length;
  $('history').replaceChildren(...session.history.map(turn => element('li', turn)));
  renderQuestion();
}

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function list(items, type) {
  const node = element(type);
  node.append(...items.map(item => element('li', item)));
  return node;
}

function makeOption(option, index, kind, r) {
  const { temple, slot, suitable, ritualMatch } = option;
  const warning = suitable !== true ? 'Confirm a continuous step-free route from drop-off to the darshan area, including gates and thresholds.' : 'Ask which entrance to use and confirm arrangements on the day.';
  const hasAccess = ['stairs', 'wheelchair'].includes(r.access);
  const sourceHours = temple.hours
    ? temple.hours.map(pair => pair.join('–')).join(', ') + ' (IST). ' + temple.hoursNote
    : 'Not verified. Confirm opening, closing and darshan times directly.';
  const verify = kind !== 'recommend' || slot.kind !== 'published' || (hasAccess && suitable !== true);
  const tag = verify ? 'Confirm before visiting' : index === 0 ? 'Suggested visit' : 'Alternative';
  const timing = timeLabel(slot.start) + '–' + timeLabel(slot.end) + ' IST';
  const reasons = [
    r.temple ? 'You asked for this temple.' : r.deity ? 'Matches your deity preference.' : 'Fits the requested planning window on paper.',
    slot.kind === 'published' ? 'The estimate fits within a published timing window.' : 'Opening and closing hours need confirmation.',
    hasAccess && suitable === true ? 'The dataset verifies the requested access.' : '',
    r.ritual ? (ritualMatch ? 'The source lists ' + r.ritual + '. Confirm its time.' : 'Requested ' + r.ritual + ' is not verified.') : '',
  ].filter(Boolean).join(' ');
  const steps = [
    'Before leaving, verify entry and darshan timings. ' + (hasAccess ? warning + ' ' : '') + (temple.contact ? 'Temple phone ' + temple.contact + '.' : ''),
    timing + ' · ' + ((verify || hasAccess) ? 'Provisional visit window' : 'Suggested visit window') + ' · ' + temple.minutes + ' minutes estimated onsite.',
    r.deadline != null
      ? 'Allow time for your return before ' + timeLabel(r.deadline) + ' IST. Move the visit earlier if your return journey needs more time.'
      : 'Allow extra time for your journey and any waiting at the temple.',
  ];
  const facts = [
    'Published timings · ' + sourceHours,
    'Stair-free route · ' + (temple.stairs == null ? 'Not verified' : temple.stairs ? 'Verified' : 'Known stairs'),
    'Wheelchair access · ' + (temple.wheelchair == null ? 'Not verified' : temple.wheelchair ? 'Verified' : 'Known barrier'),
    'Accessibility arrangements · ' + temple.arrangements,
  ];
  if (r.elder) facts.push('For an older companion, ask where you can sit or rest and confirm the closest drop-off.');
  const card = element('article', null, 'card');
  card.append(element('p', tag, 'tag'), element('h3', temple.name),
    element('p', temple.location + ' · ' + temple.description), element('p', reasons),
    list(steps, 'ol'), list(facts, 'ul'), element('p', 'Source review · ' + temple.verifiedOn));
  const sources = element('ul');
  for (const source of temple.sources) {
    const item = element('li');
    const title = source.includes('motidungri') ? 'Temple website' : source.includes('incredibleindia') ? 'Incredible India' : 'Rajasthan Tourism';
    const link = element('a', title);
    link.href = source;
    item.append(link);
    sources.append(item);
  }
  card.append(sources);
  return {
    card,
    text: [temple.name, tag, reasons, ...steps, ...facts, 'Source review ' + temple.verifiedOn, ...temple.sources].join('\n'),
  };
}

function renderPlan() {
  lastPlan = plan(session.requirements);
  const { kind, options } = lastPlan;
  $('result-title').textContent = kind === 'location' || kind === 'no-fit' ? 'Let’s adjust your visit' : 'Your Jaipur itinerary';
  $('plan-message').textContent = messages[kind];
  $('result').hidden = false;
  $('action-status').textContent = '';
  const rendered = options.map((option, index) => makeOption(option, index, kind, session.requirements));
  $('options').replaceChildren(...rendered.map(option => option.card));
  $('copy').hidden = $('share').hidden = !options.length;
  const best = options[0];
  const hindi = session.language === 'hi';
  speechText = hindi ? summaries[kind] : messages[kind];
  if (best) {
    speechText += hindi
      ? ' ' + best.temple.hindi + '। प्रस्तावित समय ' + new Intl.NumberFormat('hi-IN', { numberingSystem: 'deva' }).format(Math.floor(best.slot.start / 60)) + ' बजकर ' + new Intl.NumberFormat('hi-IN', { numberingSystem: 'deva' }).format(best.slot.start % 60) + ' मिनट है। मंदिर में लगभग ' + best.temple.minutes + ' मिनट रखें।'
      : ' ' + best.temple.name + '. Consider ' + timeLabel(best.slot.start) + ' for about ' + best.temple.minutes + ' minutes onsite, after confirming with the temple.';
  }
  $('speech-text').textContent = speechText;
  $('speech-text').lang = hindi ? 'hi' : 'en';
  shareText = ['Templore · Jaipur visit plan', messages[kind], ...rendered.map(option => option.text)].join('\n\n');
}

function play(button, text) {
  if (mode === 'speaking' && playingFrom === button) {
    voice.stopSpeaking();
    resetPlayback();
    return;
  }
  if (!voice.canSpeak) {
    $('action-status').textContent = 'Speech playback is unavailable on this browser.';
    if (button === 'listen-question') showError('Speech playback is unavailable. Read the question on screen.');
    return;
  }
  clearError();
  playingFrom = button;
  $(button).textContent = 'Stop audio';
  state('speaking');
  const started = voice.speak(text, session.language, error => {
    resetPlayback();
    if (error) {
      if (button === 'listen-plan') $('action-status').textContent = error;
      else showError(error);
    }
  });
  if (!started && playingFrom) resetPlayback();
}

function resetPlayback() {
  if (playingFrom) $(playingFrom).textContent = playingFrom === 'listen-plan' ? 'Listen to plan' : 'Listen to question';
  playingFrom = null;
  state(resting());
}

function preview(text) {
  $('live-transcript').textContent = text;
  $('live-transcript').hidden = !text;
}

function resetForm() {
  confirming = false;
  $('message').value = '';
  $('message-label').textContent = 'Describe or update your visit';
  $('submit').textContent = 'Continue';
  $('text-summary').textContent = 'Type instead';
  preview('');
}

$('mic').addEventListener('click', () => {
  if (mode === 'listening') {
    voice.stopListening();
    return;
  }
  clearError();
  state('starting');
  const accepted = voice.listen(session.language, {
    start: () => { preview(''); state('listening'); },
    preview,
    result: text => {
      confirming = true;
      preview('Heard · “' + text + '”');
      $('message').value = text;
      $('text-panel').open = true;
      $('text-summary').textContent = 'Review transcript';
      $('message-label').textContent = 'Edit the words we heard';
      $('submit').textContent = 'Use this transcript';
      state('confirm');
      $('submit').focus();
    },
    error: message => { preview(''); showError(message); },
  });
  if (!accepted && mode === 'starting') showError('The microphone is still finishing. Try again or type below.');
});

$('message-form').addEventListener('submit', async event => {
  event.preventDefault();
  if (['starting', 'listening', 'processing', 'speaking'].includes(mode)) return;
  const input = $('message').value.trim();
  if (!input) return showError('Enter a few words about your visit first.');
  clearError();
  state('processing');
  await new Promise(resolve => requestAnimationFrame(resolve));
  const next = advance(session, input);
  if (next.retry) return showError('I couldn’t use that answer. Try a short phrase such as “Jaipur,” “morning,” or “no stairs.”');
  session = next;
  resetForm();
  renderConversation();
  updateLanguage();
  state(resting());
  if (session.question) {
    $('result').hidden = true;
    if (voice.canSpeak) play('listen-question', $('prompt').textContent);
    if (voice.canListen && mode !== 'speaking') $('mic').focus();
    else $('message').focus();
  } else {
    $('text-panel').open = false;
    renderPlan();
    $('result-title').focus();
  }
});

$('language').addEventListener('change', event => {
  session.language = event.target.value;
  updateLanguage();
  if (session.planned && lastPlan) renderPlan();
});

$('listen-question').addEventListener('click', () => play('listen-question', $('prompt').textContent));
$('listen-plan').addEventListener('click', () => play('listen-plan', speechText));
$('restart').addEventListener('click', () => {
  voice.reset();
  session = newSession(session.language);
  lastPlan = null;
  resetForm();
  clearError();
  renderConversation();
  $('result').hidden = true;
  resetPlayback();
  if (voice.canListen) {
    $('text-panel').open = false;
    $('mic').focus();
  } else {
    $('text-panel').open = true;
    $('message').focus();
  }
});
$('modify').addEventListener('click', () => {
  if (voice.canListen) {
    $('mic').focus();
    $('hint').textContent = 'Tap the microphone and say what you’d like to change.';
  } else {
    $('text-panel').open = true;
    $('message').focus();
  }
});

async function copyPlan() {
  try {
    await navigator.clipboard.writeText(shareText);
    $('action-status').textContent = 'Itinerary copied.';
  } catch {
    const status = $('action-status');
    status.replaceChildren(element('span', 'Select and copy the itinerary below.'));
    const field = element('textarea');
    field.value = shareText;
    field.readOnly = true;
    field.setAttribute('aria-label', 'Copyable itinerary');
    status.append(field);
    field.focus();
    field.select();
  }
}

$('copy').addEventListener('click', copyPlan);
$('share').addEventListener('click', async () => {
  if (!navigator.share) return copyPlan();
  try {
    await navigator.share({ title: 'Templore · Jaipur visit plan', text: shareText });
    $('action-status').textContent = 'Itinerary shared.';
  } catch (error) {
    if (error.name !== 'AbortError') await copyPlan();
  }
});
const guide = $('guide');
for (const opener of document.querySelectorAll('[data-guide]')) {
  opener.addEventListener('click', () => guide.showModal());
}
$('close-guide').addEventListener('click', () => guide.close());
for (const temple of temples) {
  const entry = element('details');
  entry.name = 'jaipur-guide';
  const source = element('a', 'Visit information source');
  source.href = temple.sources[0];
  const select = element('button', 'Plan a visit here', 'primary');
  select.addEventListener('click', () => {
    guide.close();
    resetForm();
    clearError();
    $('text-panel').open = true;
    $('message').value = session.language === 'hi' ? 'मुझे ' + temple.hindi + ' जाना है।' : 'I would like to visit ' + temple.name + ' in Jaipur.';
    state(resting());
    $('message').focus();
  });
  const controls = element('div', null, 'guide-actions');
  controls.append(source, select);
  entry.append(element('summary', temple.name), element('p', temple.location + ' · ' + temple.description),
    element('p', temple.minutes + ' minutes estimated onsite. Step-free and wheelchair routes require confirmation with the temple.'), controls);
  $('guide-list').append(entry);
}

// Brief pixel accents respond to an intentional press without intercepting input.
document.addEventListener('click', event => {
  if (!event.target.closest('button') || !event.detail || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const parent = guide.open ? guide : document.body;
  const spark = element('span', null, 'pixel-spark');
  spark.setAttribute('aria-hidden', 'true');
  spark.style.left = event.clientX + 'px';
  spark.style.top = (event.clientY - 18) + 'px';
  parent.append(spark);
  setTimeout(() => spark.remove(), 450);
});

if (!voice.canListen) showError('Voice input is unavailable here. Try current Chrome on HTTPS or localhost, or type below.');
else state('ready');

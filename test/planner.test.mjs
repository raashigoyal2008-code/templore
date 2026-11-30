import test from 'node:test';
import assert from 'node:assert/strict';
import { advance, extract, newSession, plan, schedule } from '../public/planner.mjs';
import { temples } from '../public/temples.mjs';

test('English extracts exact time, elder, wheelchair, duration and ritual', () => {
  assert.deepEqual(extract('Take my grandmother to Moti Dungri at 9:15 am for aarti. We have 90 minutes and need a wheelchair.'),
    { city: 'Jaipur', temple: 'moti', unknownPlace: null, exactTime: 555, period: 'morning', available: 90, elder: true, access: 'wheelchair', deity: 'ganesh', ritual: 'aarti' });
});
test('Hinglish recognises the exemplar and skips redundant questions', () => {
  const session = advance(newSession('mixed'), 'Mujhe Jaipur mein dadi ke saath mandir jaana hai. Unhe seedhiyaan chadhne mein dikkat hoti hai aur humein lunch se pehle ghar lautna hai.');
  assert.equal(session.requirements.city, 'Jaipur');
  assert.equal(session.requirements.access, 'stairs');
  assert.equal(session.requirements.deadline, 720);
  assert.equal(session.question, null);
});
test('Devanagari input recognises city, access, time and duration', () => {
  const result = extract('मुझे जयपुर में सुबह ९ बजे दादी के साथ मंदिर जाना है। उन्हें सीढ़ियाँ चढ़ने में दिक्कत है। हमारे पास १ घंटा है।');
  assert.equal(result.city, 'Jaipur');
  assert.equal(result.unknownPlace, null);
  assert.equal(result.exactTime, 540);
  assert.equal(result.available, 60);
  assert.equal(result.access, 'stairs');
  assert.equal(result.elder, true);
});
test('follow-ups ask only for missing details and retry retains context', () => {
  let session = advance(newSession(), 'Jaipur with my grandmother');
  assert.equal(session.question, 'access');
  assert.equal(advance(session, 'uh').retry, true);
  session = advance(session, 'No');
  assert.equal(session.question, 'time');
  session = advance(session, 'Evening');
  assert.equal(session.question, null);
  assert.equal(session.requirements.access, 'none');
  session = advance(session, 'Change to morning');
  assert.equal(session.requirements.period, 'morning');
  assert.equal(session.requirements.elder, true);
});
test('coverage rejects unsupported locations and permits a correction', () => {
  let session = advance(newSession(), 'Visit a temple in Pune');
  assert.equal(session.question, 'place');
  session = advance(session, 'Delhi');
  assert.equal(plan(session.requirements).kind, 'location');
  session = advance(session, 'Jaipur in the morning');
  assert.equal(plan(session.requirements).kind, 'recommend');
});
test('unknown named temple is not silently substituted', () => {
  const session = advance(newSession(), 'Visit the Lotus Temple in Jaipur');
  assert.equal(session.question, 'place');
  assert.equal(plan(session.requirements).kind, 'location');
});
test('access never recommends an unverified route and excludes known barriers', () => {
  const requirements = { city: 'Jaipur', period: 'morning', access: 'wheelchair' };
  assert.equal(plan(requirements).kind, 'check-access');
  const [first, second, third] = temples;
  const result = plan(requirements, [{ ...first, wheelchair: false }, { ...second, wheelchair: true }, third]);
  assert.equal(result.kind, 'recommend');
  assert.deepEqual(result.options.map(option => option.temple.id), ['govind']);
});
test('published timings constrain duration and estimated departure', () => {
  const [moti] = temples;
  assert.equal(schedule(moti, { exactTime: 900, period: 'afternoon' }).kind, 'conflict');
  assert.equal(schedule(moti, { available: 20 }).kind, 'conflict');
  assert.equal(schedule(moti, { deadline: 720, exactTime: 700, period: 'morning' }).kind, 'conflict');
  assert.deepEqual(schedule(moti, { period: 'evening' }), { kind: 'published', start: 1020, end: 1050 });
});
test('unverified ritual and language preferences are surfaced', () => {
  const session = advance(newSession(), 'Jaipur in the morning. Pooja, in Hindi.');
  assert.equal(session.language, 'hi');
  assert.equal(plan(session.requirements).kind, 'check-ritual');
});
test('a wheelchair requirement for a companion takes precedence over stairs being okay', () => {
  let session = advance(newSession(), 'Jaipur in the morning. Stairs are okay for me, but my friend needs a wheelchair.');
  assert.equal(session.requirements.access, 'wheelchair');
  assert.equal(plan(session.requirements).kind, 'check-access');
  session = advance(session, 'No wheelchair needed, but I still need a step-free entrance.');
  assert.equal(session.requirements.access, 'stairs');
  session = advance(session, 'Stairs are okay now.');
  assert.equal(session.requirements.access, 'none');
});

test('24-hour return deadlines are separate from requested visit times', () => {
  const session = advance(newSession(), 'Jaipur in the evening, back by 18:00.');
  assert.equal(session.requirements.deadline, 1080);
  assert.equal(session.requirements.exactTime, null);
  assert.equal(session.requirements.period, 'evening');
  const options = plan(session.requirements).options;
  assert.ok(options.length);
  assert.ok(options.every(option => option.slot.end < 1080));
  const exact = extract('Jaipur at 16:45, back by 18:00');
  assert.equal(exact.exactTime, 1005);
  assert.equal(exact.deadline, 1080);
  assert.equal(extract('Jaipur at 4:45 pm, back by 6 pm').deadline, 1080);
});

test('Hinglish time words before mandir are not treated as a temple name', () => {
  let session = advance(newSession('mixed'), 'Jaipur mein Dadi ke saath subah 9 baje mandir jaana hai.');
  assert.equal(session.requirements.city, 'Jaipur');
  assert.equal(session.requirements.unknownPlace, null);
  assert.equal(session.requirements.exactTime, 540);
  assert.equal(session.question, 'access');
  session = advance(session, 'No');
  assert.equal(plan(session.requirements).kind, 'recommend');
});

test('switching to a deity clears an incompatible previously selected temple', () => {
  let session = advance(newSession(), 'I want to visit Birla Mandir in the morning.');
  assert.equal(session.requirements.temple, 'birla');
  session = advance(session, 'Changing to a Krishna temple.');
  assert.equal(session.requirements.temple, null);
  assert.equal(session.requirements.deity, 'krishna');
  assert.equal(session.requirements.period, 'morning');
  assert.ok(plan(session.requirements).options.some(option => option.temple.id === 'govind'));
});

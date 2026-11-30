const jaipur = 'https://www.tourism.rajasthan.gov.in/jaipur.html';
const unknown = 'Not verified';

// null represents missing evidence. Access is true only with route-specific evidence.
export const temples = [
  {
    id: 'moti', name: 'Moti Dungri Ganesh Temple', hindi: 'मोती डूंगरी गणेश मंदिर',
    aliases: ['moti dungri', 'moti doongri', 'moti dungari', 'मोती डूंगरी', 'मोती डूँगरी'],
    location: 'J. L. N. Marg, Jaipur', description: 'A Jaipur temple dedicated to Ganesha.',
    deity: 'ganesh', hours: [['05:30', '13:30'], ['16:30', '21:00']],
    hoursNote: 'Morning and evening windows published by the temple under Timings of Aarti. Confirm actual entry and darshan for your date.',
    restrictions: 'Individual aarti listings vary by day. Confirm directly.',
    rituals: ['aarti', 'darshan'], contact: '+916377719718',
    sources: ['https://www.motidungri.com/'],
    minutes: 30,
  },
  {
    id: 'govind', name: 'Govind Dev Ji Temple', hindi: 'गोविंद देव जी मंदिर',
    aliases: ['govind dev', 'govind ji', 'गोविंद देव', 'गोविन्द देव', 'गोविंद जी'],
    location: 'Jai Niwas Garden, Jaipur', description: 'A Krishna temple near City Palace.',
    deity: 'krishna', rituals: ['darshan'],
    sources: ['https://www.incredibleindia.gov.in/en/rajasthan/jaipur/govind-dev-ji-temple', jaipur],
    minutes: 35,
  },
  {
    id: 'birla', name: 'Birla Mandir', hindi: 'बिड़ला मंदिर',
    aliases: ['birla', 'lakshmi narayan', 'laxmi narayan', 'बिरला', 'बिड़ला', 'बिड़ला', 'लक्ष्मी नारायण'],
    location: 'Base of Moti Dungri, Jaipur', description: 'A white marble Lakshmi–Narayan temple on a raised platform.',
    arrangements: 'Rajasthan Tourism describes a raised platform. Entrance and darshan routes need confirmation.',
    deity: 'lakshmi', sources: ['https://www.tourism.rajasthan.gov.in/birla-temple.html'],
    minutes: 35,
  },
  {
    id: 'galta', name: 'Galtaji', hindi: 'गलताजी',
    aliases: ['galtaji', 'galta ji', 'गलताजी', 'गलता जी'],
    location: 'Galta, Jaipur', description: 'A pilgrimage complex in the hills east of Jaipur.',
    arrangements: 'The complex includes hill terrain. Ask about the specific route you would take.',
    deity: 'hanuman', sources: [jaipur],
    minutes: 50,
  },
  {
    id: 'akshardham', name: 'Akshardham Temple', hindi: 'अक्षरधाम मंदिर',
    aliases: ['akshardham', 'akshar dham', 'swaminarayan', 'अक्षरधाम', 'स्वामीनारायण'],
    location: 'Vaishali Nagar, Jaipur', description: 'A Swaminarayan temple known for its carved architecture.',
    deity: 'swaminarayan', sources: [jaipur],
    minutes: 40,
  },
].map(temple => ({
  city: 'Jaipur', hours: null, hoursNote: unknown, stairs: null, wheelchair: null,
  arrangements: unknown, rituals: [], contact: null, verifiedOn: '2026-11-29',
  verification: 'Identity source-checked. Hours and access are assessed separately.',
  ...temple,
}));

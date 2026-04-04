/**
 * Lightweight intent detector for WhatsApp messages
 * Returns: 'admission' | 'fee' | 'course' | 'support' | 'general'
 */

const INTENTS = {
  admission: [
    'admission', 'apply', 'application', 'enroll', 'enrollment', 'join',
    'seat', 'seats', 'cutoff', 'merit', 'counseling', 'registration', 'form',
    'register', 'intake', 'apply now', 'how to join',
  ],
  fee: [
    'fee', 'fees', 'cost', 'price', 'tuition', 'scholarship', 'amount',
    'hostel fee', 'payment', 'instalment', 'installment', 'waiver',
    'discount', 'stipend', 'rupees', 'rs.', '₹',
  ],
  course: [
    'course', 'courses', 'program', 'branch', 'department', 'subject',
    'cse', 'ece', 'eee', 'mech', 'civil', 'it', 'mba', 'mca', 'bca',
    'bsc', 'b.tech', 'm.tech', 'bba', 'degree', 'diploma', 'pg', 'ug',
    'specialization', 'stream',
  ],
  support: [
    'help', 'support', 'issue', 'problem', 'complaint', 'urgent',
    'emergency', 'not working', 'stuck', 'disappointed', 'wrong',
    'mistake', 'error', 'human', 'staff', 'person', 'officer',
  ],
  general: [
    'timing', 'timings', 'time', 'office', 'hours', 'open', 'close',
    'address', 'location', 'map', 'contact', 'phone', 'email',
    'website', 'website link', 'hostel', 'transport', 'bus',
    'library', 'canteen', 'facilities', 'infrastructure',
  ],
};

const detectIntent = (text) => {
  if (!text) return 'general';
  const lower = text.toLowerCase();

  for (const [intent, keywords] of Object.entries(INTENTS)) {
    for (const kw of keywords) {
      if (lower.includes(kw)) return intent;
    }
  }
  return 'general';
};

const shouldCollectLead = (intent) => {
  return ['admission', 'fee', 'course'].includes(intent);
};

const isHumanHandoffRequest = (text) => {
  if (!text) return false;
  const lower = text.toLowerCase();
  return /\b(human|real person|staff|officer|connect me|talk to someone|speak to)\b/.test(lower);
};

module.exports = { detectIntent, shouldCollectLead, isHumanHandoffRequest };

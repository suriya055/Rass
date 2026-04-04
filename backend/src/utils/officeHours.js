const DEFAULT_DAYS = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

const parseTimeToMinutes = (hhmm, fallbackMinutes) => {
  if (typeof hhmm !== 'string') return fallbackMinutes;
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!m) return fallbackMinutes;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (Number.isNaN(h) || Number.isNaN(min) || h < 0 || h > 23 || min < 0 || min > 59) return fallbackMinutes;
  return h * 60 + min;
};

const weekdayToCode = (weekdayShort) => {
  const map = { Mon: 'MON', Tue: 'TUE', Wed: 'WED', Thu: 'THU', Fri: 'FRI', Sat: 'SAT', Sun: 'SUN' };
  return map[weekdayShort] || null;
};

const getZonedParts = (date, timeZone) => {
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone,
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const parts = fmt.formatToParts(date);
  const get = (type) => parts.find((p) => p.type === type)?.value;
  return {
    weekdayShort: get('weekday'),
    hour: Number(get('hour')),
    minute: Number(get('minute')),
  };
};

/**
 * Returns true if "now" falls within office hours based on Settings fields:
 * - officeTimezone, officeOpenTime, officeCloseTime, officeOpenDays
 */
const isWithinOfficeHours = (settings, now = new Date()) => {
  const tz = settings?.officeTimezone || 'Asia/Kolkata';
  const { weekdayShort, hour, minute } = getZonedParts(now, tz);
  const dayCode = weekdayToCode(weekdayShort);

  const openDays = Array.isArray(settings?.officeOpenDays) && settings.officeOpenDays.length
    ? settings.officeOpenDays.map((d) => String(d).toUpperCase())
    : DEFAULT_DAYS;

  if (!dayCode || !openDays.includes(dayCode)) return false;

  const openMins = parseTimeToMinutes(settings?.officeOpenTime, 9 * 60);
  const closeMins = parseTimeToMinutes(settings?.officeCloseTime, 17 * 60);
  const nowMins = hour * 60 + minute;

  if (openMins === closeMins) return true; // 24h open
  if (openMins < closeMins) return nowMins >= openMins && nowMins < closeMins;
  // Overnight shift (e.g., 22:00 -> 06:00)
  return nowMins >= openMins || nowMins < closeMins;
};

module.exports = { isWithinOfficeHours };


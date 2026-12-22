import type { AssignmentInput } from '@/lib/types';

function unfoldIcsLines(raw: string): string[] {
  const normalized = raw.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const lines = normalized.split('\n');
  const unfolded: string[] = [];

  for (const line of lines) {
    if ((line.startsWith(' ') || line.startsWith('\t')) && unfolded.length > 0) {
      unfolded[unfolded.length - 1] += line.slice(1);
    } else {
      unfolded.push(line);
    }
  }
  return unfolded;
}

function unescapeIcsText(value: string): string {
  return value
    .replace(/\\n/gi, '\n')
    .replace(/\\,/g, ',')
    .replace(/\\;/g, ';')
    .replace(/\\\\/g, '\\')
    .trim();
}

function parseIcsDate(rawValue: string): string | null {
  const value = rawValue.trim();

  // YYYYMMDD (all-day date)
  const dateOnly = /^(\d{4})(\d{2})(\d{2})$/.exec(value);
  if (dateOnly) {
    const [, y, m, d] = dateOnly;
    return new Date(`${y}-${m}-${d}T23:59:00Z`).toISOString();
  }

  // YYYYMMDDTHHMMSSZ (UTC)
  const utcMatch = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/.exec(value);
  if (utcMatch) {
    const [, y, m, d, hh, mm, ss] = utcMatch;
    return new Date(`${y}-${m}-${d}T${hh}:${mm}:${ss}Z`).toISOString();
  }

  // YYYYMMDDTHHMMSS (floating/local fallback)
  const localMatch = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})$/.exec(value);
  if (localMatch) {
    const [, y, m, d, hh, mm, ss] = localMatch;
    return new Date(`${y}-${m}-${d}T${hh}:${mm}:${ss}`).toISOString();
  }

  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? null : new Date(parsed).toISOString();
}

export function parseIcsToAssignments(
  icsText: string,
  courseName?: string | null
): AssignmentInput[] {
  const lines = unfoldIcsLines(icsText);
  const items: AssignmentInput[] = [];

  let inEvent = false;
  let current: Record<string, string> = {};

  for (const line of lines) {
    if (line === 'BEGIN:VEVENT') {
      inEvent = true;
      current = {};
      continue;
    }

    if (line === 'END:VEVENT') {
      inEvent = false;
      const rawTitle = current['SUMMARY'];
      if (rawTitle) {
        const uid = current['UID']?.trim() || null;
        const dueRaw = current['DUE'] || current['DTSTART'] || '';
        const dueIso = dueRaw ? parseIcsDate(dueRaw) : null;
        const url = current['URL']?.trim() || null;
        const description = current['DESCRIPTION']
          ? unescapeIcsText(current['DESCRIPTION'])
          : null;

        items.push({
          source: 'ics',
          external_id: uid ? `ics:${uid}` : null,
          course_name: courseName?.trim() || 'Calendar Feed',
          title: unescapeIcsText(rawTitle),
          description,
          url,
          due_at: dueIso,
          priority: 'normal',
        });
      }
      current = {};
      continue;
    }

    if (!inEvent) continue;

    const colonIdx = line.indexOf(':');
    if (colonIdx === -1) continue;

    const propPart = line.slice(0, colonIdx);
    const valuePart = line.slice(colonIdx + 1);
    const propName = propPart.split(';')[0].toUpperCase();
    current[propName] = valuePart;
  }

  return items;
}
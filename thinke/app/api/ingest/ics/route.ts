import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import { parseIcsToAssignments } from '@/lib/ingest/ics';

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      feedUrl?: string;
      icsText?: string;
      courseName?: string;
    };

    let rawIcs = body.icsText?.trim() || '';

    if (!rawIcs && body.feedUrl?.trim()) {
      const parsedUrl = new URL(body.feedUrl.trim());
      if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
        return NextResponse.json(
          { error: 'Feed URL must use http or https.' },
          { status: 400 }
        );
      }

      const res = await fetch(parsedUrl.toString(), {
        headers: { 'User-Agent': 'thinke-ics-importer/1.0' },
        cache: 'no-store',
      });

      if (!res.ok) {
        return NextResponse.json(
          { error: `Failed to fetch ICS feed (${res.status}).` },
          { status: 502 }
        );
      }

      rawIcs = await res.text();
    }

    if (!rawIcs.includes('BEGIN:VCALENDAR') && !rawIcs.includes('BEGIN:VEVENT')) {
      return NextResponse.json(
        { error: 'Invalid ICS content: no VEVENT entries found.' },
        { status: 400 }
      );
    }

    const parsedItems = parseIcsToAssignments(rawIcs, body.courseName);
    if (parsedItems.length === 0) {
      return NextResponse.json(
        { error: 'No events with a SUMMARY were found in that ICS.' },
        { status: 400 }
      );
    }

    const withUid = parsedItems.filter((item) => item.external_id);
    const withoutUid = parsedItems.filter((item) => !item.external_id);

    let upsertedCount = 0;

    if (withUid.length > 0) {
      const { data, error } = await supabase
        .from('assignments')
        .upsert(withUid, { onConflict: 'source,external_id' })
        .select('id');

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }
      upsertedCount += data?.length ?? withUid.length;
    }

    if (withoutUid.length > 0) {
      const { data, error } = await supabase
        .from('assignments')
        .insert(withoutUid)
        .select('id');

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }
      upsertedCount += data?.length ?? withoutUid.length;
    }

    return NextResponse.json({
      imported: upsertedCount,
      parsed: parsedItems.length,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'ICS import failed.' },
      { status: 500 }
    );
  }
}
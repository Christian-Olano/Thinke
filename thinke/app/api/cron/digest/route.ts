import { NextResponse } from 'next/server';
import { Resend } from 'resend';
import { supabase } from '@/lib/supabase';
import type { Assignment } from '@/lib/types';

type ReminderWindow = 'overdue' | '24h' | '72h' | 'no_due_date';

function getWindow(dueAt: string | null, nowMs: number): ReminderWindow | null {
  if (!dueAt) return 'no_due_date';
  const diffHours = (new Date(dueAt).getTime() - nowMs) / (1000 * 60 * 60);
  if (diffHours < 0) return 'overdue';
  if (diffHours <= 24) return '24h';
  if (diffHours <= 72) return '72h';
  return null;
}

function formatDue(iso: string | null) {
  if (!iso) return 'No due date listed';
  return new Intl.DateTimeFormat('en-PH', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Manila',
  }).format(new Date(iso));
}

function renderSection(title: string, items: Assignment[]) {
  if (items.length === 0) return '';
  const rows = items
    .map(
      (item) => `
      <li style="margin-bottom: 10px;">
        <strong>${item.title}</strong>
        <span style="color:#6b7280;font-size:12px;"> (${item.source.toUpperCase()}${item.course_name ? ` · ${item.course_name}` : ''})</span><br/>
        <span style="font-size:13px;color:#374151;">Due: ${formatDue(item.due_at)}</span>
        ${item.url ? `<br/><a href="${item.url}" style="font-size:13px;color:#7c3aed;">Open link →</a>` : ''}
      </li>`
    )
    .join('');
  return `<h3 style="margin:18px 0 8px;color:#111827;">${title} (${items.length})</h3><ul style="padding-left:18px;margin:0;">${rows}</ul>`;
}

export async function GET(req: Request) {
  // Simple auth check so random visitors can't trigger your email
  const authHeader = req.headers.get('authorization');
  const url = new URL(req.url);
  const querySecret = url.searchParams.get('secret');
  const secret = process.env.CRON_SECRET;

  if (secret && authHeader !== `Bearer ${secret}` && querySecret !== secret) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const resendKey = process.env.RESEND_API_KEY;
  const toEmail = process.env.DIGEST_TO_EMAIL;
  if (!resendKey || !toEmail) {
    return NextResponse.json(
      { error: 'Missing RESEND_API_KEY or DIGEST_TO_EMAIL in .env.local' },
      { status: 500 }
    );
  }

  // 1. Fetch all pending assignments
  const { data: pending, error: fetchError } = await supabase
    .from('assignments')
    .select('*')
    .eq('status', 'pending')
    .order('due_at', { ascending: true, nullsFirst: false });

  if (fetchError) {
    return NextResponse.json({ error: fetchError.message }, { status: 500 });
  }

  const now = new Date();
  const today = now.toISOString().slice(0, 10); // YYYY-MM-DD (UTC)

  // 2. Fetch today's already-sent logs so we don't spam duplicates
  const { data: sentLogs, error: logFetchError } = await supabase
    .from('notification_logs')
    .select('assignment_id, reminder_window')
    .eq('sent_date', today)
    .eq('channel', 'email');

  if (logFetchError) {
    return NextResponse.json({ error: logFetchError.message }, { status: 500 });
  }

  const sentSet = new Set(
    (sentLogs ?? []).map((l) => `${l.assignment_id}:${l.reminder_window}`)
  );

  // 3. Bucket unsent items by reminder window
  const buckets: Record<ReminderWindow, Assignment[]> = {
    overdue: [],
    '24h': [],
    '72h': [],
    no_due_date: [],
  };
  const toLog: { assignment_id: string; reminder_window: ReminderWindow; sent_date: string; channel: 'email' }[] = [];

  for (const item of (pending ?? []) as Assignment[]) {
    const win = getWindow(item.due_at, now.getTime());
    if (!win) continue;
    const key = `${item.id}:${win}`;
    if (sentSet.has(key)) continue;

    buckets[win].push(item);
    toLog.push({
      assignment_id: item.id,
      reminder_window: win,
      sent_date: today,
      channel: 'email',
    });
  }

  if (toLog.length === 0) {
    return NextResponse.json({ message: 'No new reminders to send today.' });
  }

  // 4. Send the email digest via Resend
  const resend = new Resend(resendKey);
  const html = `
    <div style="font-family:system-ui,-apple-system,sans-serif;max-width:560px;margin:0 auto;color:#111827;">
      <h2 style="margin-bottom:4px;color:#6d28d9;">thinke Daily Digest</h2>
      <p style="margin-top:0;color:#6b7280;font-size:13px;">Here are your pending deadlines that haven't been reminded today.</p>
      ${renderSection('🚨 Overdue', buckets.overdue)}
      ${renderSection('⏰ Due within 24 hours', buckets['24h'])}
      ${renderSection('📅 Due within 72 hours', buckets['72h'])}
      ${renderSection('🔗 No due date listed', buckets.no_due_date)}
    </div>
  `;

  const { error: sendError } = await resend.emails.send({
    from: 'thinke <onboarding@resend.dev>',
    to: [toEmail],
    subject: `thinke: ${toLog.length} pending deadline${toLog.length > 1 ? 's' : ''} (${buckets.overdue.length} overdue)`,
    html,
  });

  if (sendError) {
    return NextResponse.json({ error: sendError.message }, { status: 500 });
  }

  // 5. Record sent logs so re-running today won't duplicate
  await supabase.from('notification_logs').insert(toLog);

  return NextResponse.json({
    sent: true,
    count: toLog.length,
    buckets: {
      overdue: buckets.overdue.length,
      '24h': buckets['24h'].length,
      '72h': buckets['72h'].length,
      no_due_date: buckets.no_due_date.length,
    },
  });
}
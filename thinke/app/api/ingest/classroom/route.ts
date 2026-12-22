import { NextResponse } from 'next/server';
import { google } from 'googleapis';
import { supabase } from '@/lib/supabase';
import type { AssignmentInput } from '@/lib/types';

const DAYS_BACK = 30;

function toDueIso(
  dueDate?: { year?: number | null; month?: number | null; day?: number | null } | null,
  dueTime?: { hours?: number | null; minutes?: number | null } | null
): string | null {
  if (!dueDate?.year || !dueDate?.month || !dueDate?.day) return null;
  const hh = String(dueTime?.hours ?? 23).padStart(2, '0');
  const mm = String(dueTime?.minutes ?? 59).padStart(2, '0');
  const month = String(dueDate.month).padStart(2, '0');
  const day = String(dueDate.day).padStart(2, '0');
  return new Date(`${dueDate.year}-${month}-${day}T${hh}:${mm}:00Z`).toISOString();
}

export async function POST() {
  const { data: account, error: accountError } = await supabase
    .from('connected_accounts')
    .select('*')
    .eq('provider', 'google_classroom')
    .single();

  if (accountError || !account?.refresh_token) {
    return NextResponse.json(
      { error: 'Google Classroom not connected yet. Visit /api/auth/google first.' },
      { status: 401 }
    );
  }

  const oauth2Client = new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    process.env.GOOGLE_REDIRECT_URI
  );

  oauth2Client.setCredentials({
    access_token: account.access_token ?? undefined,
    refresh_token: account.refresh_token,
    expiry_date: account.expiry_date ?? undefined,
  });

  const classroom = google.classroom({ version: 'v1', auth: oauth2Client });
  const cutoffTime = Date.now() - DAYS_BACK * 24 * 60 * 60 * 1000;

  try {
    const coursesRes = await classroom.courses.list({
      courseStates: ['ACTIVE'],
      pageSize: 20,
    });

    const courses = coursesRes.data.courses ?? [];
    const itemsToUpsert: (AssignmentInput & { status: 'pending' | 'submitted' })[] = [];

    for (const course of courses) {
      if (!course.id) continue;

      const workRes = await classroom.courses.courseWork.list({
        courseId: course.id,
        orderBy: 'dueDate desc',
        pageSize: 50,
      });

      const workItems = workRes.data.courseWork ?? [];

      for (const work of workItems) {
        if (!work.id || !work.title) continue;

        const dueIso = toDueIso(work.dueDate, work.dueTime);

        // Skip old assignments past the cutoff
        if (dueIso && new Date(dueIso).getTime() < cutoffTime) {
          continue;
        }

        // Skip undated items created before the cutoff
        if (
          !dueIso &&
          work.creationTime &&
          new Date(work.creationTime).getTime() < cutoffTime
        ) {
          continue;
        }

        let status: 'pending' | 'submitted' = 'pending';
        try {
          const subRes = await classroom.courses.courseWork.studentSubmissions.list({
            courseId: course.id,
            courseWorkId: work.id,
            userId: 'me',
          });
          const state = subRes.data.studentSubmissions?.[0]?.state;
          if (state === 'TURNED_IN' || state === 'RETURNED') {
            status = 'submitted';
          }
        } catch {
          // Keep as pending if submission state isn't readable
        }

        // Skip already-submitted tasks
        if (status === 'submitted') continue;

        itemsToUpsert.push({
          source: 'classroom',
          external_id: `gc:${course.id}:${work.id}`,
          course_name: course.name ?? 'Google Classroom',
          title: work.title,
          description: work.description ?? null,
          url: work.alternateLink ?? null,
          due_at: dueIso,
          priority: 'normal',
          status,
        });
      }
    }

    if (itemsToUpsert.length > 0) {
      const { error: upsertError } = await supabase
        .from('assignments')
        .upsert(itemsToUpsert, { onConflict: 'source,external_id' });

      if (upsertError) {
        return NextResponse.json({ error: upsertError.message }, { status: 500 });
      }
    }

    return NextResponse.json({
      syncedCourses: courses.length,
      syncedAssignments: itemsToUpsert.length,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Google Classroom sync failed' },
      { status: 500 }
    );
  }
}
import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import type { AssignmentInput, AssignmentStatus } from '@/lib/types';

export async function GET() {
  const { data, error } = await supabase
    .from('assignments')
    .select('*')
    .neq('status', 'dismissed')
    .order('due_at', { ascending: true, nullsFirst: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ assignments: data ?? [] });
}

export async function POST(req: Request) {
  const body = (await req.json()) as Partial<AssignmentInput>;

  if (!body.title?.trim()) {
    return NextResponse.json({ error: 'Title is required' }, { status: 400 });
  }

  const payload: AssignmentInput = {
    source: body.source ?? 'manual',
    title: body.title.trim(),
    course_name: body.course_name?.trim() || null,
    url: body.url?.trim() || null,
    description: body.description?.trim() || null,
    due_at: body.due_at ? new Date(body.due_at).toISOString() : null,
    priority: body.priority ?? 'normal',
    external_id: body.external_id ?? null,
  };

  const { data, error } = await supabase
    .from('assignments')
    .insert(payload)
    .select('*')
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ assignment: data }, { status: 201 });
}

export async function PATCH(req: Request) {
  const { id, status, completed_at } = (await req.json()) as {
    id?: string;
    status?: AssignmentStatus | string;
    completed_at?: string | null;
  };

  if (!id || !status) {
    return NextResponse.json({ error: 'id and status are required' }, { status: 400 });
  }

  const normalizedStatus = String(status).toUpperCase();
  const patchPayload: Record<string, unknown> = { status: normalizedStatus };
  if (completed_at !== undefined) {
    patchPayload.completed_at = completed_at;
  }

  let { data, error } = await supabase
    .from('assignments')
    .update(patchPayload)
    .eq('id', id)
    .select('*')
    .single();

  if (error && /completed_at/i.test(error.message)) {
    const retry = await supabase
      .from('assignments')
      .update({ status: normalizedStatus })
      .eq('id', id)
      .select('*')
      .single();
    data = retry.data;
    error = retry.error;
  }

  if (error) {
    console.error('PATCH /api/assignments Supabase error:', error);
    return NextResponse.json({ error: error.message, code: error.code }, { status: 500 });
  }

  return NextResponse.json({ assignment: data });
}
export async function DELETE(req: Request) {
  const url = new URL(req.url);
  const id = url.searchParams.get('id');

  if (!id) {
    return NextResponse.json({ error: 'id is required' }, { status: 400 });
  }

  const { error } = await supabase
    .from('assignments')
    .delete()
    .eq('id', id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ deleted: true, id });
}

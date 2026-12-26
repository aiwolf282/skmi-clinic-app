import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const CLINIC_IDS: Record<'nagercoil' | 'tenkasi', string> = {
  nagercoil: '5cf7cd50-7466-4c5e-b7c3-0c1229cab958',
  tenkasi: '2422922d-3792-4477-8309-b48916cfa6a8',
};

export async function POST(req: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    return NextResponse.json(
      { error: 'Server missing SUPABASE_SERVICE_ROLE_KEY.' },
      { status: 500 }
    );
  }

  const body = (await req.json().catch(() => null)) as {
    branch?: string;
    patient_name?: string;
    register_number?: string | null;
    booking_type?: 'walk-in' | 'pre-book';
  } | null;

  const branch = body?.branch === 'tenkasi' ? 'tenkasi' : body?.branch === 'nagercoil' ? 'nagercoil' : null;
  const patientName = body?.patient_name?.trim();
  if (!branch || !patientName) {
    return NextResponse.json({ error: 'Valid branch and patient_name are required.' }, { status: 400 });
  }

  const clinicId = CLINIC_IDS[branch];
  const adminDb = createClient(url, serviceKey, {
    db: { schema: 'public' },
    auth: { persistSession: false },
  });

  const { data: existing, error: existingErr } = await adminDb
    .from('queue_entries')
    .select('token_number')
    .eq('clinic_id', clinicId)
    .order('token_number', { ascending: false })
    .limit(1);

  if (existingErr) {
    return NextResponse.json({ error: existingErr.message }, { status: 500 });
  }

  const nextToken = ((existing?.[0] as { token_number?: number } | undefined)?.token_number ?? 0) + 1;

  const { error: insertErr } = await adminDb.from('queue_entries').insert({
    clinic_id: clinicId,
    patient_name: patientName,
    register_number: body?.register_number ?? null,
    token_number: nextToken,
    position: nextToken,
    status: 'waiting',
    visit_purpose: 'consultation',
    booking_type: body?.booking_type ?? 'walk-in',
    patient_count: 1,
    room_count: 1,
  });

  if (insertErr) {
    return NextResponse.json({ error: insertErr.message }, { status: 500 });
  }

  return NextResponse.json({ token_number: nextToken, clinic_id: clinicId });
}

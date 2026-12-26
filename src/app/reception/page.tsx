'use client';
import QRCode from "qrcode";

import React, { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { useStaffProfile } from '@/hooks/useStaffProfile';

type QueueClinic = {
  id: string;
  legacy_id: string | null;
  branch: string | null;
  name: string;
  area: string | null;
  address: string | null;
  specialty: string | null;
  avg_consult_minutes: number | null;
  avg_consult_mins: number | null;
  is_paused: boolean;
  is_closed: boolean;
};

type QueueEntry = {
  id: string;
  legacy_id: string | null;
  clinic_id: string;
  patient_id: string | null;
  patient_name: string;
  patient_phone: string | null;
  register_number: string | null;
  token_number: number;
  position: number;
  status: string;
  visit_purpose: string | null;
  booking_type: string | null;
  room_count: number | null;
  patient_count: number | null;
  created_at: string;
};

type PatientRecord = {
  id: string;
  reg_no: string;
  patient_name?: string | null;
  name?: string | null;
  age_gender?: string | null;
  phone?: string | null;
  address?: string | null;
  notes?: string | null;
  branch?: string | null;
};

function getPatientName(p: PatientRecord): string {
  return String(p?.patient_name ?? p?.name ?? '').trim();
}

let browserSupabase: SupabaseClient | null = null;

function getSupabaseClient(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  if (!browserSupabase) {
    browserSupabase = createClient(url, key, {
      realtime: { params: { eventsPerSecond: 10 } },
    });
  }
  return browserSupabase;
}

function inferBranchKey(clinic: QueueClinic): string {
  const hay = `${clinic.branch ?? ''} ${clinic.name ?? ''} ${clinic.address ?? ''}`.toLowerCase();
  if (hay.includes('tenkasi')) return 'tenkasi';
  if (hay.includes('nagercoil')) return 'nagercoil';
  return clinic.id;
}

function buildQrMatrix(text: string, size = 21): boolean[][] {
  const grid: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));
  const drawFinder = (r0: number, c0: number) => {
    for (let r = -1; r <= 7; r++) {
      for (let c = -1; c <= 7; c++) {
        const rr = r0 + r;
        const cc = c0 + c;
        if (rr < 0 || cc < 0 || rr >= size || cc >= size) continue;
        const isBorder = r === 0 || r === 6 || c === 0 || c === 6;
        const isCore = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        const isSep = r === -1 || r === 7 || c === -1 || c === 7;
        grid[rr][cc] = !isSep && (isBorder || isCore);
      }
    }
  };
  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const inFinder = (r < 8 && c < 8) || (r < 8 && c >= size - 8) || (r >= size - 8 && c < 8);
      if (inFinder) continue;
      const mix = (hash ^ Math.imul(r + 1, 73856093) ^ Math.imul(c + 1, 19349663)) >>> 0;
      grid[r][c] = mix % 3 === 0;
    }
  }
  return grid;
}

function ReceptionWorkspaceContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { profile: staffProfile, loading: profileLoading } = useStaffProfile();
  const patientFetchIdRef = React.useRef(0);
  const rawBranchParam = searchParams.get('branch')?.toLowerCase() ?? null;
  const requestedBranch = rawBranchParam ?? (staffProfile?.branch ? staffProfile.branch.toLowerCase() : 'nagercoil');

  const [clinics, setClinics] = useState<QueueClinic[]>([]);
  const [selectedClinicId, setSelectedClinicId] = useState('');
  const [entries, setEntries] = useState<QueueEntry[]>([]);
  const [patients, setPatients] = useState<PatientRecord[]>([]);
  const [patientTotal, setPatientTotal] = useState<number>(0);
  const [patientSearch, setPatientSearch] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);

  const [regNo, setRegNo] = useState('');
  const [patientName, setPatientName] = useState('');
  const [ageGender, setAgeGender] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [visitPurpose, setVisitPurpose] = useState<'consultation' | 'medicine-pickup'>('consultation');
  const [patientCount, setPatientCount] = useState(1);
  const [addToQueue, setAddToQueue] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editingPatient, setEditingPatient] = useState<PatientRecord | null>(null);
  const [editRegNo, setEditRegNo] = useState('');
  const [editName, setEditName] = useState('');
  const [editAgeGender, setEditAgeGender] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editAddress, setEditAddress] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const [hoursLabel, setHoursLabel] = useState('10:00 AM - 1:30 PM');
  const [avgMins, setAvgMins] = useState(10);
  const [openDays, setOpenDays] = useState('Sun');
  const [nextOpen, setNextOpen] = useState('Sun, 6 Dec, 2026');
  const [showHoursModal, setShowHoursModal] = useState(false);
  const [showVisitedModal, setShowVisitedModal] = useState(false);
  const [visitedRange, setVisitedRange] = useState<"today" | "7d" | "all">("all");
  const [visitedType, setVisitedType] = useState<"all" | "consultation" | "medicine" | "online" | "walkin">("all");
  const [showQrModal, setShowQrModal] = useState(false);
  const [showTvModal, setShowTvModal] = useState(false);

  const supabase = useMemo(() => getSupabaseClient(), []);
  const isBranchLocked = staffProfile?.role === 'staffnagercoil' || staffProfile?.role === 'adminnagercoil' || staffProfile?.role === 'stafftenkasi' || staffProfile?.role === 'admintenkasi';

  const loadClinics = useCallback(async () => {
    if (!supabase) {
      setErrorMsg('Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY.');
      return;
    }
    const { data, error } = await supabase.from('queue_clinics').select('*').order('name');
    if (error) {
      setErrorMsg(`queue_clinics error: ${error.message}`);
      return;
    }
    const list = (data ?? []) as QueueClinic[];
    setClinics(list);
    if (list.length > 0) {
      const matched =
        list.find((c) => c.id === requestedBranch || c.legacy_id === requestedBranch) ??
        list.find((c) => inferBranchKey(c) === requestedBranch) ??
        list[0];
      setSelectedClinicId(matched.id);
    }
  }, [requestedBranch, supabase]);

  const loadEntries = useCallback(
    async (clinicId: string) => {
      if (!supabase || !clinicId) return;
      const { data, error } = await supabase
        .from('queue_entries')
        .select('*')
        .eq('clinic_id', clinicId)
        .order('position', { ascending: true })
        .order('token_number', { ascending: true });
      if (error) {
        setErrorMsg(`queue_entries error: ${error.message}`);
        return;
      }
      setEntries((data ?? []) as QueueEntry[]);
    },
    [supabase]
  );

  const loadPatients = useCallback(
    async (branch: string) => {
      if (!supabase) return;
      const reqId = ++patientFetchIdRef.current;
      const normalized = (branch || 'nagercoil').toLowerCase();
      const pageSize = 1000;
      const maxRows = 10000;

      const fetchPaged = async (schemaName: 'skmi_clinic' | null) => {
        const all: PatientRecord[] = [];
        let totalCount: number | null = null;
        for (let from = 0; from < maxRows; from += pageSize) {
          const to = from + pageSize - 1;
          const baseQuery = schemaName
            ? supabase.schema(schemaName).from('patients')
            : supabase.from('patients');
          const res = await baseQuery
            .select('*', { count: from === 0 ? 'exact' : undefined })
            .ilike('branch', normalized)
            .range(from, to);

          if (res.error || !Array.isArray(res.data)) {
            return { error: res.error, data: null as PatientRecord[] | null, count: null };
          }
          if (from === 0 && typeof res.count === 'number') {
            totalCount = res.count;
          }
          all.push(...(res.data as PatientRecord[]));
          if (res.data.length < pageSize) break;
        }
        return { error: null, data: all, count: totalCount };
      };

      let result = await fetchPaged('skmi_clinic');
      if (result.error || !result.data) {
        result = await fetchPaged(null);
      }
      if (result.error || !result.data) return;

      const sorted = [...result.data].sort((a, b) => {
        const na = Number(a.reg_no);
        const nb = Number(b.reg_no);
        if (!Number.isNaN(na) && !Number.isNaN(nb)) return na - nb;
        return String(a.reg_no ?? '').localeCompare(String(b.reg_no ?? ''));
      });

      if (reqId !== patientFetchIdRef.current) return;
      setPatients(sorted);
      setPatientTotal(result.count ?? sorted.length);
    },
    [supabase]
  );
  useEffect(() => {
    if (profileLoading) return;
    void loadClinics();
  }, [loadClinics, profileLoading]);

  const activeClinic = useMemo(
    () => clinics.find((c) => c.id === selectedClinicId) ?? null,
    [clinics, selectedClinicId]
  );

  const branchKey = activeClinic ? inferBranchKey(activeClinic) : requestedBranch;

  useEffect(() => {
    if (!selectedClinicId) return;
    void loadEntries(selectedClinicId);
    void loadPatients(branchKey);
    if (activeClinic) {
      setAvgMins(activeClinic.avg_consult_minutes ?? activeClinic.avg_consult_mins ?? 10);
    }

    if (!supabase) return;
    const channel = supabase
      .channel(`reception-queue-${selectedClinicId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'queue_entries', filter: `clinic_id=eq.${selectedClinicId}` },
        () => void loadEntries(selectedClinicId)
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [selectedClinicId, branchKey, activeClinic, supabase, loadEntries, loadPatients]);

  const activeQueue = useMemo(
    () => entries.filter((e) => ['waiting', 'in-consult'].includes(e.status.toLowerCase())),
    [entries]
  );

  const visitedEntries = useMemo(
    () => entries.filter((e) => ['completed', 'cancelled'].includes(e.status.toLowerCase())),
    [entries]
  );

  const filteredVisitedEntries = useMemo(() => {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const sevenDaysAgo = now.getTime() - 7 * 24 * 60 * 60 * 1000;

    return visitedEntries.filter((row) => {
      if (visitedRange !== "all") {
        const ts = new Date(row.created_at).getTime();
        if (Number.isNaN(ts)) return false;
        const inRange = visitedRange === "today" ? ts >= startOfToday : ts >= sevenDaysAgo;
        if (!inRange) return false;
      }

      if (visitedType === "all") return true;
      const purpose = (row.visit_purpose ?? "").toLowerCase();
      const booking = (row.booking_type ?? "").toLowerCase();

      if (visitedType === "consultation") return purpose.includes("consult");
      if (visitedType === "medicine") return purpose.includes("medicine") || purpose.includes("pickup");
      if (visitedType === "online") return booking.includes("online");
      if (visitedType === "walkin") return booking.includes("walk") || (!booking.includes("online") && !purpose.includes("medicine"));
      return true;
    });
  }, [visitedEntries, visitedRange, visitedType]);

  const visitedTotals = useMemo(() => {
    const totalVisits = filteredVisitedEntries.length;
    const totalPatients = filteredVisitedEntries.reduce(
      (sum, row) => sum + (Number(row.patient_count) > 0 ? Number(row.patient_count) : 1),
      0
    );
    return { totalVisits, totalPatients };
  }, [filteredVisitedEntries]);

  const filteredPatients = useMemo(() => {
    const q = patientSearch.trim().toLowerCase();
    const safeList = Array.isArray(patients) ? patients : [];
    if (!q) return safeList;
    return safeList.filter(
      (p) =>
        getPatientName(p).toLowerCase().includes(q) ||
        String(p?.reg_no ?? '').toLowerCase().includes(q) ||
        String(p?.phone ?? '').toLowerCase().includes(q) ||
        String(p?.address ?? '').toLowerCase().includes(q)
    );
  }, [patients, patientSearch]);

  function updateBranchUrl(nextClinicId: string) {
    const chosen = clinics.find((c) => c.id === nextClinicId);
    const nextBranch = chosen ? inferBranchKey(chosen) : requestedBranch;
    const params = new URLSearchParams(searchParams.toString());
    params.set('branch', nextBranch);
    params.delete('tab');
    router.replace(`?${params.toString()}`, { scroll: false });
  }

  async function handleUnifiedSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase || !activeClinic || !patientName.trim()) return;
    setSaving(true);
    setErrorMsg(null);
    setNoticeMsg(null);

    const cleanReg = regNo.trim() || null;
    const cleanName = patientName.trim();
    const cleanPhone = phone.trim() || null;

    if (cleanReg) {
      const { error: patientErr } = await supabase.schema('skmi_clinic').from('patients').upsert(
        {
          reg_no: cleanReg,
          patient_name: cleanName,
          age_gender: ageGender.trim() || null,
          phone: cleanPhone,
          address: address.trim() || null,
          notes: notes.trim() || null,
          branch: branchKey,
        },
        { onConflict: 'reg_no' }
      );
      if (patientErr) {
        setErrorMsg(`Patient directory save failed: ${patientErr.message}`);
        setSaving(false);
        return;
      }
    }

    if (addToQueue) {
      const duplicateWaiting =
        cleanReg &&
        activeQueue.some((row) => (row.register_number ?? '').toLowerCase() === cleanReg.toLowerCase());

      if (duplicateWaiting) {
        setErrorMsg(`Reg No ${cleanReg} is already in the active waiting queue.`);
        setSaving(false);
        return;
      }

      const maxToken = entries.reduce((acc, r) => Math.max(acc, r.token_number || 0), 0);
      const maxPos = entries.reduce((acc, r) => Math.max(acc, r.position || 0), 0);

      const { error } = await supabase.from('queue_entries').insert({
        clinic_id: activeClinic.id,
        patient_name: cleanName,
        patient_phone: cleanPhone,
        register_number: cleanReg,
        token_number: maxToken + 1,
        position: maxPos + 1,
        status: 'waiting',
        visit_purpose: visitPurpose,
        booking_type: 'walk-in',
        patient_count: patientCount,
        room_count: 1,
      });

      if (error) {
        setErrorMsg(`Queue insert failed: ${error.message}`);
        setSaving(false);
        return;
      }
      setNoticeMsg(`Saved ${cleanName} and added Token #${maxToken + 1} to active queue.`);
      await loadEntries(activeClinic.id);
    } else {
      setNoticeMsg(`Saved patient ${cleanName} to directory.`);
    }

    setRegNo('');
    setPatientName('');
    setAgeGender('');
    setPhone('');
    setAddress('');
    setNotes('');
    setPatientCount(1);
    setSaving(false);
    await loadPatients(branchKey);
  }

  function openEditPatient(p: PatientRecord) {
    setEditingPatient(p);
    setEditRegNo(String(p.reg_no ?? ''));
    setEditName(getPatientName(p));
    setEditAgeGender(String(p.age_gender ?? ''));
    setEditPhone(String(p.phone ?? ''));
    setEditAddress(String(p.address ?? ''));
    setEditNotes(String(p.notes ?? ''));
  }

  async function handleSavePatientEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase || !editingPatient || !editName.trim()) return;
    setSavingEdit(true);
    setErrorMsg(null);
    setNoticeMsg(null);

    const payload = {
      reg_no: editRegNo.trim() || editingPatient.reg_no,
      patient_name: editName.trim(),
      age_gender: editAgeGender.trim() || null,
      phone: editPhone.trim() || null,
      address: editAddress.trim() || null,
      notes: editNotes.trim() || null,
      branch: (editingPatient.branch || branchKey).toLowerCase(),
    };

    const clinicRes = await supabase
      .schema('skmi_clinic')
      .from('patients')
      .update(payload)
      .eq('id', editingPatient.id);

    let err = clinicRes.error;
    if (err) {
      const pubRes = await supabase.from('patients').update(payload).eq('id', editingPatient.id);
      err = pubRes.error;
    }

    setSavingEdit(false);
    if (err) {
      setErrorMsg(`Patient update failed: ${err.message}`);
      return;
    }

    setNoticeMsg(`Updated patient #${payload.reg_no} — ${payload.patient_name}.`);
    setEditingPatient(null);
    await loadPatients(branchKey);
  }

  async function addPatientToQueue(p: PatientRecord) {
    if (!supabase || !activeClinic) return;
    setErrorMsg(null);
    setNoticeMsg(null);

    const duplicate = activeQueue.some(
      (row) => (row.register_number ?? '').toLowerCase() === p.reg_no.toLowerCase()
    );
    if (duplicate) {
      setErrorMsg(`${getPatientName(p) || 'Patient'} (#${p.reg_no}) is already in the active queue.`);
      return;
    }

    const maxToken = entries.reduce((acc, r) => Math.max(acc, r.token_number || 0), 0);
    const maxPos = entries.reduce((acc, r) => Math.max(acc, r.position || 0), 0);

    const resolvedName = getPatientName(p);
    if (!resolvedName) {
      setErrorMsg(`Patient #${p.reg_no} has no patient_name. Click #${p.reg_no} to edit before adding to queue.`);
      return;
    }

    const { error } = await supabase.from('queue_entries').insert({
      clinic_id: activeClinic.id,
      patient_name: resolvedName,
      patient_phone: p.phone ?? null,
      register_number: p.reg_no,
      token_number: maxToken + 1,
      position: maxPos + 1,
      status: 'waiting',
      visit_purpose: 'consultation',
      booking_type: 'walk-in',
      patient_count: 1,
      room_count: 1,
    });

    if (error) {
      setErrorMsg(`Could not add to queue: ${error.message}`);
      return;
    }
    setNoticeMsg(`Added ${getPatientName(p) || 'Patient'} (#${p.reg_no}) as Token #${maxToken + 1}.`);
    await loadEntries(activeClinic.id);
  }

  async function updateEntryStatus(
    entryId: string,
    status: 'waiting' | 'in-consult' | 'completed' | 'cancelled'
  ) {
    if (!supabase || !activeClinic) return;
    const { error } = await supabase.from('queue_entries').update({ status }).eq('id', entryId);
    if (error) {
      setErrorMsg(`Status update failed: ${error.message}`);
      return;
    }
    setEntries((prev) =>
      prev.map((row) => (row.id === entryId ? { ...row, status } : row))
    );
    await loadEntries(activeClinic.id);
  }

  async function toggleClinicFlag(field: 'is_paused' | 'is_closed') {
    if (!supabase || !activeClinic) return;
    const nextVal = !activeClinic[field];
    const { error } = await supabase.from('queue_clinics').update({ [field]: nextVal }).eq('id', activeClinic.id);
    if (error) {
      setErrorMsg(`Clinic update failed: ${error.message}`);
      return;
    }
    setClinics((prev) => prev.map((c) => (c.id === activeClinic.id ? { ...c, [field]: nextVal } : c)));
  }

  async function saveHours(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase || !activeClinic) return;
    const safeMins = Math.max(1, Math.min(60, Number(avgMins) || 10));
    const fullPayload = {
      avg_consult_minutes: safeMins,
      avg_consult_mins: safeMins,
      hours_label: hoursLabel.trim(),
      open_days: openDays.trim(),
      next_open: nextOpen.trim(),
    };
    let { error } = await supabase
      .from("queue_clinics")
      .update(fullPayload)
      .eq("id", activeClinic.id);
    let savedExtended = !error;
    if (error) {
      const fallback = await supabase
        .from("queue_clinics")
        .update({ avg_consult_minutes: safeMins, avg_consult_mins: safeMins })
        .eq("id", activeClinic.id);
      error = fallback.error;
    }
    if (error) {
      setErrorMsg(`Save hours failed: ${error.message}`);
      return;
    }
    setAvgMins(safeMins);
    setClinics((prev) =>
      prev.map((c) =>
        c.id === activeClinic.id
          ? ({
              ...c,
              avg_consult_minutes: safeMins,
              avg_consult_mins: safeMins,
              hours_label: hoursLabel.trim(),
              open_days: openDays.trim(),
              next_open: nextOpen.trim(),
            } as QueueClinic)
          : c
      )
    );
    setErrorMsg(null);
    setShowHoursModal(false);
    setNoticeMsg(
      savedExtended
        ? "Hours & wait settings saved."
        : "Saved avg wait minutes (hours/open-days columns not in queue_clinics yet)."
    );
  }

  const qrUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/patient/login?branch=${branchKey}`
      : `http://localhost:3000/patient/login?branch=${branchKey}`;
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  useEffect(() => {
    let active = true;
    QRCode.toDataURL(qrUrl, { width: 220, margin: 4, errorCorrectionLevel: "M" })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl("");
      });
    return () => {
      active = false;
    };
  }, [qrUrl]);

  return (
    <main className="mx-auto max-w-7xl space-y-6 p-6">
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5">
        <div>
          <div className="text-xs font-bold uppercase tracking-wider text-emerald-700">Active Branch</div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            {activeClinic?.name ?? `SREEKUMAR MARUTHUVA ILLAM ${branchKey.toUpperCase()}`}
          </h1>
          <p className="text-sm text-slate-600">
            {hoursLabel} · Avg {avgMins} min/slot · Open Days: {openDays} · Next: {nextOpen}
          </p>
        </div>

        {!isBranchLocked && (
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Branch selector"
              value={selectedClinicId}
              onChange={(e) => {
                setSelectedClinicId(e.target.value);
                updateBranchUrl(e.target.value);
              }}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium"
            >
              {clinics.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({inferBranchKey(c)})
                </option>
              ))}
            </select>
            <a href="/" className="rounded-xl border border-slate-300 px-3 py-2 text-sm font-medium hover:bg-slate-50">
              ← Switch Branch
            </a>
          </div>
        )}
      </section>

      <section className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-sm font-semibold text-slate-700">
          Patient Directory ({patientTotal || patients.length}) · Active Queue ({activeQueue.length})
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setShowHoursModal(true)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold hover:bg-slate-50"
          >
            Edit Hours &amp; Wait
          </button>
          <button
            type="button"
            onClick={() => setShowVisitedModal(true)}
            className="rounded-xl border border-teal-200 bg-teal-50 px-3 py-2 text-sm font-semibold text-teal-900 hover:bg-teal-100"
          >
            Visited Patients ({visitedEntries.length})
          </button>
          <button
            type="button"
            onClick={() => setShowQrModal(true)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold hover:bg-slate-50"
          >
            Desk QR
          </button>
          <button
            type="button"
            onClick={() => setShowTvModal(true)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold hover:bg-slate-50"
          >
            TV Screen
          </button>
          <button
            type="button"
            onClick={() => void toggleClinicFlag('is_paused')}
            className="rounded-xl bg-amber-500 px-3 py-2 text-sm font-semibold text-white hover:bg-amber-600"
          >
            {activeClinic?.is_paused ? 'Resume Online' : 'Pause Online'}
          </button>
          <button
            type="button"
            onClick={() => void toggleClinicFlag('is_closed')}
            className="rounded-xl bg-emerald-700 px-3 py-2 text-sm font-semibold text-white hover:bg-emerald-800"
          >
            {activeClinic?.is_closed ? 'Open Clinic' : 'Close Clinic'}
          </button>
        </div>
      </section>

      {errorMsg && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{errorMsg}</div>
      )}
      {noticeMsg && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {noticeMsg}
        </div>
      )}

      <form
        onSubmit={(e) => void handleUnifiedSubmit(e)}
        className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-slate-900">New Walk-In / Register</h2>
          <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-700">
            <input
              type="checkbox"
              checked={addToQueue}
              onChange={(e) => setAddToQueue(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-emerald-700"
            />
            Add to active queue (single token)
          </label>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <input
            value={regNo}
            onChange={(e) => setRegNo(e.target.value)}
            placeholder="REG.NO (e.g., 1420)"
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm md:col-span-2"
          />
          <input
            required
            value={patientName}
            onChange={(e) => setPatientName(e.target.value)}
            placeholder="Patient Name*"
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm md:col-span-4"
          />
          <input
            value={ageGender}
            onChange={(e) => setAgeGender(e.target.value)}
            placeholder="Age / Gender (e.g., 45/M)"
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm md:col-span-3"
          />
          <input
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="Phone"
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm md:col-span-3"
          />
          <input
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="Address"
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm md:col-span-5"
          />
          <input
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Notes (optional)"
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm md:col-span-3"
          />
          <select
            value={visitPurpose}
            onChange={(e) => setVisitPurpose(e.target.value as 'consultation' | 'medicine-pickup')}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm md:col-span-2"
          >
            <option value="consultation">Consultation</option>
            <option value="medicine-pickup">Medicine Pickup</option>
          </select>
          <select
            value={patientCount}
            onChange={(e) => setPatientCount(Number(e.target.value))}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm md:col-span-2"
          >
            <option value={1}>1 Patient</option>
            <option value={2}>2 Patients</option>
            <option value={3}>3 Patients</option>
            <option value={4}>4 Patients</option>
          </select>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="w-full rounded-xl bg-emerald-700 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
        >
          {saving ? 'Saving...' : addToQueue ? 'Save Patient & Add to Queue' : 'Save Patient'}
        </button>
      </form>

      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold text-slate-900">
              Patient Directory ({patientTotal || patients.length})
            </h2>
            <span className="text-xs font-medium uppercase tracking-wider text-slate-500">
              {branchKey} branch
            </span>
          </div>

          <input
            type="search"
            value={patientSearch}
            onChange={(e) => setPatientSearch(e.target.value)}
            placeholder="Search by REG.NO, Name, Phone, or Address..."
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />

          <div className="max-h-[620px] divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200">
            {filteredPatients.length === 0 ? (
              <div className="p-6 text-center text-sm text-slate-500">No matching patients found.</div>
            ) : (
              filteredPatients.map((p) => {
                const alreadyWaiting = activeQueue.some(
                  (row) => (row.register_number ?? '').toLowerCase() === p.reg_no.toLowerCase()
                );
                return (
                  <div
                    key={p.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm hover:bg-slate-50/70"
                  >
                    <div className="space-y-0.5">
                      <div className="font-bold text-slate-900">
                        <button
                          type="button"
                          onClick={() => openEditPatient(p)}
                          title="Edit patient details"
                          className="text-emerald-800 underline decoration-emerald-700/40 underline-offset-2 hover:text-emerald-950 hover:decoration-emerald-900"
                        >
                          #{p.reg_no}
                        </button>{' '}
                        — {getPatientName(p) || '—'}
                      </div>
                      <div className="text-xs text-slate-500">
                        {p.age_gender || 'N/A'} • {p.phone || 'No phone'}
                        {p.address ? ` • ${p.address}` : ''}
                      </div>
                      {p.notes && <div className="text-xs text-slate-400">Notes: {p.notes}</div>}
                    </div>
                    <button
                      type="button"
                      disabled={alreadyWaiting}
                      onClick={() => void addPatientToQueue(p)}
                      className="rounded-lg border border-emerald-700 px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-700 hover:text-white disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-100 disabled:text-slate-400"
                    >
                      {alreadyWaiting ? 'In Queue' : '+ Add to Queue'}
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-5">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-slate-900">
              Active Patient Queue ({activeQueue.length})
            </h2>
            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
              Live
            </span>
          </div>

          {activeQueue.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">
              No patients currently waiting.
            </div>
          ) : (
            <div className="space-y-2.5">
              {activeQueue.map((row, idx) => (
                <div
                  key={row.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 px-4 py-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-slate-400">#{idx + 1}</span>
                      <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-800">
                        Token #{row.token_number}
                      </span>
                      <span className="font-bold text-slate-900">{row.patient_name}</span>
                    </div>
                    <div className="text-xs text-slate-500">
                      {row.register_number ? `Reg No: ${row.register_number}` : 'Walk-in'} ·{' '}
                      {row.visit_purpose || 'consultation'}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {row.visit_purpose === 'medicine-pickup' ? (
                      <button
                        type="button"
                        onClick={() => void updateEntryStatus(row.id, 'completed')}
                        className="rounded-xl bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                      >
                        Dispensed
                      </button>
                    ) : row.status.toLowerCase() === 'waiting' ? (
                      <button
                        type="button"
                        onClick={() => void updateEntryStatus(row.id, 'in-consult')}
                        className="rounded-xl bg-teal-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-700"
                      >
                        Call In
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void updateEntryStatus(row.id, 'completed')}
                        className="rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                      >
                        Complete
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void updateEntryStatus(row.id, 'cancelled')}
                      className="rounded-xl border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {editingPatient && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form
            onSubmit={(e) => void handleSavePatientEdit(e)}
            className="w-full max-w-lg space-y-3 rounded-2xl bg-white p-6"
          >
            <h3 className="text-lg font-bold text-slate-900">Edit Patient</h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="">
                <label className="mb-1 block text-xs font-semibold text-slate-600">REG.NO</label>
                <input
                value={editRegNo}
                onChange={(e) => setEditRegNo(e.target.value)}
                placeholder="REG.NO"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              </div>
              <div className="">
                <label className="mb-1 block text-xs font-semibold text-slate-600">Patient Name</label>
                <input
                required
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                placeholder="Patient Name*"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              </div>
              <div className="">
                <label className="mb-1 block text-xs font-semibold text-slate-600">Age / Gender</label>
                <input
                value={editAgeGender}
                onChange={(e) => setEditAgeGender(e.target.value)}
                placeholder="Age / Gender"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              </div>
              <div className="">
                <label className="mb-1 block text-xs font-semibold text-slate-600">Phone</label>
                <input
                value={editPhone}
                onChange={(e) => setEditPhone(e.target.value)}
                placeholder="Phone"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-slate-600">Address</label>
                <input
                value={editAddress}
                onChange={(e) => setEditAddress(e.target.value)}
                placeholder="Address"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm sm:col-span-2"
              />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-slate-600">Notes</label>
                <input
                value={editNotes}
                onChange={(e) => setEditNotes(e.target.value)}
                placeholder="Notes"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm sm:col-span-2"
              />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingPatient(null)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingEdit}
                className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
              >
                {savingEdit ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      )}

      {showHoursModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form onSubmit={(e) => void saveHours(e)} className="w-full max-w-md space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-lg font-bold text-slate-900">Edit Hours &amp; Wait</h3>
                <p className="text-xs text-slate-500">Branch: <span className="font-semibold uppercase text-slate-700">{branchKey}</span></p>
              </div>
              <button type="button" onClick={() => setShowHoursModal(false)} className="rounded-lg px-2 py-1 text-xs text-slate-500 hover:bg-slate-100">
                ESC
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {["10:00 AM - 1:30 PM", "9:00 AM - 2:00 PM", "5:00 PM - 8:30 PM"].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setHoursLabel(preset)}
                  className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-emerald-50 hover:border-emerald-200 hover:text-emerald-800"
                >
                  {preset}
                </button>
              ))}
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700">Clinic Hours</label>
              <input
                value={hoursLabel}
                onChange={(e) => setHoursLabel(e.target.value)}
                placeholder="e.g. 10:00 AM - 1:30 PM"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700">Average Minutes per Slot</label>
              <input
                type="number"
                min={1}
                max={60}
                value={avgMins}
                onChange={(e) => setAvgMins(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <p className="text-[11px] text-slate-500">Used to estimate patient wait times (1–60 mins).</p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-700">Open Days</label>
                <input
                  value={openDays}
                  onChange={(e) => setOpenDays(e.target.value)}
                  placeholder="e.g. Sun, Mon-Sat"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-700">Next Opening Date</label>
                <input
                  type="date"
                  onChange={(e) => {
                    if (!e.target.value) return;
                    const [y, m, d] = e.target.value.split("-").map(Number);
                    const dt = new Date(y, (m || 1) - 1, d || 1);
                    setNextOpen(dt.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" }));
                  }}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  value={nextOpen}
                  onChange={(e) => setNextOpen(e.target.value)}
                  placeholder="e.g. Sun, 6 Dec, 2026"
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-700"
                />
                <div className="flex flex-wrap gap-1 pt-0.5">
                  {[
                    { label: "Tomorrow", offset: 1 },
                    { label: "+7 days", offset: 7 },
                  ].map((opt) => (
                    <button
                      key={opt.label}
                      type="button"
                      onClick={() => {
                        const dt = new Date();
                        dt.setDate(dt.getDate() + opt.offset);
                        setNextOpen(dt.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" }));
                      }}
                      className="rounded border border-slate-200 bg-white px-2 py-0.5 text-[11px] text-slate-600 hover:bg-slate-100"
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowHoursModal(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm">
                Close
              </button>
              <button type="submit" className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800">
                Save
              </button>
            </div>
          </form>
        </div>
      )}

      {showVisitedModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="flex max-h-[80vh] w-full max-w-2xl flex-col space-y-4 rounded-2xl bg-white p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-lg font-bold">Visited Patients ({filteredVisitedEntries.length})</h3>
              <div className="flex items-center gap-1.5">
                {([
                  ["today", "Today"],
                  ["7d", "Last 7 Days"],
                  ["all", "All Time"],
                ] as const).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setVisitedRange(key)}
                    className={`rounded-lg border px-3 py-1 text-xs font-medium ${visitedRange === key ? "border-emerald-700 bg-emerald-700 text-white" : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"}`}
                  >
                    {label}
                  </button>
                ))}
                <button type="button" onClick={() => setShowVisitedModal(false)} className="rounded-lg border px-3 py-1 text-sm">
                  Close
                </button>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {([
                ["all", "All Types"],
                ["consultation", "Consultation"],
                ["medicine", "Medicine Pickup"],
                ["online", "Online"],
                ["walkin", "Walk-in"],
              ] as const).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setVisitedType(key)}
                  className={`rounded-full border px-3 py-1 text-xs font-medium ${visitedType === key ? "border-slate-900 bg-slate-900 text-white" : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"}`}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-6 text-sm font-semibold text-slate-800">
              <span>Total Visits: {visitedTotals.totalVisits}</span>
              <span>Total Patients: {visitedTotals.totalPatients}</span>
            </div>
            <div className="divide-y divide-slate-100 overflow-y-auto rounded-xl border">
              {filteredVisitedEntries.map((row) => (
                <div key={row.id} className="flex items-center justify-between px-4 py-2.5 text-sm">
                  <span>
                    #{row.token_number} — <strong>{row.patient_name}</strong> ({row.status})
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {showQrModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-sm space-y-4 rounded-2xl bg-white p-6 text-center">
            <h3 className="text-lg font-bold">Patient Check-In QR</h3>
            <p className="text-xs text-slate-500">Scan to open Patient Login for {branchKey}</p>
            <div className="mx-auto inline-block rounded-xl border border-slate-200 bg-white p-3">
              {qrDataUrl ? (
                <img src={qrDataUrl} alt="Patient Check-In QR Code" className="mx-auto h-48 w-48" />
              ) : (
                <div className="flex h-48 w-48 items-center justify-center text-xs text-slate-400">Generating QR...</div>
              )}
            </div>
            <div className="break-all rounded-lg bg-slate-100 p-2 font-mono text-[11px]">{qrUrl}</div>
            <div className="flex justify-center gap-2">
              <button type="button" onClick={() => window.print()} className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white">
                Print QR
              </button>
              <button type="button" onClick={() => setShowQrModal(false)} className="rounded-lg border px-4 py-2 text-sm">
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {showTvModal && (
        <div className="fixed inset-0 z-50 flex flex-col bg-slate-950 p-8 text-white">
          <div className="flex items-center justify-between border-b border-slate-800 pb-4">
            <h3 className="text-3xl font-bold">{activeClinic?.name ?? 'Live Queue'}</h3>
            <button type="button" onClick={() => setShowTvModal(false)} className="rounded-xl border border-slate-700 px-4 py-2 text-sm">
              Exit TV Screen
            </button>
          </div>
          <div className="mt-8 grid flex-1 grid-cols-1 gap-6 md:grid-cols-2">
            <div className="rounded-3xl border border-emerald-500/40 bg-emerald-950/40 p-8">
              <div className="text-sm uppercase text-emerald-300">Now Serving</div>
              <div className="mt-4 text-7xl font-black">
                {activeQueue[0] ? `#${activeQueue[0].token_number}` : '—'}
              </div>
              <div className="mt-2 text-2xl">{activeQueue[0]?.patient_name ?? 'No active token'}</div>
            </div>
            <div className="rounded-3xl border border-slate-800 bg-slate-900 p-8">
              <div className="text-sm uppercase text-slate-400">Up Next</div>
              <ul className="mt-4 space-y-3 text-xl">
                {activeQueue.slice(1, 7).map((row) => (
                  <li key={row.id} className="flex justify-between border-b border-slate-800 pb-2">
                    <span className="font-mono text-emerald-300">#{row.token_number}</span>
                    <span>{row.patient_name}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

export default function ReceptionPage() {
  return (
    <Suspense fallback={<main className="p-6 text-sm text-slate-500">Loading reception &amp; queue...</main>}>
      <ReceptionWorkspaceContent />
    </Suspense>
  );
}

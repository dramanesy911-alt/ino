'use client';

// INO admin: review riders' documents, then approve or reject them.
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { api, ApiError } from '@/lib/api';

type Status = 'PENDING' | 'APPROVED' | 'REJECTED';
type Kind = 'license' | 'plate' | 'insurance' | 'identity';

interface Rider {
  id: string;
  plateNumber: string;
  user: { name: string | null; phone: string | null };
}

interface RiderDetail extends Rider {
  status: Status;
  documents: Partial<Record<Kind, string>>;
  missingDocuments: Kind[];
}

const TABS: { status: Status; label: string }[] = [
  { status: 'PENDING', label: 'À valider' },
  { status: 'APPROVED', label: 'Validés' },
  { status: 'REJECTED', label: 'Refusés' },
];

const DOCUMENTS: { kind: Kind; label: string }[] = [
  { kind: 'license', label: 'Permis de conduire' },
  { kind: 'plate', label: 'Plaque de la moto' },
  { kind: 'insurance', label: 'Assurance' },
  { kind: 'identity', label: "Photo d'identité (facultative)" },
];

const primary =
  'min-h-11 rounded-xl bg-[#14213D] px-5 font-semibold text-white disabled:opacity-40';
const secondary = 'min-h-11 rounded-xl border border-slate-300 bg-white px-5 font-semibold';
const field = 'min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3';

function errorText(err: unknown): string {
  if (!(err instanceof ApiError)) return 'Une erreur est survenue.';
  const message = err.body.message;
  return typeof message === 'string' ? message : 'Une erreur est survenue.';
}

function Login({ onDone }: { onDone: () => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api('/api/auth/login', { method: 'POST', body: { email, password } });
      onDone();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="mx-auto mt-16 flex max-w-sm flex-col gap-4">
      <h1 className="text-2xl font-bold">Connexion administrateur</h1>
      <label className="flex flex-col gap-1 font-semibold">
        E-mail
        <input
          className={field}
          type="email"
          autoComplete="username"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </label>
      <label className="flex flex-col gap-1 font-semibold">
        Mot de passe
        <input
          className={field}
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </label>
      {error && (
        <p role="alert" className="text-red-700">
          {error}
        </p>
      )}
      <button className={primary} disabled={busy}>
        Se connecter
      </button>
    </form>
  );
}

export default function AdminRidersPage() {
  const [tab, setTab] = useState<Status>('PENDING');
  const [riders, setRiders] = useState<Rider[] | null>(null);
  const [selected, setSelected] = useState<RiderDetail | null>(null);
  const [needsLogin, setNeedsLogin] = useState(false);
  const [error, setError] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  const fail = useCallback((err: unknown) => {
    if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
      setNeedsLogin(true);
    } else {
      setError(errorText(err));
    }
  }, []);

  const load = useCallback(async () => {
    setError('');
    setRiders(null);
    setSelected(null);
    try {
      const data = await api<{ riders: Rider[] }>(`/api/admin/riders?status=${tab}`);
      setRiders(data.riders);
      setNeedsLogin(false);
    } catch (err) {
      fail(err);
    }
  }, [tab, fail]);

  useEffect(() => {
    void load();
  }, [load]);

  async function open(id: string) {
    setError('');
    setReason('');
    try {
      const data = await api<{ rider: RiderDetail }>(`/api/admin/riders/${id}`);
      setSelected(data.rider);
    } catch (err) {
      fail(err);
    }
  }

  async function decide(status: 'APPROVED' | 'REJECTED') {
    if (!selected) return;
    setBusy(true);
    setError('');
    try {
      await api(`/api/admin/riders/${selected.id}`, {
        method: 'PATCH',
        body: { status, ...(reason.trim() ? { reason: reason.trim() } : {}) },
      });
      await load();
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div lang="fr" className="min-h-screen bg-white text-[#14213D]">
      <header className="flex items-center gap-4 border-b border-slate-200 bg-slate-50 px-6 py-3">
        <img src="/ino-logo.svg" alt="INO" className="h-11 rounded-lg" />
        <span className="font-semibold">Administration · Motards</span>
      </header>
      <main className="mx-auto max-w-5xl p-6">
        {needsLogin ? (
          <Login onDone={() => void load()} />
        ) : (
          <>
            <div className="mb-5 flex flex-wrap gap-2">
              {TABS.map(({ status, label }) => (
                <button
                  key={status}
                  className={tab === status ? primary : secondary}
                  aria-pressed={tab === status}
                  onClick={() => setTab(status)}
                >
                  {label}
                </button>
              ))}
            </div>
            {error && (
              <p role="alert" className="mb-4 text-red-700">
                {error}
              </p>
            )}
            {riders === null && !error && <p>Chargement…</p>}
            {riders?.length === 0 && <p>Aucun motard dans cette liste.</p>}
            {riders && riders.length > 0 && (
              <ul className="divide-y divide-slate-200 rounded-2xl border border-slate-200">
                {riders.map((rider) => (
                  <li key={rider.id} className="flex flex-wrap items-center gap-4 p-4">
                    <span className="flex-1 font-semibold">{rider.user.name ?? 'Sans nom'}</span>
                    <span>{rider.user.phone}</span>
                    <span>{rider.plateNumber}</span>
                    <button className={secondary} onClick={() => void open(rider.id)}>
                      Examiner
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {selected && (
              <section className="mt-8">
                <h2 className="mb-4 text-xl font-bold">
                  {selected.user.name ?? 'Sans nom'} · {selected.plateNumber}
                </h2>
                <div className="grid gap-4 sm:grid-cols-2">
                  {DOCUMENTS.map(({ kind, label }) => {
                    const url = selected.documents[kind];
                    return (
                      <figure key={kind} className="rounded-2xl border border-slate-200 p-3">
                        <figcaption className="mb-2 font-semibold">{label}</figcaption>
                        {url ? (
                          <a href={url} target="_blank" rel="noreferrer">
                            {/* Short-lived private link: not for next/image caching. */}
                            <img src={url} alt={label} className="h-56 w-full object-contain" />
                          </a>
                        ) : (
                          <p className="text-slate-500">Non fournie</p>
                        )}
                      </figure>
                    );
                  })}
                </div>
                <label className="mt-5 flex flex-col gap-1 font-semibold">
                  Motif (facultatif, gardé dans le journal)
                  <input
                    className={field}
                    maxLength={500}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                  />
                </label>
                <div className="mt-4 flex flex-wrap gap-3">
                  {selected.status !== 'APPROVED' && (
                    <button
                      className={primary}
                      disabled={busy || selected.missingDocuments.length > 0}
                      onClick={() => void decide('APPROVED')}
                    >
                      Valider
                    </button>
                  )}
                  {selected.status !== 'REJECTED' && (
                    <button
                      className={secondary}
                      disabled={busy}
                      onClick={() => void decide('REJECTED')}
                    >
                      Refuser
                    </button>
                  )}
                </div>
                {selected.missingDocuments.length > 0 && (
                  <p className="mt-2 text-slate-600">
                    Validation impossible : il manque des documents obligatoires.
                  </p>
                )}
              </section>
            )}
          </>
        )}
      </main>
    </div>
  );
}

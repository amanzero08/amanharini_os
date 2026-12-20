import { useState, type FormEvent } from 'react';
import type { PublicUser } from '../shared/contracts.ts';
import { apiRequest, setAuthToken } from '../lib/api.ts';

interface AuthGateProps {
  bootstrapRequired: boolean;
  envPasscodeConfigured: boolean;
  onAuthenticated: (user: PublicUser) => void;
}

export function AuthGate({ bootstrapRequired, envPasscodeConfigured, onAuthenticated }: AuthGateProps) {
  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [passcode, setPasscode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (envPasscodeConfigured && !bootstrapRequired && passcode) {
        const res = await apiRequest<{ token: string; user: PublicUser }>('/auth/passcode', {
          method: 'POST',
          body: JSON.stringify({ passcode }),
        });
        setAuthToken(res.token);
        onAuthenticated(res.user);
      } else if (bootstrapRequired) {
        const res = await apiRequest<{ token: string; user: PublicUser }>('/auth/bootstrap', {
          method: 'POST',
          body: JSON.stringify({ email, displayName, password }),
        });
        setAuthToken(res.token);
        onAuthenticated(res.user);
      } else {
        const res = await apiRequest<{ token: string; user: PublicUser }>('/auth/login', {
          method: 'POST',
          body: JSON.stringify({ email, password }),
        });
        setAuthToken(res.token);
        onAuthenticated(res.user);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memverifikasi akses.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#FAF9F5] flex flex-col justify-between px-6 py-10">
      <div className="max-w-5xl w-full mx-auto flex items-center justify-between">
        <div className="font-serif text-2xl font-semibold tracking-tight text-[#244536]">
          amanharini
        </div>
        <div className="text-xs text-[#5A635C]">
          Workforce OS · Internal
        </div>
      </div>

      <div className="max-w-4xl w-full mx-auto grid grid-cols-1 md:grid-cols-12 gap-12 items-center py-10">
        <div className="md:col-span-6 space-y-6">
          <div className="text-xs text-[#5A635C]">
            Personal Goodness & Reflection Companion — Internal Operations
          </div>
          <h1 className="font-serif text-4xl sm:text-5xl font-medium leading-[1.12] text-[#2D332E]">
            Satu ruang kerja untuk manusia dan AI Workforce.
          </h1>
          <p className="text-[15px] leading-relaxed text-[#5A635C] max-w-md">
            AI agents execute intelligence. Workflows coordinate execution. Aplikasi ini menjaga tata kelola. Manusia tetap bertanggung jawab atas setiap keputusan akhir.
          </p>
          <div className="pt-4 border-t border-[#E3E8DF] space-y-1.5 text-sm text-[#5A635C]">
            <p className="font-serif italic text-lg text-[#244536]">
              "Rooted in love. Built on trust. Growing through reflection."
            </p>
            <p className="text-xs">A little good, every day.</p>
          </div>
        </div>

        <div className="md:col-span-6">
          <div className="bg-[#F2F0E8]/70 border border-[#E3E8DF] rounded-xl p-8">
            <h2 className="font-serif text-2xl font-semibold text-[#2D332E]">
              {bootstrapRequired
                ? 'Siapkan Akun Owner Awal'
                : envPasscodeConfigured
                  ? 'Masuk dengan Passcode Owner'
                  : 'Masuk ke Ruang Kerja'}
            </h2>
            <p className="text-sm text-[#5A635C] mt-1.5 leading-relaxed">
              {bootstrapRequired
                ? 'Pengaturan satu kali untuk mengunci otoritas Owner pertama di server. Kata sandi disimpan terenkripsi dengan scrypt.'
                : envPasscodeConfigured
                  ? 'Server menggunakan ADMIN_PASSCODE dari konfigurasi lingkungan untuk otorisasi Owner.'
                  : 'Gunakan akun internal amanharini Workforce OS Anda untuk melanjutkan.'}
            </p>

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              {envPasscodeConfigured && !bootstrapRequired ? (
                <div>
                  <label htmlFor="passcode" className="block text-xs font-medium text-[#2D332E] mb-1.5">
                    Passcode Admin
                  </label>
                  <input
                    id="passcode"
                    type="password"
                    required
                    value={passcode}
                    onChange={(e) => setPasscode(e.target.value)}
                    placeholder="Masukkan passcode server"
                    className="w-full rounded-lg border border-[#D4DACF] bg-[#FAF9F5] px-3.5 py-2.5 text-sm text-[#2D332E] focus:outline-none focus:border-[#244536]"
                  />
                </div>
              ) : (
                <>
                  {bootstrapRequired && (
                    <div>
                      <label htmlFor="displayName" className="block text-xs font-medium text-[#2D332E] mb-1.5">
                        Nama Lengkap
                      </label>
                      <input
                        id="displayName"
                        type="text"
                        required
                        minLength={2}
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        placeholder="Nama Owner"
                        className="w-full rounded-lg border border-[#D4DACF] bg-[#FAF9F5] px-3.5 py-2.5 text-sm text-[#2D332E] focus:outline-none focus:border-[#244536]"
                      />
                    </div>
                  )}
                  <div>
                    <label htmlFor="email" className="block text-xs font-medium text-[#2D332E] mb-1.5">
                      Email Internal
                    </label>
                    <input
                      id="email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="nama@amanharini.internal"
                      className="w-full rounded-lg border border-[#D4DACF] bg-[#FAF9F5] px-3.5 py-2.5 text-sm text-[#2D332E] focus:outline-none focus:border-[#244536]"
                    />
                  </div>
                  <div>
                    <label htmlFor="password" className="block text-xs font-medium text-[#2D332E] mb-1.5">
                      Kata Sandi
                    </label>
                    <input
                      id="password"
                      type="password"
                      required
                      minLength={bootstrapRequired ? 8 : 1}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={bootstrapRequired ? 'Minimal 8 karakter' : 'Masukkan kata sandi'}
                      className="w-full rounded-lg border border-[#D4DACF] bg-[#FAF9F5] px-3.5 py-2.5 text-sm text-[#2D332E] focus:outline-none focus:border-[#244536]"
                    />
                  </div>
                </>
              )}

              {error && (
                <div className="rounded-lg bg-[#F8EAE8] border border-[#E6C5C1] px-3.5 py-2.5 text-xs text-[#993A32]">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-lg bg-[#244536] hover:bg-[#1B362A] disabled:opacity-60 text-[#FAF9F5] text-sm font-medium py-2.5 px-4 transition-colors cursor-pointer"
              >
                {submitting
                  ? 'Memverifikasi...'
                  : bootstrapRequired
                    ? 'Aktifkan Akun Owner'
                    : 'Masuk'}
              </button>
            </form>
          </div>
        </div>
      </div>

      <div className="max-w-5xl w-full mx-auto flex flex-wrap items-center justify-between gap-4 text-xs text-[#5A635C] border-t border-[#E3E8DF] pt-5">
        <span>Data jurnal pribadi pengguna (Environment A) sepenuhnya terisolasi dari sistem ini.</span>
        <span>Constitution v1.0</span>
      </div>
    </div>
  );
}

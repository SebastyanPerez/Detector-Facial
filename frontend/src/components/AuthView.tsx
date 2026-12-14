import { useState, useEffect, useRef } from 'react';
import gsap from 'gsap';
import {
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Play,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { AtempoLogo } from './AtempoLogo';
import { ThemeToggle } from './ThemeToggle';

interface AuthViewProps {
  initialMode?: 'login' | 'register';
  onBackToLanding: () => void;
  onAuthSuccess: () => void;
}

type AuthMode = 'login' | 'register';

export function AuthView({
  initialMode = 'login',
  onBackToLanding,
  onAuthSuccess,
}: AuthViewProps) {
  const { signIn, signUp, signInAsGuest } = useAuth();
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [clockLabel, setClockLabel] = useState(() =>
    new Date().toLocaleTimeString('es-ES', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    })
  );

  const rootRef = useRef<HTMLDivElement>(null);
  const formPanelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const timer = setInterval(() => {
      setClockLabel(
        new Date().toLocaleTimeString('es-ES', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        })
      );
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const mm = gsap.matchMedia();
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const ctx = gsap.context(() => {
        gsap.from('.auth-stagger', {
          y: 22,
          opacity: 0,
          duration: 0.7,
          stagger: 0.08,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
        });
      }, rootRef);
      return () => ctx.revert();
    });
    return () => mm.revert();
  }, []);

  const handleModeSwitch = (newMode: AuthMode) => {
    if (newMode === mode) return;
    setMode(newMode);
    setEmail('');
    setPassword('');
    setConfirmPassword('');
    setError(null);
    setSuccess(null);

    if (formPanelRef.current && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      gsap.fromTo(
        formPanelRef.current,
        { y: 10, opacity: 0.5 },
        { y: 0, opacity: 1, duration: 0.28, ease: 'power2.out', clearProps: 'transform,opacity' }
      );
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setIsLoading(true);

    try {
      if (mode === 'register') {
        if (password !== confirmPassword) {
          setError('Las contraseñas no coinciden');
          setIsLoading(false);
          return;
        }
        if (password.length < 6) {
          setError('La contraseña debe tener al menos 6 caracteres');
          setIsLoading(false);
          return;
        }

        const { user, error: signUpError } = await signUp(email, password);
        if (signUpError) {
          setError(signUpError.message || 'No se pudo crear la cuenta');
          setIsLoading(false);
          return;
        }

        if (user) {
          setSuccess('Cuenta creada correctamente. Ahora puedes iniciar sesión.');
          setTimeout(() => {
            setMode('login');
            setPassword('');
            setConfirmPassword('');
            setSuccess('Inicia sesión con tus credenciales');
          }, 1600);
        }
      } else {
        const { user, error: signInError } = await signIn(email, password);
        if (signInError) {
          setError(signInError.message || 'Credenciales incorrectas');
          setIsLoading(false);
          return;
        }

        if (user) {
          setSuccess('Acceso verificado. Entrando al panel...');
          setTimeout(() => {
            onAuthSuccess();
          }, 450);
        }
      }
    } catch {
      setError('Ocurrió un error inesperado. Intenta nuevamente.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div
      ref={rootRef}
      className="min-h-screen w-full bg-[var(--background)] text-[var(--foreground)] grid lg:grid-cols-12"
    >
      {/* Left Brand Panel (Desktop) */}
      <aside className="hidden lg:flex lg:col-span-5 flex-col justify-between bg-[#141210] text-[#FAFAF9] p-10 xl:p-14 border-r border-[#292524]">
        <div className="auth-stagger flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <AtempoLogo size="md" showWordmark={false} />
            <span className="font-display font-bold text-xl tracking-tight text-[#FAFAF9]">
              Atempo
            </span>
          </div>
          <span className="font-mono-num text-xs text-[#A8A29E]">{clockLabel}</span>
        </div>

        <div className="space-y-8 my-auto py-12">
          <h1 className="auth-stagger font-display text-4xl xl:text-[2.75rem] font-bold leading-[1.08] text-[#FAFAF9]">
            Asistencia precisa desde el primer minuto.
          </h1>
          <p className="auth-stagger text-base text-[#A8A29E] leading-relaxed max-w-[40ch]">
            Centraliza entradas, salidas, tardanzas y reportes de nómina de tu empresa desde un solo panel
            biométrico.
          </p>

          <div className="auth-stagger grid grid-cols-3 gap-4 pt-6 border-t border-[#292524]">
            <div>
              <p className="font-mono-num text-2xl font-semibold text-[#FAFAF9]">&lt;2s</p>
              <p className="text-xs text-[#A8A29E] mt-1">Validación facial</p>
            </div>
            <div>
              <p className="font-mono-num text-2xl font-semibold text-[#FAFAF9]">0 fotos</p>
              <p className="text-xs text-[#A8A29E] mt-1">Solo embeddings</p>
            </div>
            <div>
              <p className="font-mono-num text-2xl font-semibold text-[#F97316]">1 clic</p>
              <p className="text-xs text-[#A8A29E] mt-1">Exportación CSV</p>
            </div>
          </div>
        </div>

        <p className="auth-stagger text-xs text-[#78716C]">
          © 2026 Atempo Control · Privacidad biométrica por diseño.
        </p>
      </aside>

      {/* Right Auth Form Workspace */}
      <main className="lg:col-span-7 flex flex-col min-h-screen">
        {/* Top Bar with Back Button */}
        <header className="px-5 sm:px-8 h-16 sm:h-20 flex items-center justify-between border-b border-[var(--border)] bg-[var(--background)]">
          <button
            type="button"
            onClick={onBackToLanding}
            className="btn-press inline-flex items-center gap-2 px-3 py-2 rounded-[10px] text-sm font-medium text-[var(--foreground-secondary)] hover:text-[var(--foreground)] hover:bg-[var(--secondary)]"
          >
            <ArrowLeft size={16} />
            Volver al inicio
          </button>

          <div className="flex items-center gap-3">
            <div className="lg:hidden">
              <AtempoLogo size="sm" />
            </div>
            <ThemeToggle />
          </div>
        </header>

        {/* Centered Form Container */}
        <div className="flex-1 flex items-center justify-center px-5 py-10 sm:px-10">
          <div className="w-full max-w-[420px] space-y-7">
            {/* Segmented Mode Switcher */}
            <div className="auth-stagger p-1 rounded-[12px] bg-[var(--secondary)] border border-[var(--border)] grid grid-cols-2 gap-1">
              <button
                type="button"
                onClick={() => handleModeSwitch('login')}
                className={`btn-press py-2.5 text-sm font-semibold rounded-[9px] ${
                  mode === 'login'
                    ? 'bg-[var(--card)] text-[var(--foreground)] border border-[var(--border)]'
                    : 'text-[var(--foreground-secondary)] hover:text-[var(--foreground)]'
                }`}
              >
                Iniciar Sesión
              </button>
              <button
                type="button"
                onClick={() => handleModeSwitch('register')}
                className={`btn-press py-2.5 text-sm font-semibold rounded-[9px] ${
                  mode === 'register'
                    ? 'bg-[var(--card)] text-[var(--foreground)] border border-[var(--border)]'
                    : 'text-[var(--foreground-secondary)] hover:text-[var(--foreground)]'
                }`}
              >
                Crear Cuenta
              </button>
            </div>

            <div ref={formPanelRef} className="space-y-6">
              <div className="auth-stagger">
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-[var(--foreground)]">
                  {mode === 'login' ? 'Accede a tu panel' : 'Crea tu espacio en Atempo'}
                </h2>
                <p className="text-sm text-[var(--foreground-secondary)] mt-1.5">
                  {mode === 'login'
                    ? 'Ingresa tus credenciales de administrador para continuar.'
                    : 'Configura tu organización y empieza a registrar asistencia hoy.'}
                </p>
              </div>

              {error && (
                <div className="flex items-start gap-2.5 p-3.5 rounded-[12px] bg-[var(--destructive-bg)] border border-[var(--destructive-border)]">
                  <AlertCircle className="h-4 w-4 text-[var(--destructive)] flex-shrink-0 mt-0.5" />
                  <p className="text-sm font-medium text-[var(--destructive)]">{error}</p>
                </div>
              )}

              {success && (
                <div className="flex items-start gap-2.5 p-3.5 rounded-[12px] bg-[var(--success-bg)] border border-[var(--success-border)]">
                  <CheckCircle2 className="h-4 w-4 text-[var(--success)] flex-shrink-0 mt-0.5" />
                  <p className="text-sm font-medium text-[var(--success)]">{success}</p>
                </div>
              )}

              <form onSubmit={handleSubmit} className="auth-stagger space-y-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="auth-email"
                    className="block text-sm font-medium text-[var(--foreground)]"
                  >
                    Correo electrónico
                  </label>
                  <input
                    id="auth-email"
                    type="email"
                    required
                    disabled={isLoading}
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nombre@empresa.com"
                    className="w-full h-11 px-3.5 rounded-[10px] bg-[var(--card)] border border-[var(--border)] text-sm text-[var(--foreground)] placeholder:text-[var(--foreground-secondary)]/70 focus:outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/15 transition-colors disabled:opacity-50"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="auth-password"
                    className="block text-sm font-medium text-[var(--foreground)]"
                  >
                    Contraseña
                  </label>
                  <div className="relative">
                    <input
                      id="auth-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      disabled={isLoading}
                      autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Mínimo 6 caracteres"
                      className="w-full h-11 pl-3.5 pr-11 rounded-[10px] bg-[var(--card)] border border-[var(--border)] text-sm text-[var(--foreground)] placeholder:text-[var(--foreground-secondary)]/70 focus:outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/15 transition-colors disabled:opacity-50"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="btn-press absolute right-0 top-1/2 -translate-y-1/2 min-w-11 min-h-11 flex items-center justify-center text-[var(--foreground-secondary)] hover:text-[var(--foreground)] rounded-r-[10px]"
                      aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                    >
                      {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                    </button>
                  </div>
                </div>

                {mode === 'register' && (
                  <div className="space-y-1.5">
                    <label
                      htmlFor="auth-confirm-password"
                      className="block text-sm font-medium text-[var(--foreground)]"
                    >
                      Confirmar contraseña
                    </label>
                    <input
                      id="auth-confirm-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      disabled={isLoading}
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Repite tu contraseña"
                      className="w-full h-11 px-3.5 rounded-[10px] bg-[var(--card)] border border-[var(--border)] text-sm text-[var(--foreground)] placeholder:text-[var(--foreground-secondary)]/70 focus:outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/15 transition-colors disabled:opacity-50"
                    />
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isLoading}
                  className="btn-press w-full h-11 mt-2 rounded-[10px] bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-[var(--primary-foreground)] text-sm font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--background)]"
                >
                  {isLoading ? (
                    <Loader2 size={17} className="animate-spin" />
                  ) : (
                    <>
                      {mode === 'login' ? 'Iniciar Sesión' : 'Crear Cuenta'}
                      <ArrowRight size={16} />
                    </>
                  )}
                </button>
              </form>

              <div className="auth-stagger relative py-1">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-[var(--border)]" />
                </div>
                <div className="relative flex justify-center">
                  <span className="bg-[var(--background)] px-3 text-xs text-[var(--foreground-secondary)]">
                    o explora sin crear cuenta
                  </span>
                </div>
              </div>

              <div className="auth-stagger space-y-2">
                <button
                  type="button"
                  onClick={() => {
                    signInAsGuest();
                    onAuthSuccess();
                  }}
                  className="btn-press w-full h-11 rounded-[10px] bg-[var(--card)] border border-[var(--border)] hover:border-[var(--primary)] text-[var(--foreground)] text-sm font-semibold inline-flex items-center justify-center gap-2"
                >
                  <Play size={15} className="text-[var(--primary)]" />
                  Entrar en Modo Demo
                </button>
                <p className="text-center text-xs text-[var(--foreground-secondary)]">
                  Recorre el dashboard, escáner y reportes CSV con datos de muestra.
                </p>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

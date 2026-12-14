import { useState, useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  Menu,
  X,
  ArrowRight,
  Scan,
  ShieldCheck,
  Clock,
  FileSpreadsheet,
  Play,
  Check,
} from 'lucide-react';
import { ThemeToggle } from './ThemeToggle';
import { AtempoLogo } from './AtempoLogo';
import { useAuth } from '../contexts/AuthContext';

gsap.registerPlugin(ScrollTrigger);

interface EnhancedLandingPageProps {
  onNavigateToDashboard?: () => void;
  onNavigateToAuth?: (mode?: 'login' | 'register') => void;
}

const PREVIEW_ROWS = [
  {
    initials: 'CM',
    name: 'Carlos Mendoza',
    area: 'Operaciones',
    time: '08:54:12',
    event: 'Entrada',
    badge: 'A tiempo',
    tone: 'success' as const,
  },
  {
    initials: 'LF',
    name: 'Lucía Fernández',
    area: 'Tecnología',
    time: '09:14:05',
    event: 'Entrada',
    badge: '+14 min',
    tone: 'warning' as const,
  },
  {
    initials: 'DP',
    name: 'Diego Paredes',
    area: 'Ventas',
    time: '17:32:40',
    event: 'Salida',
    badge: '8.45 h',
    tone: 'neutral' as const,
  },
  {
    initials: 'VR',
    name: 'Valeria Rojas',
    area: 'RRHH',
    time: '08:59:03',
    event: 'Entrada',
    badge: 'A tiempo',
    tone: 'success' as const,
  },
];

const CAPABILITIES = [
  {
    icon: Scan,
    title: 'Marcación sin contacto desde cualquier cámara',
    description:
      'Convierte una laptop o tablet en un punto de control biométrico en menos de dos minutos. Sin relojes checadores propietarios ni tarjetas extraviadas.',
  },
  {
    icon: Clock,
    title: 'Entradas, salidas y tardanzas automáticas',
    description:
      'Configura tu hora de entrada, tolerancia y zona horaria. Atempo calcula automáticamente puntualidad, margen anti-rebote y horas trabajadas del día.',
  },
  {
    icon: ShieldCheck,
    title: 'Privacidad biométrica por diseño',
    description:
      'No almacenamos fotografías de tu personal. Únicamente conservamos vectores numéricos aislados por organización.',
  },
  {
    icon: FileSpreadsheet,
    title: 'Exportación CSV lista para nómina',
    description:
      'Filtra el historial por rango de fechas y descarga un consolidado limpio con áreas, tardanzas y horas trabajadas en un solo clic.',
  },
];

const TESTIMONIALS = [
  {
    name: 'Carolina Méndez',
    role: 'Gerente de RRHH',
    company: 'Grupo Andino Logística',
    quote:
      'Dejamos atrás las planillas manuales. Hoy cerramos el reporte mensual de puntualidad y horas trabajadas en menos de cinco minutos.',
  },
  {
    name: 'Jorge Ramírez',
    role: 'Director de Operaciones',
    company: 'TechNova Servicios',
    quote:
      'El control anti-rebote evita marcaciones duplicadas y cada jefe de área ve al instante quién ya ingresó a su turno.',
  },
  {
    name: 'Sofía Vargas',
    role: 'Jefa Administrativa',
    company: 'Comercial del Pacífico',
    quote:
      'Sin instalar hardware costoso: pusimos una tablet en recepción y todo el equipo empezó a marcar el mismo día.',
  },
];

export function EnhancedLandingPage({
  onNavigateToDashboard,
  onNavigateToAuth,
}: EnhancedLandingPageProps) {
  const { user, signInAsGuest } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const pageRef = useRef<HTMLDivElement>(null);
  const [clockLabel, setClockLabel] = useState(() =>
    new Date().toLocaleTimeString('es-ES', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    })
  );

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
        // Hero entrance timeline
        const heroTl = gsap.timeline({ defaults: { ease: 'power4.out' } });
        heroTl
          .from('.hero-line', {
            yPercent: 105,
            duration: 0.9,
            stagger: 0.09,
            clearProps: 'transform',
          })
          .from(
            '.hero-fade',
            {
              y: 18,
              opacity: 0,
              duration: 0.7,
              stagger: 0.08,
              ease: 'power3.out',
              clearProps: 'transform,opacity',
            },
            '-=0.55'
          )
          .from(
            '.hero-preview',
            {
              y: 28,
              opacity: 0,
              duration: 0.85,
              ease: 'power3.out',
              clearProps: 'transform,opacity',
            },
            '-=0.65'
          )
          .from(
            '.preview-row',
            {
              y: 12,
              opacity: 0,
              duration: 0.45,
              stagger: 0.06,
              ease: 'power2.out',
              clearProps: 'transform,opacity',
            },
            '-=0.45'
          );

        // Scroll-triggered reveals for Capabilities
        gsap.from('.cap-item', {
          y: 24,
          opacity: 0,
          duration: 0.65,
          stagger: 0.1,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: '#capacidades',
            start: 'top 78%',
            once: true,
          },
        });

        // Scroll-triggered reveals for Testimonials
        gsap.from('.testimonial-card', {
          y: 26,
          opacity: 0,
          duration: 0.65,
          stagger: 0.1,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: '#testimonios',
            start: 'top 80%',
            once: true,
          },
        });

        // Scroll-triggered reveal for Final CTA Band
        gsap.from('.cta-band', {
          y: 28,
          opacity: 0,
          duration: 0.75,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: '#demo',
            start: 'top 82%',
            once: true,
          },
        });
      }, pageRef);

      return () => ctx.revert();
    });

    return () => mm.revert();
  }, []);

  const openAuthOrDashboard = (mode: 'login' | 'register' = 'login') => {
    if (user) {
      onNavigateToDashboard?.();
    } else {
      onNavigateToAuth?.(mode);
    }
  };

  const launchDemoDirectly = () => {
    if (!user) {
      signInAsGuest();
    }
    onNavigateToDashboard?.();
  };

  return (
    <div ref={pageRef} className="min-h-screen bg-[var(--background)] text-[var(--foreground)]">
      {/* Navigation */}
      <nav className="sticky top-0 z-50 bg-[var(--background)]/90 backdrop-blur-md border-b border-[var(--border)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <AtempoLogo size="sm" />

            <div className="hidden md:flex items-center gap-7">
              <a
                href="#capacidades"
                className="text-sm font-medium text-[var(--foreground-secondary)] hover:text-[var(--foreground)] transition-colors duration-150"
              >
                Capacidades
              </a>
              <a
                href="#testimonios"
                className="text-sm font-medium text-[var(--foreground-secondary)] hover:text-[var(--foreground)] transition-colors duration-150"
              >
                Equipos
              </a>
              <a
                href="#demo"
                className="text-sm font-medium text-[var(--foreground-secondary)] hover:text-[var(--foreground)] transition-colors duration-150"
              >
                Demo
              </a>
              <div className="h-4 w-px bg-[var(--border)]" />
              <ThemeToggle />
              <button
                onClick={() => openAuthOrDashboard('login')}
                className="btn-press px-4 py-2 text-sm font-semibold rounded-[10px] bg-[var(--primary)] text-[var(--primary-foreground)] hover:bg-[var(--primary-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--background)]"
              >
                {user ? 'Ir al Panel' : 'Iniciar Sesión'}
              </button>
            </div>

            <div className="flex md:hidden items-center gap-2">
              <ThemeToggle />
              <button
                className="p-2 text-[var(--foreground)] rounded-lg hover:bg-[var(--secondary)]"
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                aria-label="Abrir menú"
              >
                {mobileMenuOpen ? <X size={22} /> : <Menu size={22} />}
              </button>
            </div>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="md:hidden bg-[var(--card)] border-t border-[var(--border)] px-4 py-4 space-y-3">
            <a
              href="#capacidades"
              onClick={() => setMobileMenuOpen(false)}
              className="block py-2 text-sm font-medium text-[var(--foreground-secondary)] hover:text-[var(--foreground)]"
            >
              Capacidades
            </a>
            <a
              href="#testimonios"
              onClick={() => setMobileMenuOpen(false)}
              className="block py-2 text-sm font-medium text-[var(--foreground-secondary)] hover:text-[var(--foreground)]"
            >
              Equipos
            </a>
            <a
              href="#demo"
              onClick={() => setMobileMenuOpen(false)}
              className="block py-2 text-sm font-medium text-[var(--foreground-secondary)] hover:text-[var(--foreground)]"
            >
              Demo
            </a>
            <button
              onClick={() => {
                setMobileMenuOpen(false);
                openAuthOrDashboard('login');
              }}
              className="btn-press w-full px-4 py-2.5 text-sm font-semibold rounded-[10px] bg-[var(--primary)] text-[var(--primary-foreground)] hover:bg-[var(--primary-hover)]"
            >
              {user ? 'Ir al Panel' : 'Iniciar Sesión'}
            </button>
          </div>
        )}
      </nav>

      {/* Hero Section — Asymmetric Editorial Split */}
      <section className="pt-14 sm:pt-20 lg:pt-24 pb-16 sm:pb-24 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto grid lg:grid-cols-12 gap-12 lg:gap-10 items-center">
          {/* Left Copy */}
          <div className="lg:col-span-6 space-y-6">
            <h1 className="text-4xl sm:text-5xl lg:text-[3.5rem] font-bold leading-[1.08] text-[var(--foreground)]">
              <span className="block overflow-hidden">
                <span className="hero-line block">Control de asistencia</span>
              </span>
              <span className="block overflow-hidden">
                <span className="hero-line block">facial con precisión</span>
              </span>
              <span className="block overflow-hidden">
                <span className="hero-line block">diaria.</span>
              </span>
            </h1>

            <p className="hero-fade text-base sm:text-lg text-[var(--foreground-secondary)] leading-relaxed max-w-[54ch]">
              Atempo Control registra entradas, salidas, tardanzas y horas trabajadas desde cualquier cámara web.
              Diseñado para empresas y PyMEs que buscan orden operativo sin hardware costoso.
            </p>

            <div className="hero-fade flex flex-col sm:flex-row gap-3 pt-2">
              <button
                onClick={() => openAuthOrDashboard('register')}
                className="btn-press px-6 py-3.5 rounded-[12px] bg-[var(--primary)] text-[var(--primary-foreground)] hover:bg-[var(--primary-hover)] font-semibold text-sm sm:text-base inline-flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--background)]"
              >
                Comenzar ahora
                <ArrowRight size={18} />
              </button>
              <button
                onClick={() =>
                  document.getElementById('capacidades')?.scrollIntoView({ behavior: 'smooth' })
                }
                className="btn-press px-6 py-3.5 rounded-[12px] bg-[var(--card)] text-[var(--foreground)] border border-[var(--border)] hover:bg-[var(--secondary)] font-medium text-sm sm:text-base"
              >
                Ver cómo funciona
              </button>
            </div>

            <div className="hero-fade pt-4 flex flex-wrap gap-x-6 gap-y-2 text-xs sm:text-sm text-[var(--foreground-secondary)]">
              <span className="inline-flex items-center gap-1.5">
                <Check size={15} className="text-[var(--success)]" />
                Sin almacenamiento de fotos
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check size={15} className="text-[var(--success)]" />
                Entrada y salida automática
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check size={15} className="text-[var(--success)]" />
                Exportación CSV
              </span>
            </div>
          </div>

          {/* Right Live Product Preview */}
          <div className="lg:col-span-6">
            <div className="hero-preview rounded-2xl border border-[var(--border)] bg-[var(--card)] overflow-hidden">
              {/* Window Top Bar */}
              <div className="px-5 py-3.5 border-b border-[var(--border)] bg-[var(--background-secondary)] flex items-center justify-between gap-4">
                <div className="flex items-center gap-2.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[var(--success)]" />
                  <span className="text-xs font-semibold text-[var(--foreground)]">
                    Atempo Control · Jornada en vivo
                  </span>
                </div>
                <span className="font-mono-num text-xs font-medium text-[var(--foreground-secondary)]">
                  {clockLabel}
                </span>
              </div>

              {/* Compact Metrics Strip */}
              <div className="grid grid-cols-3 divide-x divide-[var(--border)] border-b border-[var(--border)]">
                <div className="p-4">
                  <p className="text-xs text-[var(--foreground-secondary)]">Asistencias hoy</p>
                  <p className="font-mono-num text-xl font-semibold text-[var(--foreground)] mt-1">
                    42 / 45
                  </p>
                </div>
                <div className="p-4">
                  <p className="text-xs text-[var(--foreground-secondary)]">Puntualidad</p>
                  <p className="font-mono-num text-xl font-semibold text-[var(--success)] mt-1">
                    93.3%
                  </p>
                </div>
                <div className="p-4">
                  <p className="text-xs text-[var(--foreground-secondary)]">Tardanzas</p>
                  <p className="font-mono-num text-xl font-semibold text-[var(--warning)] mt-1">
                    3
                  </p>
                </div>
              </div>

              {/* Attendance Rows */}
              <div className="divide-y divide-[var(--border)]">
                {PREVIEW_ROWS.map((row) => (
                  <div
                    key={row.name}
                    className="preview-row px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-[var(--background-secondary)] transition-colors duration-150"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-8 h-8 rounded-full bg-[var(--secondary)] border border-[var(--border)] flex items-center justify-center text-xs font-semibold text-[var(--foreground)] flex-shrink-0">
                        {row.initials}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[var(--foreground)] truncate">
                          {row.name}
                        </p>
                        <p className="text-xs text-[var(--foreground-secondary)] truncate">
                          {row.area} · {row.event}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 flex-shrink-0">
                      <span className="font-mono-num text-xs text-[var(--foreground-secondary)] hidden sm:inline">
                        {row.time}
                      </span>
                      <span
                        className={`font-mono-num text-xs font-medium px-2.5 py-1 rounded-full border ${
                          row.tone === 'success'
                            ? 'bg-[var(--success-bg)] border-[var(--success-border)] text-[var(--success)]'
                            : row.tone === 'warning'
                              ? 'bg-[var(--warning-bg)] border-[var(--warning-border)] text-[var(--warning)]'
                              : 'bg-[var(--secondary)] border-[var(--border)] text-[var(--foreground-secondary)]'
                        }`}
                      >
                        {row.badge}
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              {/* Preview Footer */}
              <div className="px-5 py-3 bg-[var(--background-secondary)] border-t border-[var(--border)] flex items-center justify-between text-xs text-[var(--foreground-secondary)]">
                <span>Vista previa ilustrativa · Horario 09:00 (±10m)</span>
                <span className="font-medium text-[var(--primary)]">CSV listo</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Capabilities — Editorial Two-Column Band */}
      <section
        id="capacidades"
        className="py-16 sm:py-24 px-4 sm:px-6 lg:px-8 border-t border-[var(--border)] bg-[var(--card)]"
      >
        <div className="max-w-7xl mx-auto grid lg:grid-cols-12 gap-12 items-start">
          <div className="lg:col-span-5 lg:sticky lg:top-24">
            <h2 className="text-3xl sm:text-4xl font-bold text-[var(--foreground)] leading-tight">
              Construido para el ritmo real de tu operación.
            </h2>
            <p className="text-base text-[var(--foreground-secondary)] mt-4 leading-relaxed max-w-[44ch]">
              Cada pantalla está pensada para ahorrar tiempo a RRHH y gerentes de área, desde el enrolamiento
              facial hasta el cierre mensual de nómina.
            </p>
          </div>

          <div className="lg:col-span-7 divide-y divide-[var(--border)] border-t border-b border-[var(--border)]">
            {CAPABILITIES.map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="cap-item py-6 sm:py-7 flex items-start gap-4">
                  <div className="w-10 h-10 rounded-[10px] bg-[var(--secondary)] border border-[var(--border)] flex items-center justify-center flex-shrink-0 text-[var(--primary)]">
                    <Icon size={20} />
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-[var(--foreground)]">{item.title}</h3>
                    <p className="text-sm sm:text-base text-[var(--foreground-secondary)] mt-1.5 leading-relaxed max-w-[58ch]">
                      {item.description}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Testimonials */}
      <section id="testimonios" className="py-16 sm:py-24 px-4 sm:px-6 lg:px-8 border-t border-[var(--border)]">
        <div className="max-w-7xl mx-auto">
          <div className="max-w-2xl mb-12">
            <h2 className="text-3xl sm:text-4xl font-bold text-[var(--foreground)]">
              Equipos que ordenaron su asistencia diaria.
            </h2>
          </div>

          <div className="grid md:grid-cols-3 gap-6">
            {TESTIMONIALS.map((item) => (
              <figure
                key={item.name}
                className="testimonial-card rounded-2xl border border-[var(--border)] bg-[var(--card)] p-6 flex flex-col justify-between gap-6"
              >
                <blockquote className="text-sm sm:text-base text-[var(--foreground)] leading-relaxed">
                  “{item.quote}”
                </blockquote>
                <figcaption className="pt-4 border-t border-[var(--border)]">
                  <p className="text-sm font-semibold text-[var(--foreground)]">{item.name}</p>
                  <p className="text-xs text-[var(--foreground-secondary)] mt-0.5">
                    {item.role} · {item.company}
                  </p>
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      {/* Demo CTA Band — Warm Obsidian Surface */}
      <section id="demo" className="py-16 sm:py-20 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <div className="cta-band rounded-2xl bg-[#1C1917] dark:bg-[#141210] border border-[#292524] px-6 py-12 sm:px-12 sm:py-16 text-center">
            <h2 className="text-3xl sm:text-4xl font-bold text-[#FAFAF9] max-w-2xl mx-auto">
              Explora Atempo Control en tu navegador ahora mismo.
            </h2>
            <p className="text-base text-[#A8A29E] mt-4 max-w-xl mx-auto leading-relaxed">
              Ingresa con tu cuenta o prueba el modo demo interactivo para recorrer el dashboard, el escáner y
              la exportación CSV.
            </p>
            <div className="mt-8">
              <button
                onClick={launchDemoDirectly}
                className="btn-press px-6 py-3.5 rounded-[12px] bg-[var(--primary)] text-[var(--primary-foreground)] hover:bg-[var(--primary-hover)] font-semibold text-sm sm:text-base inline-flex items-center gap-2"
              >
                <Play size={18} />
                Lanzar Dashboard Demo
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-10 px-4 sm:px-6 lg:px-8 border-t border-[var(--border)] bg-[var(--card)]">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <AtempoLogo size="sm" subtitle="Control de asistencia biométrica" />
          <p className="text-xs text-[var(--foreground-secondary)]">
            © 2026 Atempo Control. Privacidad biométrica por diseño.
          </p>
        </div>
      </footer>
    </div>
  );
}

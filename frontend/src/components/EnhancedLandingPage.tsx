import { useState } from 'react';
import { Menu, X, Scan, Shield, ArrowRight, CheckCircle2, Play, Star, Lock, Cloud } from 'lucide-react';
import { ThemeToggle } from './ThemeToggle';
import { AuthDialog } from './AuthDialog';
import { useAuth } from '../contexts/AuthContext';

interface EnhancedLandingPageProps {
  onNavigateToDashboard?: () => void;
}

export function EnhancedLandingPage({ onNavigateToDashboard }: EnhancedLandingPageProps) {
  const { user } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [authDialogOpen, setAuthDialogOpen] = useState(false);

  const features = [
    {
      icon: Scan,
      title: 'Marcación sin Contacto',
      description:
        'Reconocimiento facial rápido desde cualquier cámara web o tablet. Elimina tarjetas perdidas, suplantaciones y filas al entrar.',
    },
    {
      icon: Shield,
      title: 'Privacidad por Diseño',
      description:
        'No almacenamos fotografías de tus empleados. Solo guardamos embeddings biométricos numéricos con aislamiento multi-empresa.',
    },
    {
      icon: Lock,
      title: 'Control de Puntualidad',
      description:
        'Registra automáticamente entradas, salidas, minutos de tardanza y horas trabajadas según el horario y zona horaria de tu empresa.',
    },
    {
      icon: Cloud,
      title: 'Reportes Listos para Nómina',
      description:
        'Panel con métricas en tiempo real y exportación a CSV por rango de fechas para integrar fácilmente con tu área de RRHH.',
    },
  ];

  const testimonials = [
    {
      name: 'Carolina Méndez',
      role: 'Gerente de RRHH',
      company: 'Grupo Andino Logística',
      quote:
        'Atempo Control eliminó el registro manual en planillas. Ahora tenemos entradas, salidas y tardanzas consolidadas en segundos.',
    },
    {
      name: 'Jorge Ramírez',
      role: 'Director de Operaciones',
      company: 'TechNova Servicios',
      quote:
        'La puesta en marcha tomó minutos. Nuestros equipos marcan sin contacto y exportamos el CSV mensual directo a nómina.',
    },
    {
      name: 'Sofía Vargas',
      role: 'Jefa Administrativa',
      company: 'Comercial del Pacífico',
      quote:
        'Poder organizar al personal por departamentos y ajustar la tolerancia de entrada redujo en un 40% el tiempo de cierre mensual.',
    },
  ];

  const companies = [
    'Andino Logística',
    'TechNova',
    'Comercial Pacífico',
    'Vértice Industrial',
    'Norte Retail',
  ];

  return (
    <div className="min-h-screen bg-[var(--background)] transition-colors duration-300">
      {/* Navigation */}
      <nav className="fixed top-0 left-0 right-0 bg-[var(--background)]/80 backdrop-blur-xl z-50 border-b border-[var(--border)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16 sm:h-20">
            {/* Logo */}
            <div className="flex items-center gap-2 sm:gap-3">
              <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl sm:rounded-[12px] bg-[var(--primary)] flex items-center justify-center shadow-lg shadow-[var(--primary)]/20">
                <svg width="20" height="20" viewBox="0 0 18 18" fill="none">
                  <path
                    d="M9 2L15 6V12L9 16L3 12V6L9 2Z"
                    fill="white"
                    stroke="white"
                    strokeWidth="1.5"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>
              <span className="text-lg sm:text-xl font-semibold text-[var(--foreground)]">Atempo</span>
            </div>

            {/* Desktop Navigation */}
            <div className="hidden md:flex items-center gap-6 lg:gap-8">
              <a
                href="#features"
                className="text-[var(--foreground-secondary)] hover:text-[var(--foreground)] transition-colors"
              >
                Características
              </a>
              <a
                href="#testimonials"
                className="text-[var(--foreground-secondary)] hover:text-[var(--foreground)] transition-colors"
              >
                Testimonios
              </a>
              <a
                href="#demo"
                className="text-[var(--foreground-secondary)] hover:text-[var(--foreground)] transition-colors"
              >
                Demo
              </a>
              <ThemeToggle />
              <button
                onClick={() => (user ? onNavigateToDashboard?.() : setAuthDialogOpen(true))}
                className="px-5 py-2.5 bg-[var(--primary)] text-white rounded-xl hover:bg-[var(--primary-hover)] transition-all shadow-lg shadow-[var(--primary)]/20"
              >
                {user ? 'Ir al Panel' : 'Iniciar Sesión'}
              </button>
            </div>

            {/* Mobile Menu Button */}
            <div className="flex md:hidden items-center gap-3">
              <ThemeToggle />
              <button
                className="text-[var(--foreground)]"
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              >
                {mobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Menu */}
        {mobileMenuOpen && (
          <div className="md:hidden bg-[var(--background)] border-t border-[var(--border)]">
            <div className="px-4 py-6 space-y-4">
              <a
                href="#features"
                className="block text-[var(--foreground-secondary)] hover:text-[var(--foreground)] transition-colors py-2"
              >
                Características
              </a>
              <a
                href="#testimonials"
                className="block text-[var(--foreground-secondary)] hover:text-[var(--foreground)] transition-colors py-2"
              >
                Testimonios
              </a>
              <a
                href="#demo"
                className="block text-[var(--foreground-secondary)] hover:text-[var(--foreground)] transition-colors py-2"
              >
                Demo
              </a>
              <button
                onClick={() => (user ? onNavigateToDashboard?.() : setAuthDialogOpen(true))}
                className="w-full px-5 py-3 bg-[var(--primary)] text-white rounded-xl hover:bg-[var(--primary-hover)] transition-all shadow-lg shadow-[var(--primary)]/20"
              >
                {user ? 'Ir al Panel' : 'Iniciar Sesión'}
              </button>
            </div>
          </div>
        )}
      </nav>

      {/* Hero Section */}
      <section className="pt-24 sm:pt-32 lg:pt-40 pb-16 sm:pb-20 lg:pb-24 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <div className="text-center max-w-4xl mx-auto">
            {/* Badge */}
            <div className="inline-flex items-center gap-2 px-4 py-2 bg-[var(--secondary)] rounded-full mb-6 sm:mb-8 border border-[var(--border)]">
              <div className="w-2 h-2 rounded-full bg-[var(--success)] animate-pulse"></div>
              <span className="text-sm font-medium text-[var(--primary)]">
                Atempo Control · Asistencia Biométrica para Empresas y PyMEs
              </span>
            </div>

            {/* Headline */}
            <h1 className="text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-semibold text-[var(--foreground)] mb-6 sm:mb-8 leading-tight tracking-tight">
              Control de Asistencia Inteligente con Reconocimiento Facial
            </h1>

            {/* Subheadline */}
            <p className="text-lg sm:text-xl lg:text-2xl text-[var(--foreground-secondary)] mb-8 sm:mb-12 max-w-3xl mx-auto leading-relaxed">
              Automatiza entradas, salidas, tardanzas y horas trabajadas de tu equipo sin hardware costoso.
              Rápido, sin contacto y con privacidad biométrica por diseño.
            </p>

            {/* CTA Buttons */}
            <div className="flex flex-col sm:flex-row gap-4 justify-center mb-12 sm:mb-16">
              <button
                onClick={() => {
                  if (user) {
                    onNavigateToDashboard?.();
                  } else {
                    setAuthDialogOpen(true);
                  }
                }}
                className="px-6 sm:px-8 py-3 sm:py-4 bg-[var(--primary)] text-white rounded-xl hover:bg-[var(--primary-hover)] transition-all flex items-center justify-center gap-2 text-base sm:text-lg font-medium shadow-lg shadow-[var(--primary)]/20"
              >
                Probar Demo Interactiva
                <ArrowRight size={20} />
              </button>
              <button
                onClick={() => document.getElementById('features')?.scrollIntoView({ behavior: 'smooth' })}
                className="px-6 sm:px-8 py-3 sm:py-4 bg-[var(--secondary)] text-[var(--foreground)] rounded-xl hover:bg-[var(--muted)] transition-all text-base sm:text-lg font-medium border border-[var(--border)]"
              >
                Explorar Características
              </button>
            </div>

            {/* Hero Visual */}
            <div className="relative max-w-5xl mx-auto">
              <div className="relative rounded-2xl overflow-hidden bg-gradient-to-br from-[var(--primary)]/10 to-[var(--primary)]/5 p-1 shadow-2xl">
                <div className="bg-[var(--card)] rounded-2xl p-6 sm:p-8 lg:p-12">
                  <div className="aspect-video bg-gradient-to-br from-[var(--background-secondary)] to-[var(--muted)] rounded-xl flex items-center justify-center relative overflow-hidden border border-[var(--border)]">
                    <div className="absolute inset-0 opacity-20">
                      <div className="absolute inset-0 bg-gradient-to-r from-[var(--primary)] to-transparent animate-pulse"></div>
                    </div>
                    <div className="relative z-10 text-center">
                      <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-[var(--primary)]/20 flex items-center justify-center mx-auto mb-4">
                        <Scan size={32} className="text-[var(--primary)]" />
                      </div>
                      <p className="text-[var(--foreground-secondary)] text-sm sm:text-base">
                        Atempo Control · Biometría Facial en Tiempo Real
                      </p>
                    </div>
                  </div>
                </div>
              </div>
              <div className="absolute -top-4 -left-4 w-24 h-24 bg-[var(--primary)]/10 rounded-full blur-2xl"></div>
              <div className="absolute -bottom-4 -right-4 w-32 h-32 bg-[var(--primary)]/10 rounded-full blur-2xl"></div>
            </div>
          </div>
        </div>
      </section>

      {/* Social Proof */}
      <section className="py-12 sm:py-16 px-4 sm:px-6 lg:px-8 border-y border-[var(--border)] bg-[var(--background-secondary)]">
        <div className="max-w-7xl mx-auto">
          <p className="text-center text-sm text-[var(--foreground-secondary)] mb-8">
            Diseñado para equipos modernos de oficinas, comercios y operaciones
          </p>
          <div className="flex flex-wrap items-center justify-center gap-8 sm:gap-12 lg:gap-16">
            {companies.map((company) => (
              <div
                key={company}
                className="text-[var(--foreground-secondary)] font-medium opacity-60 hover:opacity-100 transition-opacity"
              >
                {company}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="py-16 sm:py-20 lg:py-24 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-12 sm:mb-16">
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-semibold text-[var(--foreground)] mb-4 sm:mb-6">
              Pensado para Empresas en Crecimiento
            </h2>
            <p className="text-lg sm:text-xl text-[var(--foreground-secondary)] max-w-2xl mx-auto">
              Todo lo que necesitas para controlar la puntualidad de tus colaboradores desde un solo panel
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-8">
            {features.map((feature) => {
              const Icon = feature.icon;
              return (
                <div
                  key={feature.title}
                  className="bg-[var(--card)] rounded-2xl p-6 sm:p-8 border border-[var(--border)] hover:shadow-lg transition-all hover:-translate-y-1 group"
                >
                  <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl bg-[var(--primary)]/10 flex items-center justify-center mb-4 sm:mb-6 group-hover:bg-[var(--primary)]/20 transition-colors">
                    <Icon className="text-[var(--primary)]" size={24} />
                  </div>
                  <h3 className="text-lg sm:text-xl font-semibold text-[var(--foreground)] mb-3 sm:mb-4">
                    {feature.title}
                  </h3>
                  <p className="text-[var(--foreground-secondary)] leading-relaxed text-sm sm:text-base">
                    {feature.description}
                  </p>
                </div>
              );
            })}
          </div>

          {/* Additional Features Grid */}
          <div className="mt-12 sm:mt-16 grid sm:grid-cols-3 gap-6 sm:gap-8">
            <div className="flex items-start gap-4 p-6 bg-[var(--secondary)] rounded-xl border border-[var(--border)]">
              <CheckCircle2 className="text-[var(--success)] flex-shrink-0 mt-1" size={20} />
              <div>
                <h4 className="font-semibold text-[var(--foreground)] mb-1">Entradas y Salidas Inteligentes</h4>
                <p className="text-sm text-[var(--foreground-secondary)]">
                  Detección automática de jornada con protección anti-rebote para evitar marcaciones duplicadas
                </p>
              </div>
            </div>
            <div className="flex items-start gap-4 p-6 bg-[var(--secondary)] rounded-xl border border-[var(--border)]">
              <CheckCircle2 className="text-[var(--success)] flex-shrink-0 mt-1" size={20} />
              <div>
                <h4 className="font-semibold text-[var(--foreground)] mb-1">Sin Almacenamiento de Fotos</h4>
                <p className="text-sm text-[var(--foreground-secondary)]">
                  Solo se conservan vectores matemáticos biométricos para cuidar la privacidad de tu personal
                </p>
              </div>
            </div>
            <div className="flex items-start gap-4 p-6 bg-[var(--secondary)] rounded-xl border border-[var(--border)]">
              <CheckCircle2 className="text-[var(--success)] flex-shrink-0 mt-1" size={20} />
              <div>
                <h4 className="font-semibold text-[var(--foreground)] mb-1">Exportación CSV a Nómina</h4>
                <p className="text-sm text-[var(--foreground-secondary)]">
                  Descarga reportes filtrados por fechas con tardanzas y horas trabajadas en un clic
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Testimonials */}
      <section
        id="testimonials"
        className="py-16 sm:py-20 lg:py-24 px-4 sm:px-6 lg:px-8 bg-[var(--background-secondary)]"
      >
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-12 sm:mb-16">
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-semibold text-[var(--foreground)] mb-4 sm:mb-6">
              Respaldado por Equipos de RRHH
            </h2>
            <p className="text-lg sm:text-xl text-[var(--foreground-secondary)] max-w-2xl mx-auto">
              Cómo las empresas agilizan su control diario de asistencia con Atempo Control
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
            {testimonials.map((testimonial) => (
              <div
                key={testimonial.name}
                className="bg-[var(--card)] rounded-2xl p-6 sm:p-8 border border-[var(--border)] hover:shadow-lg transition-shadow"
              >
                <div className="flex gap-1 mb-4">
                  {[...Array(5)].map((_, i) => (
                    <Star key={i} size={16} className="text-[var(--warning)] fill-[var(--warning)]" />
                  ))}
                </div>
                <p className="text-[var(--foreground)] mb-6 leading-relaxed italic">
                  "{testimonial.quote}"
                </p>
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-full bg-gradient-to-br from-[var(--primary)] to-[var(--primary-hover)] flex items-center justify-center text-white font-semibold">
                    {testimonial.name
                      .split(' ')
                      .map((n) => n[0])
                      .join('')}
                  </div>
                  <div>
                    <p className="font-semibold text-[var(--foreground)]">{testimonial.name}</p>
                    <p className="text-sm text-[var(--foreground-secondary)]">{testimonial.role}</p>
                    <p className="text-xs text-[var(--foreground-secondary)]">{testimonial.company}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Demo CTA Section */}
      <section id="demo" className="py-16 sm:py-20 lg:py-24 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <div className="bg-gradient-to-br from-[var(--primary)] to-[var(--primary-hover)] rounded-3xl p-8 sm:p-12 lg:p-16 text-center relative overflow-hidden shadow-2xl">
            <div className="absolute inset-0 opacity-10">
              <div className="absolute top-10 left-10 w-32 h-32 rounded-full bg-white blur-2xl"></div>
              <div className="absolute bottom-10 right-10 w-40 h-40 rounded-full bg-white blur-2xl"></div>
            </div>

            <div className="relative z-10">
              <h2 className="text-3xl sm:text-4xl lg:text-5xl font-semibold text-white mb-4 sm:mb-6">
                Prueba Atempo Control en Acción
              </h2>
              <p className="text-lg sm:text-xl text-white/90 mb-8 sm:mb-10 max-w-2xl mx-auto">
                Explora el panel en tiempo real, registra empleados por área y descarga reportes CSV en segundos.
              </p>
              <button
                onClick={() => {
                  if (user) {
                    onNavigateToDashboard?.();
                  } else {
                    setAuthDialogOpen(true);
                  }
                }}
                className="px-6 sm:px-8 py-3 sm:py-4 bg-white text-[var(--primary)] rounded-xl hover:bg-gray-50 transition-all text-base sm:text-lg font-medium shadow-lg inline-flex items-center gap-2"
              >
                <Play size={20} />
                Lanzar Dashboard Demo
              </button>

              <div className="mt-12 grid sm:grid-cols-3 gap-6 sm:gap-8 max-w-3xl mx-auto">
                <div className="text-white">
                  <div className="text-3xl sm:text-4xl font-bold mb-2">&lt;2s</div>
                  <div className="text-sm sm:text-base text-white/80">Tiempo de Validación</div>
                </div>
                <div className="text-white">
                  <div className="text-3xl sm:text-4xl font-bold mb-2">0 Fotos</div>
                  <div className="text-sm sm:text-base text-white/80">Solo Vectores Biométricos</div>
                </div>
                <div className="text-white">
                  <div className="text-3xl sm:text-4xl font-bold mb-2">1 Clic</div>
                  <div className="text-sm sm:text-base text-white/80">Exportación CSV a Nómina</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-12 sm:py-16 px-4 sm:px-6 lg:px-8 border-t border-[var(--border)] bg-[var(--background-secondary)]">
        <div className="max-w-7xl mx-auto">
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-8 mb-12">
            <div>
              <div className="flex items-center gap-2 mb-4">
                <div className="w-8 h-8 rounded-xl bg-[var(--primary)] flex items-center justify-center">
                  <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
                    <path
                      d="M9 2L15 6V12L9 16L3 12V6L9 2Z"
                      fill="white"
                      stroke="white"
                      strokeWidth="1.5"
                      strokeLinejoin="round"
                    />
                  </svg>
                </div>
                <span className="text-lg font-semibold text-[var(--foreground)]">Atempo</span>
              </div>
              <p className="text-sm text-[var(--foreground-secondary)]">
                Atempo Control — Plataforma de asistencia biométrica para empresas y equipos modernos.
              </p>
            </div>

            <div>
              <h4 className="font-semibold text-[var(--foreground)] mb-4">Producto</h4>
              <ul className="space-y-2 text-sm text-[var(--foreground-secondary)]">
                <li>
                  <a href="#features" className="hover:text-[var(--foreground)] transition-colors">
                    Características
                  </a>
                </li>
                <li>
                  <a href="#testimonials" className="hover:text-[var(--foreground)] transition-colors">
                    Testimonios
                  </a>
                </li>
                <li>
                  <a href="#demo" className="hover:text-[var(--foreground)] transition-colors">
                    Demo
                  </a>
                </li>
              </ul>
            </div>

            <div>
              <h4 className="font-semibold text-[var(--foreground)] mb-4">Compañía</h4>
              <ul className="space-y-2 text-sm text-[var(--foreground-secondary)]">
                <li>
                  <a href="#" className="hover:text-[var(--foreground)] transition-colors">
                    Acerca de
                  </a>
                </li>
                <li>
                  <a href="#" className="hover:text-[var(--foreground)] transition-colors">
                    Contacto
                  </a>
                </li>
                <li>
                  <a href="#" className="hover:text-[var(--foreground)] transition-colors">
                    Privacidad
                  </a>
                </li>
              </ul>
            </div>

            <div>
              <h4 className="font-semibold text-[var(--foreground)] mb-4">Soporte</h4>
              <ul className="space-y-2 text-sm text-[var(--foreground-secondary)]">
                <li>
                  <a href="#" className="hover:text-[var(--foreground)] transition-colors">
                    Documentación
                  </a>
                </li>
                <li>
                  <a href="#" className="hover:text-[var(--foreground)] transition-colors">
                    Centro de Ayuda
                  </a>
                </li>
                <li>
                  <a href="#" className="hover:text-[var(--foreground)] transition-colors">
                    Estado
                  </a>
                </li>
              </ul>
            </div>
          </div>

          <div className="pt-8 border-t border-[var(--border)] text-center">
            <p className="text-sm text-[var(--foreground-secondary)]">
              © 2026 Atempo Control. Todos los derechos reservados. Privacidad biométrica por diseño.
            </p>
          </div>
        </div>
      </footer>

      {/* Auth Dialog */}
      <AuthDialog
        open={authDialogOpen}
        onOpenChange={setAuthDialogOpen}
        onAuthSuccess={() => {
          setAuthDialogOpen(false);
          if (onNavigateToDashboard) {
            onNavigateToDashboard();
          }
        }}
      />
    </div>
  );
}

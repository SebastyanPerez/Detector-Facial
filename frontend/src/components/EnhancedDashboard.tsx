import { useState, useEffect, useRef } from 'react';
import gsap from 'gsap';
import { api } from '../services/api';
import {
  Scan,
  Users,
  FileText,
  Settings,
  Menu,
  ChevronLeft,
  LogOut,
  CheckCircle2,
  LayoutDashboard,
  Building2,
  MonitorPlay,
  Download,
  Loader2,
  Clock,
  RotateCcw,
  Plus,
  FileCheck2,
  BarChart3,
  MoreHorizontal,
} from 'lucide-react';
import { toast } from 'sonner';
import { demoStore } from '../mocks/demoStore';

import { ThemeToggle } from './ThemeToggle';
import { AtempoLogo } from './AtempoLogo';
import { Skeleton } from './ui/skeleton';
import { ScannerView } from './ScannerView';
import { StaffManagement } from './StaffManagement';
import { SettingsPanel } from './SettingsPanel';
import { DashboardHome } from './DashboardHome';
import { DepartmentManagement } from './DepartmentManagement';
import { ManualAttendanceModal } from './ManualAttendanceModal';
import { MonthlyReportsView } from './MonthlyReportsView';
import { useAuth } from '../contexts/AuthContext';
import { useOrg } from '../contexts/OrgContext';

interface EnhancedDashboardProps {
  onNavigateToLanding?: () => void;
}

export function EnhancedDashboard({ onNavigateToLanding }: EnhancedDashboardProps) {
  const { user, signOut, isDemo } = useAuth();
  const { organizationName, refreshDepartments, refreshOrganization } = useOrg();

  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);
  const mobileSheetRef = useRef<HTMLDivElement | null>(null);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [logs, setLogs] = useState<any[]>([]);
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [logsError, setLogsError] = useState<string | null>(null);
  const [exportingCsv, setExportingCsv] = useState(false);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [eventFilter, setEventFilter] = useState<'ALL' | 'CHECK_IN' | 'CHECK_OUT' | 'JUSTIFIED_ABSENCE' | 'MANUAL'>('ALL');
  const [manualModalOpen, setManualModalOpen] = useState(false);
  const [demoVersion, setDemoVersion] = useState(0);

  const loadLogs = () => {
    setLoadingLogs(true);
    setLogsError(null);
    api
      .getAttendance()
      .then((data) => setLogs(Array.isArray(data) ? data : []))
      .catch((err) => {
        console.error('Failed to fetch logs:', err);
        setLogsError('No se pudo cargar el historial de asistencia. Verifica tu conexión e intenta nuevamente.');
        toast.error('No se pudo cargar el historial de asistencia');
      })
      .finally(() => setLoadingLogs(false));
  };

  useEffect(() => {
    if (activeTab === 'logs') {
      loadLogs();
    }
  }, [activeTab]);

  useEffect(() => {
    if (!mobileMoreOpen) return;
    if (mobileSheetRef.current && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      gsap.fromTo(
        mobileSheetRef.current,
        { opacity: 0, y: 24 },
        { opacity: 1, y: 0, duration: 0.22, ease: 'power2.out' }
      );
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMoreOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileMoreOpen]);

  const handleExportCsv = async () => {
    if (startDate && endDate && startDate > endDate) {
      toast.warning('La fecha inicial no puede ser mayor que la fecha final');
      return;
    }
    try {
      setExportingCsv(true);
      await api.exportAttendanceCsv(startDate || undefined, endDate || undefined);
      toast.success('Reporte CSV descargado');
    } catch (error) {
      console.error('Error exporting CSV:', error);
      toast.error('Error al exportar el reporte CSV');
    } finally {
      setExportingCsv(false);
    }
  };

  const menuItems = [
    { id: 'dashboard', icon: LayoutDashboard, label: 'Dashboard', description: 'Vista general y KPIs' },
    { id: 'scanner', icon: Scan, label: 'Escáner', description: 'Control de asistencia' },
    { id: 'staff', icon: Users, label: 'Personal', description: 'Gestión de empleados' },
    { id: 'departments', icon: Building2, label: 'Áreas', description: 'Departamentos de la empresa' },
    { id: 'logs', icon: FileText, label: 'Historial', description: 'Entradas, salidas y reportes' },
    { id: 'reports', icon: BarChart3, label: 'Reportes', description: 'Consolidado mensual y Excel/PDF' },
    { id: 'settings', icon: Settings, label: 'Ajustes', description: 'Horarios y biometría' },
  ];

  const handleResetDemo = async () => {
    demoStore.reset();
    await Promise.all([refreshDepartments(), refreshOrganization()]);
    setDemoVersion((v) => v + 1);
    if (activeTab === 'logs') loadLogs();
    toast.success('Datos de demostración restaurados');
  };

  const mobilePrimaryIds = new Set(['dashboard', 'scanner', 'staff', 'reports']);
  const mobileBottomItems = menuItems.filter((item) => mobilePrimaryIds.has(item.id));
  const mobileSecondaryItems = menuItems.filter((item) => !mobilePrimaryIds.has(item.id));
  const isMoreTabActive = mobileSecondaryItems.some((item) => item.id === activeTab);

  const filteredLogs = logs.filter((log) => {
    const dt = new Date(log.timestamp);
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, '0');
    const d = String(dt.getDate()).padStart(2, '0');
    const dateKey = `${y}-${m}-${d}`;
    if (startDate && dateKey < startDate) return false;
    if (endDate && dateKey > endDate) return false;
    if (eventFilter === 'MANUAL' && !log.is_manual) return false;
    if (
      eventFilter !== 'ALL' &&
      eventFilter !== 'MANUAL' &&
      (log.event_type || 'CHECK_IN') !== eventFilter
    ) {
      return false;
    }
    return true;
  });

  const hasActiveLogFilters = Boolean(startDate || endDate || eventFilter !== 'ALL');

  const handleTabChange = (tabId: string) => {
    setActiveTab(tabId);
    setMobileMoreOpen(false);
  };

  const renderPunctualityBadge = (log: any) => {
    if (log.event_type === 'JUSTIFIED_ABSENCE') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-[var(--secondary)] border border-[var(--border)] text-[var(--foreground)] rounded-lg text-xs font-medium">
          <FileCheck2 size={12} />
          Justificada
        </span>
      );
    }
    if (log.event_type === 'CHECK_OUT') {
      const isEarly = log.punctuality_status === 'EARLY_EXIT';
      return (
        <span
          className={`font-mono-num inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium border ${
            isEarly
              ? 'bg-[var(--warning-bg)] border-[var(--warning-border)] text-[var(--warning)]'
              : 'bg-[var(--secondary)] border-[var(--border)] text-[var(--foreground-secondary)]'
          }`}
        >
          <Clock size={12} />
          {isEarly ? 'Salida anticipada' : 'Salida'}
          {log.worked_hours != null ? ` · ${Number(log.worked_hours).toFixed(2)} h` : ''}
        </span>
      );
    }
    if (log.punctuality_status === 'LATE') {
      return (
        <span className="font-mono-num inline-flex items-center gap-1 px-2.5 py-1 bg-[var(--warning-bg)] border border-[var(--warning-border)] text-[var(--warning)] rounded-lg text-xs font-medium">
          Tardanza (+{log.late_minutes || 0}m)
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-[var(--success-bg)] border border-[var(--success-border)] text-[var(--success)] rounded-lg text-xs font-medium">
        <CheckCircle2 size={12} />A tiempo
      </span>
    );
  };

  return (
    <div className="h-screen flex flex-col md:flex-row bg-[var(--background-secondary)] transition-colors duration-300">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden md:flex flex-col bg-[var(--card)] border-r border-[var(--border)] ${
          sidebarOpen ? 'w-64 lg:w-72' : 'w-20'
        }`}
      >
        {/* Sidebar Header */}
        <div className="h-20 flex items-center justify-between px-5 border-b border-[var(--border)]">
          {sidebarOpen && <AtempoLogo size="md" subtitle={organizationName} />}
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="btn-press text-[var(--foreground-secondary)] hover:text-[var(--foreground)] p-2 rounded-lg hover:bg-[var(--secondary)]"
            aria-label="Alternar barra lateral"
          >
            {sidebarOpen ? <ChevronLeft size={20} /> : <Menu size={20} />}
          </button>
        </div>

        {/* Sidebar Menu */}
        <nav className="flex-1 p-3 space-y-1 overflow-y-auto" aria-label="Navegación principal">
          {menuItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleTabChange(item.id)}
                className={`btn-press min-h-[44px] w-full flex items-center ${
                  sidebarOpen ? 'gap-3 px-3.5' : 'justify-center px-2'
                } py-2.5 rounded-[12px] ${
                  isActive
                    ? 'bg-[var(--primary)] text-[var(--primary-foreground)] font-semibold'
                    : 'text-[var(--foreground-secondary)] hover:bg-[var(--secondary)] hover:text-[var(--foreground)] font-medium'
                }`}
                title={item.label}
                aria-current={isActive ? 'page' : undefined}
              >
                <Icon size={19} className="shrink-0" />
                {sidebarOpen && <span className="text-sm truncate">{item.label}</span>}
              </button>
            );
          })}
        </nav>

        {/* Sidebar Footer */}
        <div className="p-3 border-t border-[var(--border)] space-y-2">
          {sidebarOpen && (
            <div className="px-3.5 py-2.5 bg-[var(--secondary)] rounded-xl border border-[var(--border)]">
              <p className="text-[11px] text-[var(--foreground-secondary)]">Sesión activa</p>
              <p className="font-medium text-[var(--foreground)] text-xs truncate mt-0.5">
                {user?.email || 'Usuario'}
              </p>
            </div>
          )}
          <button
            type="button"
            onClick={async () => {
              await signOut();
              onNavigateToLanding?.();
            }}
            title="Cerrar sesión"
            aria-label="Cerrar sesión"
            className={`btn-press min-h-[44px] w-full ${
              sidebarOpen ? 'px-3.5 justify-start gap-3' : 'justify-center px-2'
            } py-2.5 text-[var(--foreground-secondary)] hover:text-[var(--foreground)] hover:bg-[var(--secondary)] rounded-xl flex items-center text-sm font-medium`}
          >
            <LogOut size={18} className="shrink-0" />
            {sidebarOpen && <span>Cerrar sesión</span>}
          </button>
        </div>
      </aside>

      {/* Mobile Header (clean, single navigation pattern via Bottom Bar + "Más") */}
      <div className="md:hidden bg-[var(--card)] border-b border-[var(--border)] h-14 flex items-center justify-between px-4">
        <AtempoLogo size="sm" subtitle={organizationName} />
        <div className="flex items-center gap-2">
          {isDemo && (
            <span className="inline-flex items-center gap-1 px-2 py-1 bg-[var(--warning-bg)] border border-[var(--warning-border)] text-[var(--warning)] rounded-full text-[10px] font-semibold">
              <MonitorPlay size={11} />
              DEMO
            </span>
          )}
          <ThemeToggle />
        </div>
      </div>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col overflow-hidden">
        {/* Content Header */}
        <div className="bg-[var(--card)] border-b border-[var(--border)] px-4 sm:px-6 py-4 flex items-center justify-between">
          <div>
            <h1 className="text-xl sm:text-2xl font-semibold text-[var(--foreground)]">
              {menuItems.find((item) => item.id === activeTab)?.label || activeTab}
            </h1>
            <p className="text-sm text-[var(--foreground-secondary)] mt-0.5">
              {menuItems.find((item) => item.id === activeTab)?.description}
            </p>
          </div>
          <div className="hidden md:flex items-center gap-3">
            {isDemo && (
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1.5 px-3 py-1 bg-[var(--warning-bg)] border border-[var(--warning-border)] text-[var(--warning)] rounded-full text-xs font-semibold">
                  <MonitorPlay size={13} />
                  MODO DEMO ACTIVO
                </div>
                <button
                  type="button"
                  onClick={handleResetDemo}
                  className="btn-press inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--secondary)] border border-[var(--border)] text-xs font-medium text-[var(--foreground-secondary)] hover:text-[var(--foreground)]"
                  title="Restaurar datos iniciales de la demo"
                >
                  <RotateCcw size={12} />
                  Reiniciar demo
                </button>
              </div>
            )}
            <ThemeToggle />
          </div>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-auto p-4 sm:p-6 pb-24 md:pb-6">
          <div className="max-w-7xl mx-auto">
            {activeTab === 'dashboard' && (
              <DashboardHome
                key={`dash-${demoVersion}`}
                onViewAllLogs={() => setActiveTab('logs')}
                onNavigateTab={(tab) => setActiveTab(tab)}
              />
            )}
            {activeTab === 'scanner' && <ScannerView key={`scan-${demoVersion}`} />}
            {activeTab === 'staff' && <StaffManagement key={`staff-${demoVersion}`} />}
            {activeTab === 'departments' && <DepartmentManagement key={`dept-${demoVersion}`} />}
            {activeTab === 'reports' && <MonthlyReportsView key={`rep-${demoVersion}`} />}

            {activeTab === 'logs' && (
              <div className="space-y-4">
                <div className="bg-[var(--card)] rounded-2xl p-4 sm:p-6 border border-[var(--border)] shadow-sm">
                  <div className="flex flex-col xl:flex-row xl:items-center justify-between mb-5 gap-3">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <input
                        type="date"
                        value={startDate}
                        onChange={(e) => setStartDate(e.target.value)}
                        className="min-h-[44px] px-3 py-2 bg-[var(--secondary)] border border-[var(--border)] rounded-[10px] text-sm text-[var(--foreground)]"
                        aria-label="Fecha inicial"
                      />
                      <input
                        type="date"
                        value={endDate}
                        onChange={(e) => setEndDate(e.target.value)}
                        className="min-h-[44px] px-3 py-2 bg-[var(--secondary)] border border-[var(--border)] rounded-[10px] text-sm text-[var(--foreground)]"
                        aria-label="Fecha final"
                      />
                      <select
                        value={eventFilter}
                        onChange={(e) => setEventFilter(e.target.value as any)}
                        aria-label="Filtrar por tipo de evento"
                        className="min-h-[44px] px-3 py-2 bg-[var(--secondary)] border border-[var(--border)] rounded-[10px] text-sm text-[var(--foreground)]"
                      >
                        <option value="ALL">Todos los eventos</option>
                        <option value="CHECK_IN">Solo entradas</option>
                        <option value="CHECK_OUT">Solo salidas</option>
                        <option value="JUSTIFIED_ABSENCE">Ausencias justificadas</option>
                        <option value="MANUAL">Solo fichadas manuales</option>
                      </select>
                      {hasActiveLogFilters && (
                        <button
                          type="button"
                          onClick={() => {
                            setStartDate('');
                            setEndDate('');
                            setEventFilter('ALL');
                          }}
                          className="btn-press min-h-[44px] px-3 py-2 text-xs font-semibold text-[var(--foreground-secondary)] hover:text-[var(--foreground)] rounded-[10px] hover:bg-[var(--secondary)]"
                        >
                          Limpiar filtros
                        </button>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => setManualModalOpen(true)}
                        className="btn-press min-h-[44px] px-4 py-2 bg-[var(--card)] border border-[var(--border)] text-[var(--foreground)] rounded-[10px] hover:bg-[var(--secondary)] text-sm font-semibold inline-flex items-center gap-2"
                      >
                        <Plus size={16} />
                        Fichada manual
                      </button>
                      <button
                        type="button"
                        onClick={handleExportCsv}
                        disabled={exportingCsv}
                        className="btn-press min-h-[44px] px-4 py-2 bg-[var(--primary)] text-[var(--primary-foreground)] rounded-[10px] hover:bg-[var(--primary-hover)] text-sm font-semibold inline-flex items-center gap-2 disabled:opacity-50"
                      >
                        {exportingCsv ? (
                          <Loader2 size={16} className="animate-spin" />
                        ) : (
                          <Download size={16} />
                        )}
                        Exportar CSV
                      </button>
                    </div>
                  </div>

                  <div className="space-y-3">
                    {loadingLogs ? (
                      <div className="space-y-3">
                        {[1, 2, 3, 4].map((i) => (
                          <div
                            key={i}
                            className="flex items-center justify-between gap-4 p-4 rounded-xl border border-[var(--border)] bg-[var(--background)]"
                          >
                            <div className="flex items-center gap-3">
                              <Skeleton className="w-9 h-9 rounded-full" />
                              <div className="space-y-2">
                                <Skeleton className="h-4 w-36" />
                                <Skeleton className="h-3 w-24" />
                              </div>
                            </div>
                            <Skeleton className="h-6 w-24 rounded-lg" />
                          </div>
                        ))}
                      </div>
                    ) : logsError ? (
                      <div className="rounded-xl border border-[var(--destructive-border)] bg-[var(--destructive-bg)] p-6 text-center space-y-3">
                        <p className="text-sm font-medium text-[var(--destructive)]">{logsError}</p>
                        <button
                          type="button"
                          onClick={loadLogs}
                          className="btn-press min-h-[44px] px-4 py-2 rounded-[10px] bg-[var(--card)] border border-[var(--border)] text-sm font-semibold text-[var(--foreground)] hover:bg-[var(--secondary)]"
                        >
                          Reintentar
                        </button>
                      </div>
                    ) : filteredLogs.length === 0 ? (
                      <div className="text-center py-12 text-[var(--foreground-secondary)] space-y-3">
                        <FileText size={32} className="mx-auto opacity-50" />
                        <p>
                          {hasActiveLogFilters
                            ? 'No hay registros que coincidan con los filtros seleccionados'
                            : 'Sin registros de asistencia aún'}
                        </p>
                        {hasActiveLogFilters && (
                          <button
                            type="button"
                            onClick={() => {
                              setStartDate('');
                              setEndDate('');
                              setEventFilter('ALL');
                            }}
                            className="btn-press min-h-[44px] px-4 py-2 rounded-[10px] bg-[var(--secondary)] border border-[var(--border)] text-sm font-medium text-[var(--foreground)]"
                          >
                            Ver todos los registros
                          </button>
                        )}
                      </div>
                    ) : (
                      <>
                        {/* Desktop Table View */}
                        <div className="hidden lg:block overflow-x-auto">
                          <table className="w-full">
                            <thead>
                              <tr className="border-b border-[var(--border)] bg-[var(--secondary)]">
                                <th className="text-left px-4 py-3 text-sm font-semibold text-[var(--foreground)]">
                                  Empleado
                                </th>
                                <th className="text-left px-4 py-3 text-sm font-semibold text-[var(--foreground)]">
                                  Área
                                </th>
                                <th className="text-left px-4 py-3 text-sm font-semibold text-[var(--foreground)]">
                                  Fecha / Hora
                                </th>
                                <th className="text-left px-4 py-3 text-sm font-semibold text-[var(--foreground)]">
                                  Evento
                                </th>
                                <th className="text-left px-4 py-3 text-sm font-semibold text-[var(--foreground)]">
                                  Detalle
                                </th>
                              </tr>
                            </thead>
                            <tbody>
                              {filteredLogs.map((log) => {
                                const isCheckOut = log.event_type === 'CHECK_OUT';
                                const isJustified = log.event_type === 'JUSTIFIED_ABSENCE';
                                return (
                                  <tr
                                    key={log.id}
                                    className="border-b border-[var(--border)] hover:bg-[var(--secondary)] transition-colors"
                                  >
                                    <td className="px-4 py-3">
                                      <div className="flex items-center gap-3">
                                        <div className="w-8 h-8 rounded-full bg-[var(--secondary)] border border-[var(--border)] flex items-center justify-center text-[var(--foreground)] font-semibold text-xs shrink-0">
                                          {(log.user_name || '?').charAt(0).toUpperCase()}
                                        </div>
                                        <div>
                                          <span className="text-[var(--foreground)] font-medium">
                                            {log.user_name || 'Desconocido'}
                                          </span>
                                          {log.reason && (
                                            <p className="text-xs text-[var(--foreground-secondary)] mt-0.5 max-w-xs truncate" title={log.reason}>
                                              {log.reason}
                                            </p>
                                          )}
                                        </div>
                                      </div>
                                    </td>
                                    <td className="px-4 py-3 text-sm text-[var(--foreground-secondary)]">
                                      {log.department_name || 'Sin asignar'}
                                    </td>
                                    <td className="font-mono-num px-4 py-3 text-sm text-[var(--foreground)]">
                                      {new Date(log.timestamp).toLocaleDateString('es-ES')} ·{' '}
                                      {new Date(log.timestamp).toLocaleTimeString('es-ES', {
                                        hour: '2-digit',
                                        minute: '2-digit',
                                        second: '2-digit',
                                      })}
                                    </td>
                                    <td className="px-4 py-3">
                                      <div className="flex items-center gap-1.5 flex-wrap">
                                        <span
                                          className={`inline-flex px-2.5 py-1 rounded-lg text-xs font-semibold border ${
                                            isJustified
                                              ? 'bg-[var(--warning-bg)] border-[var(--warning-border)] text-[var(--warning)]'
                                              : isCheckOut
                                                ? 'bg-[var(--secondary)] border-[var(--border)] text-[var(--foreground-secondary)]'
                                                : 'bg-[var(--success-bg)] border-[var(--success-border)] text-[var(--success)]'
                                          }`}
                                        >
                                          {isJustified ? 'Ausencia' : isCheckOut ? 'Salida' : 'Entrada'}
                                        </span>
                                        {log.is_manual && (
                                          <span className="inline-flex px-2 py-0.5 rounded-md text-[11px] font-medium bg-[var(--secondary)] border border-[var(--border)] text-[var(--foreground-secondary)]">
                                            Manual
                                          </span>
                                        )}
                                      </div>
                                    </td>
                                    <td className="px-4 py-3">{renderPunctualityBadge(log)}</td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>

                        {/* Mobile Card View */}
                        <div className="lg:hidden space-y-3">
                          {filteredLogs.map((log) => {
                            const isCheckOut = log.event_type === 'CHECK_OUT';
                            const isJustified = log.event_type === 'JUSTIFIED_ABSENCE';
                            return (
                              <div
                                key={log.id}
                                className="p-4 bg-[var(--secondary)] rounded-xl border border-[var(--border)] space-y-2.5"
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <div className="flex items-center gap-3 min-w-0">
                                    <div className="w-10 h-10 rounded-full bg-[var(--card)] border border-[var(--border)] flex items-center justify-center text-[var(--foreground)] font-semibold text-sm shrink-0">
                                      {(log.user_name || '?').charAt(0).toUpperCase()}
                                    </div>
                                    <div className="min-w-0">
                                      <p className="font-semibold text-[var(--foreground)] truncate">
                                        {log.user_name || 'Desconocido'}
                                      </p>
                                      <p className="text-xs text-[var(--foreground-secondary)] truncate">
                                        {log.department_name || 'Sin asignar'} ·{' '}
                                        {isJustified ? 'Ausencia' : isCheckOut ? 'Salida' : 'Entrada'}
                                        {log.is_manual ? ' · Manual' : ''}
                                      </p>
                                    </div>
                                  </div>
                                  {renderPunctualityBadge(log)}
                                </div>
                                {log.reason && (
                                  <p className="text-xs text-[var(--foreground-secondary)] bg-[var(--card)] border border-[var(--border)] rounded-lg px-2.5 py-1.5">
                                    {log.reason}
                                  </p>
                                )}
                                <div className="flex justify-between text-xs font-mono-num text-[var(--foreground-secondary)]">
                                  <span>{new Date(log.timestamp).toLocaleDateString('es-ES')}</span>
                                  <span className="text-[var(--foreground)] font-medium">
                                    {new Date(log.timestamp).toLocaleTimeString('es-ES', {
                                      hour: '2-digit',
                                      minute: '2-digit',
                                    })}
                                  </span>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </>
                    )}
                  </div>
                </div>

                <ManualAttendanceModal
                  open={manualModalOpen}
                  onClose={() => setManualModalOpen(false)}
                  onSuccess={loadLogs}
                />
              </div>
            )}

            {activeTab === 'settings' && <SettingsPanel key={`set-${demoVersion}`} />}
          </div>
        </div>
      </main>

      {/* Mobile "Más" Bottom Sheet */}
      {mobileMoreOpen && (
        <div
          className="md:hidden fixed inset-0 bg-black/50 backdrop-blur-[2px] z-40 flex items-end"
          onClick={() => setMobileMoreOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Más opciones"
        >
          <div
            ref={mobileSheetRef}
            onClick={(e) => e.stopPropagation()}
            className="w-full bg-[var(--card)] border-t border-[var(--border)] rounded-t-2xl p-4 pb-20 space-y-4 shadow-2xl"
          >
            <div className="w-10 h-1 rounded-full bg-[var(--border)] mx-auto" />

            <div className="grid grid-cols-3 gap-2">
              {mobileSecondaryItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleTabChange(item.id)}
                    className={`btn-press min-h-[64px] flex flex-col items-center justify-center gap-1.5 p-2 rounded-xl border text-xs ${
                      isActive
                        ? 'bg-[var(--primary)] text-[var(--primary-foreground)] border-[var(--primary)] font-semibold'
                        : 'bg-[var(--secondary)] border-[var(--border)] text-[var(--foreground)] font-medium'
                    }`}
                  >
                    <Icon size={20} />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="pt-2 border-t border-[var(--border)] space-y-2">
              <div className="px-3 py-2 rounded-xl bg-[var(--secondary)] border border-[var(--border)] flex items-center justify-between gap-2">
                <span className="text-xs text-[var(--foreground-secondary)]">Sesión</span>
                <span className="text-xs font-medium text-[var(--foreground)] truncate">
                  {user?.email || 'Usuario'}
                </span>
              </div>

              <div className="flex items-center gap-2">
                {isDemo && (
                  <button
                    type="button"
                    onClick={async () => {
                      await handleResetDemo();
                      setMobileMoreOpen(false);
                    }}
                    className="btn-press min-h-[44px] flex-1 px-3 py-2 rounded-xl bg-[var(--secondary)] border border-[var(--border)] text-xs font-semibold text-[var(--foreground)] inline-flex items-center justify-center gap-1.5"
                  >
                    <RotateCcw size={15} />
                    Reiniciar demo
                  </button>
                )}
                <button
                  type="button"
                  onClick={async () => {
                    await signOut();
                    onNavigateToLanding?.();
                  }}
                  className="btn-press min-h-[44px] flex-1 px-3 py-2 rounded-xl bg-[var(--destructive-bg)] border border-[var(--destructive-border)] text-xs font-semibold text-[var(--destructive)] inline-flex items-center justify-center gap-1.5"
                >
                  <LogOut size={15} />
                  Cerrar sesión
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Mobile Bottom Tab Bar (4 primary tabs + "Más" sheet) */}
      <nav
        aria-label="Navegación móvil"
        className="md:hidden fixed bottom-0 left-0 right-0 bg-[var(--card)] border-t border-[var(--border)] safe-area-inset-bottom shadow-lg z-50"
      >
        <div className="flex items-center justify-around px-2 py-1.5">
          {mobileBottomItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id && !mobileMoreOpen;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleTabChange(item.id)}
                className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 flex-1 py-1 rounded-xl transition-colors ${
                  isActive ? 'text-[var(--primary)] font-semibold' : 'text-[var(--foreground-secondary)]'
                }`}
                aria-current={isActive ? 'page' : undefined}
              >
                <Icon size={19} />
                <span className="text-[11px] truncate max-w-full px-1">{item.label}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setMobileMoreOpen((prev) => !prev)}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 flex-1 py-1 rounded-xl transition-colors ${
              mobileMoreOpen || isMoreTabActive
                ? 'text-[var(--primary)] font-semibold'
                : 'text-[var(--foreground-secondary)]'
            }`}
            aria-expanded={mobileMoreOpen}
          >
            <MoreHorizontal size={19} />
            <span className="text-[11px]">Más</span>
          </button>
        </div>
      </nav>
    </div>
  );
}

import { useState, useEffect } from 'react';
import { api } from '../services/api';
import {
  Scan,
  Users,
  FileText,
  Settings,
  Menu,
  X,
  ChevronLeft,
  LogOut,
  CheckCircle2,
  LayoutDashboard,
  Building2,
  Beaker,
  Download,
  Loader2,
  Clock,
} from 'lucide-react';
import { toast } from 'sonner';

import { ThemeToggle } from './ThemeToggle';
import { ScannerView } from './ScannerView';
import { StaffManagement } from './StaffManagement';
import { SettingsPanel } from './SettingsPanel';
import { DashboardHome } from './DashboardHome';
import { DepartmentManagement } from './DepartmentManagement';
import { useAuth } from '../contexts/AuthContext';
import { useOrg } from '../contexts/OrgContext';

interface EnhancedDashboardProps {
  onNavigateToLanding?: () => void;
}

export function EnhancedDashboard({ onNavigateToLanding }: EnhancedDashboardProps) {
  const { user, signOut, isDemo } = useAuth();
  const { organizationName } = useOrg();

  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [logs, setLogs] = useState<any[]>([]);
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [exportingCsv, setExportingCsv] = useState(false);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  useEffect(() => {
    if (activeTab === 'logs') {
      setLoadingLogs(true);
      api
        .getAttendance()
        .then((data) => setLogs(Array.isArray(data) ? data : []))
        .catch((err) => {
          console.error('Failed to fetch logs:', err);
          toast.error('No se pudo cargar el historial de asistencia');
        })
        .finally(() => setLoadingLogs(false));
    }
  }, [activeTab]);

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
    { id: 'scanner', icon: Scan, label: 'Scanner AI', description: 'Control de asistencia' },
    { id: 'staff', icon: Users, label: 'Personal', description: 'Gestión de empleados' },
    { id: 'departments', icon: Building2, label: 'Áreas', description: 'Departamentos de la empresa' },
    { id: 'logs', icon: FileText, label: 'Historial', description: 'Entradas, salidas y reportes' },
    { id: 'settings', icon: Settings, label: 'Ajustes', description: 'Horarios y biometría' },
  ];

  const handleTabChange = (tabId: string) => {
    setActiveTab(tabId);
    setMobileMenuOpen(false);
  };

  const renderPunctualityBadge = (log: any) => {
    if (log.event_type === 'CHECK_OUT') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-slate-100 border border-slate-300 text-slate-700 rounded-lg text-xs font-medium">
          <Clock size={12} />
          {log.worked_hours != null ? `${Number(log.worked_hours).toFixed(2)} h` : 'Salida'}
        </span>
      );
    }
    if (log.punctuality_status === 'LATE') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-amber-100 border border-amber-300 text-amber-700 rounded-lg text-xs font-medium">
          Tardanza (+{log.late_minutes || 0}m)
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-green-100 border border-green-300 text-green-700 rounded-lg text-xs font-medium">
        <CheckCircle2 size={12} />A tiempo
      </span>
    );
  };

  return (
    <div className="h-screen flex flex-col md:flex-row bg-[var(--background-secondary)] transition-colors duration-300">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden md:flex flex-col bg-[var(--card)] border-r border-[var(--border)] transition-all duration-300 ${
          sidebarOpen ? 'w-64 lg:w-72' : 'w-20'
        }`}
      >
        {/* Sidebar Header */}
        <div className="h-20 flex items-center justify-between px-6 border-b border-[var(--border)]">
          {sidebarOpen && (
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-[var(--primary)] flex items-center justify-center shadow-lg shadow-[var(--primary)]/20 flex-shrink-0">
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
              <div className="min-w-0">
                <span className="text-lg font-semibold text-[var(--foreground)] block truncate">Atempo</span>
                <span className="text-xs text-[var(--foreground-secondary)] block truncate">
                  {organizationName}
                </span>
              </div>
            </div>
          )}
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="text-[var(--foreground-secondary)] hover:text-[var(--foreground)] transition-colors p-2 rounded-lg hover:bg-[var(--secondary)]"
          >
            {sidebarOpen ? <ChevronLeft size={20} /> : <Menu size={20} />}
          </button>
        </div>

        {/* Sidebar Menu */}
        <nav className="flex-1 p-4 space-y-2">
          {menuItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleTabChange(item.id)}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all ${
                  isActive
                    ? 'bg-[var(--primary)] text-white shadow-lg shadow-[var(--primary)]/20'
                    : 'text-[var(--foreground-secondary)] hover:bg-[var(--secondary)] hover:text-[var(--foreground)]'
                }`}
                title={!sidebarOpen ? item.label : ''}
              >
                <Icon size={20} />
                {sidebarOpen && (
                  <div className="flex-1 text-left">
                    <span className="font-medium block">{item.label}</span>
                    <span
                      className={`text-xs ${isActive ? 'text-white/80' : 'text-[var(--foreground-secondary)]'}`}
                    >
                      {item.description}
                    </span>
                  </div>
                )}
              </button>
            );
          })}
        </nav>

        {/* Sidebar Footer */}
        <div className="p-4 border-t border-[var(--border)] space-y-2">
          {sidebarOpen && (
            <>
              <div className="px-4 py-3 bg-[var(--secondary)] rounded-xl">
                <p className="text-xs text-[var(--foreground-secondary)] mb-1">Sesión iniciada como</p>
                <p className="font-medium text-[var(--foreground)] text-sm truncate">
                  {user?.email || 'Usuario'}
                </p>
              </div>
              <button
                onClick={async () => {
                  await signOut();
                  onNavigateToLanding?.();
                }}
                className="w-full px-4 py-3 text-[var(--foreground-secondary)] hover:text-[var(--foreground)] hover:bg-[var(--secondary)] rounded-xl transition-all text-left flex items-center gap-3"
              >
                <LogOut size={18} />
                <span>Cerrar sesión</span>
              </button>
            </>
          )}
        </div>
      </aside>

      {/* Mobile Header */}
      <div className="md:hidden bg-[var(--card)] border-b border-[var(--border)] h-16 flex items-center justify-between px-4">
        <div className="flex items-center gap-2">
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
          <span className="font-semibold text-[var(--foreground)]">Atempo</span>
        </div>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <button onClick={() => setMobileMenuOpen(!mobileMenuOpen)} className="text-[var(--foreground)] p-2">
            {mobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
          </button>
        </div>
      </div>

      {/* Mobile Menu Overlay */}
      {mobileMenuOpen && (
        <div className="md:hidden fixed inset-0 bg-black/50 z-40" onClick={() => setMobileMenuOpen(false)}>
          <div
            className="bg-[var(--card)] w-80 h-full p-4 space-y-2 shadow-2xl relative"
            onClick={(e) => e.stopPropagation()}
          >
            {menuItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => handleTabChange(item.id)}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all ${
                    isActive
                      ? 'bg-[var(--primary)] text-white shadow-lg shadow-[var(--primary)]/20'
                      : 'text-[var(--foreground-secondary)] hover:bg-[var(--secondary)] hover:text-[var(--foreground)]'
                  }`}
                >
                  <Icon size={20} />
                  <div className="flex-1 text-left">
                    <span className="font-medium block">{item.label}</span>
                    <span
                      className={`text-xs ${isActive ? 'text-white/80' : 'text-[var(--foreground-secondary)]'}`}
                    >
                      {item.description}
                    </span>
                  </div>
                </button>
              );
            })}
            <div className="absolute bottom-4 left-4 right-4">
              <button
                onClick={async () => {
                  await signOut();
                  onNavigateToLanding?.();
                }}
                className="flex items-center gap-3 w-full px-4 py-3 text-[var(--foreground-secondary)] hover:bg-[var(--secondary)] rounded-xl transition-colors"
              >
                <LogOut size={20} />
                <span className="font-medium">Cerrar Sesión</span>
              </button>
            </div>
          </div>
        </div>
      )}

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
          <div className="hidden md:flex items-center gap-4">
            {isDemo && (
              <div className="flex items-center gap-2 px-3 py-1 bg-amber-500/10 border border-amber-500/20 text-amber-500 rounded-full text-xs font-bold animate-pulse">
                <Beaker size={14} />
                MODO DEMO ACTIVO
              </div>
            )}
            <ThemeToggle />
          </div>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-auto p-4 sm:p-6 pb-24 md:pb-6">
          <div className="max-w-7xl mx-auto">
            {activeTab === 'dashboard' && (
              <DashboardHome onViewAllLogs={() => setActiveTab('logs')} />
            )}
            {activeTab === 'scanner' && <ScannerView />}
            {activeTab === 'staff' && <StaffManagement />}
            {activeTab === 'departments' && <DepartmentManagement />}

            {activeTab === 'logs' && (
              <div className="space-y-6">
                <div className="bg-[var(--card)] rounded-xl p-6 border border-[var(--border)] shadow-sm">
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between mb-6 gap-4">
                    <div>
                      <h2 className="text-2xl font-semibold text-[var(--foreground)]">
                        Registro de Asistencia
                      </h2>
                      <p className="text-[var(--foreground-secondary)] mt-1">
                        Historial de entradas, salidas, tardanzas y horas trabajadas
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                      <input
                        type="date"
                        value={startDate}
                        onChange={(e) => setStartDate(e.target.value)}
                        className="px-3 py-2 bg-[var(--secondary)] border border-[var(--border)] rounded-lg text-sm text-[var(--foreground)]"
                        aria-label="Fecha inicial"
                      />
                      <input
                        type="date"
                        value={endDate}
                        onChange={(e) => setEndDate(e.target.value)}
                        className="px-3 py-2 bg-[var(--secondary)] border border-[var(--border)] rounded-lg text-sm text-[var(--foreground)]"
                        aria-label="Fecha final"
                      />
                      <button
                        onClick={handleExportCsv}
                        disabled={exportingCsv}
                        className="px-4 py-2 bg-[var(--primary)] text-white rounded-lg hover:bg-[var(--primary-hover)] transition-colors text-sm font-medium inline-flex items-center gap-2 disabled:opacity-50"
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
                      <div className="flex justify-center py-12">
                        <Loader2 className="h-8 w-8 animate-spin text-[var(--primary)]" />
                      </div>
                    ) : logs.length === 0 ? (
                      <div className="text-center py-12 text-[var(--foreground-secondary)]">
                        <FileText size={32} className="mx-auto mb-3 opacity-50" />
                        <p>Sin registros de asistencia</p>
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
                              {logs.map((log) => {
                                const isCheckOut = log.event_type === 'CHECK_OUT';
                                return (
                                  <tr
                                    key={log.id}
                                    className="border-b border-[var(--border)] hover:bg-[var(--secondary)] transition-colors"
                                  >
                                    <td className="px-4 py-3">
                                      <div className="flex items-center gap-3">
                                        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[var(--primary)] to-blue-600 flex items-center justify-center text-white font-semibold text-xs">
                                          {(log.user_name || '?').charAt(0).toUpperCase()}
                                        </div>
                                        <span className="text-[var(--foreground)] font-medium">
                                          {log.user_name || 'Desconocido'}
                                        </span>
                                      </div>
                                    </td>
                                    <td className="px-4 py-3 text-sm text-[var(--foreground-secondary)]">
                                      {log.department_name || 'Sin asignar'}
                                    </td>
                                    <td className="px-4 py-3 text-sm text-[var(--foreground)]">
                                      {new Date(log.timestamp).toLocaleDateString('es-ES')} ·{' '}
                                      {new Date(log.timestamp).toLocaleTimeString('es-ES', {
                                        hour: '2-digit',
                                        minute: '2-digit',
                                        second: '2-digit',
                                      })}
                                    </td>
                                    <td className="px-4 py-3">
                                      <span
                                        className={`inline-flex px-2.5 py-1 rounded-lg text-xs font-semibold ${
                                          isCheckOut
                                            ? 'bg-blue-100 text-blue-700'
                                            : 'bg-emerald-100 text-emerald-700'
                                        }`}
                                      >
                                        {isCheckOut ? 'Salida' : 'Entrada'}
                                      </span>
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
                          {logs.map((log) => {
                            const isCheckOut = log.event_type === 'CHECK_OUT';
                            return (
                              <div
                                key={log.id}
                                className="p-4 bg-[var(--secondary)] rounded-lg border border-[var(--border)]"
                              >
                                <div className="flex items-start justify-between mb-3">
                                  <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[var(--primary)] to-blue-600 flex items-center justify-center text-white font-semibold">
                                      {(log.user_name || '?').charAt(0).toUpperCase()}
                                    </div>
                                    <div>
                                      <p className="font-semibold text-[var(--foreground)]">
                                        {log.user_name || 'Desconocido'}
                                      </p>
                                      <p className="text-xs text-[var(--foreground-secondary)]">
                                        {log.department_name || 'Sin asignar'} ·{' '}
                                        {isCheckOut ? 'Salida' : 'Entrada'}
                                      </p>
                                    </div>
                                  </div>
                                  {renderPunctualityBadge(log)}
                                </div>
                                <div className="flex justify-between text-sm">
                                  <span className="text-[var(--foreground-secondary)]">
                                    {new Date(log.timestamp).toLocaleDateString('es-ES')}
                                  </span>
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
              </div>
            )}

            {activeTab === 'settings' && <SettingsPanel />}
          </div>
        </div>
      </main>

      {/* Mobile Bottom Tab Bar */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 bg-[var(--card)] border-t border-[var(--border)] safe-area-inset-bottom shadow-2xl z-50">
        <div className="flex items-center justify-around px-1 py-2">
          {menuItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleTabChange(item.id)}
                className={`flex flex-col items-center gap-1 flex-1 py-1 rounded-xl transition-colors ${
                  isActive ? 'text-[var(--primary)]' : 'text-[var(--foreground-secondary)]'
                }`}
              >
                <Icon size={18} className="sm:w-5 sm:h-5" />
                <span className="text-[10px] font-medium truncate w-full px-1 text-center">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

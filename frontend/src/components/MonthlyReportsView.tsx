import { useCallback, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import {
  AlertTriangle,
  CalendarDays,
  Clock,
  FileSpreadsheet,
  FileText,
  Loader2,
  RefreshCw,
  UserCheck,
} from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../services/api';
import { Skeleton } from './ui/skeleton';

interface MonthlyEmployeeRow {
  user_id: string;
  name: string;
  employee_id?: string | null;
  department: string;
  days_worked: number;
  total_hours: number;
  late_count: number;
  early_exit_count: number;
  justified_absences: number;
  absences: number;
  incomplete_days: number;
  presentism_pct: number;
}

interface MonthlyReportData {
  year: number;
  month: number;
  working_days_in_period: number;
  employees: MonthlyEmployeeRow[];
}

const MONTHS = [
  { value: 1, label: 'Enero' },
  { value: 2, label: 'Febrero' },
  { value: 3, label: 'Marzo' },
  { value: 4, label: 'Abril' },
  { value: 5, label: 'Mayo' },
  { value: 6, label: 'Junio' },
  { value: 7, label: 'Julio' },
  { value: 8, label: 'Agosto' },
  { value: 9, label: 'Septiembre' },
  { value: 10, label: 'Octubre' },
  { value: 11, label: 'Noviembre' },
  { value: 12, label: 'Diciembre' },
];

export function MonthlyReportsView() {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [selectedUserId, setSelectedUserId] = useState('');
  const [users, setUsers] = useState<{ id: string; name: string }[]>([]);
  const [report, setReport] = useState<MonthlyReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState<'xlsx' | 'pdf' | null>(null);
  const kpiGridRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    api
      .getUsers()
      .then((data) => setUsers(Array.isArray(data) ? data : []))
      .catch(() => {});
  }, []);

  const loadReport = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await api.getMonthlyReport(year, month, selectedUserId || undefined);
      setReport(data);
    } catch (err) {
      console.error('Error loading monthly report:', err);
      setError('No se pudo cargar el reporte mensual. Intenta nuevamente.');
      toast.error('No se pudo cargar el reporte mensual');
    } finally {
      setLoading(false);
    }
  }, [year, month, selectedUserId]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  useEffect(() => {
    if (loading || !kpiGridRef.current) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const cards = kpiGridRef.current.querySelectorAll('.kpi-card');
    gsap.fromTo(
      cards,
      { opacity: 0, y: 10 },
      { opacity: 1, y: 0, duration: 0.25, stagger: 0.04, ease: 'power2.out' }
    );
  }, [loading, report]);

  const handleExport = async (format: 'xlsx' | 'pdf') => {
    try {
      setExporting(format);
      await api.exportMonthlyReport(format, year, month, selectedUserId || undefined);
      toast.success(`Reporte ${format.toUpperCase()} descargado`);
    } catch {
      toast.error(`Error al exportar ${format.toUpperCase()}`);
    } finally {
      setExporting(null);
    }
  };

  const rows = report?.employees ?? [];
  const totalHours = rows.reduce((sum, r) => sum + r.total_hours, 0);
  const totalLates = rows.reduce((sum, r) => sum + r.late_count, 0);
  const totalEarlyExits = rows.reduce((sum, r) => sum + r.early_exit_count, 0);
  const totalAbsences = rows.reduce((sum, r) => sum + r.absences, 0);
  const totalIncomplete = rows.reduce((sum, r) => sum + r.incomplete_days, 0);
  const avgPresentism =
    rows.length > 0
      ? (rows.reduce((sum, r) => sum + r.presentism_pct, 0) / rows.length).toFixed(1)
      : '0.0';

  return (
    <div className="space-y-6">
      <div className="bg-[var(--card)] rounded-2xl p-4 sm:p-6 border border-[var(--border)] shadow-sm">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 mb-6">
          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={month}
              onChange={(e) => setMonth(Number(e.target.value))}
              aria-label="Mes"
              className="min-h-[44px] px-3 py-2 bg-[var(--secondary)] border border-[var(--border)] rounded-[10px] text-sm text-[var(--foreground)]"
            >
              {MONTHS.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>

            <select
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
              aria-label="Año"
              className="font-mono-num min-h-[44px] px-3 py-2 bg-[var(--secondary)] border border-[var(--border)] rounded-[10px] text-sm text-[var(--foreground)]"
            >
              {[now.getFullYear() - 1, now.getFullYear(), now.getFullYear() + 1].map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>

            <select
              value={selectedUserId}
              onChange={(e) => setSelectedUserId(e.target.value)}
              aria-label="Filtrar por empleado"
              className="min-h-[44px] px-3 py-2 bg-[var(--secondary)] border border-[var(--border)] rounded-[10px] text-sm text-[var(--foreground)] max-w-[220px]"
            >
              <option value="">Todos los empleados</option>
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => handleExport('xlsx')}
              disabled={exporting !== null || loading}
              className="btn-press min-h-[44px] px-4 py-2 bg-[var(--primary)] text-[var(--primary-foreground)] rounded-[10px] hover:bg-[var(--primary-hover)] text-sm font-semibold inline-flex items-center gap-2 disabled:opacity-50"
            >
              {exporting === 'xlsx' ? (
                <Loader2 size={16} className="animate-spin" />
              ) : (
                <FileSpreadsheet size={16} />
              )}
              Excel
            </button>

            <button
              type="button"
              onClick={() => handleExport('pdf')}
              disabled={exporting !== null || loading}
              className="btn-press min-h-[44px] px-4 py-2 bg-[var(--card)] border border-[var(--border)] text-[var(--foreground)] rounded-[10px] hover:bg-[var(--secondary)] text-sm font-semibold inline-flex items-center gap-2 disabled:opacity-50"
            >
              {exporting === 'pdf' ? (
                <Loader2 size={16} className="animate-spin" />
              ) : (
                <FileText size={16} />
              )}
              PDF
            </button>
          </div>
        </div>

        {loading ? (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {[1, 2, 3].map((i) => (
                <div key={i} className="p-4 rounded-xl border border-[var(--border)] bg-[var(--background)] space-y-3">
                  <Skeleton className="h-3.5 w-36" />
                  <Skeleton className="h-8 w-24" />
                  <Skeleton className="h-3 w-40" />
                </div>
              ))}
            </div>
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-14 w-full rounded-xl" />
              ))}
            </div>
          </div>
        ) : error ? (
          <div className="rounded-xl border border-[var(--destructive-border)] bg-[var(--destructive-bg)] p-6 text-center space-y-3">
            <p className="text-sm font-medium text-[var(--destructive)]">{error}</p>
            <button
              type="button"
              onClick={loadReport}
              className="btn-press min-h-[44px] px-4 py-2 rounded-[10px] bg-[var(--card)] border border-[var(--border)] text-sm font-semibold text-[var(--foreground)] hover:bg-[var(--secondary)] inline-flex items-center gap-2"
            >
              <RefreshCw size={15} />
              Reintentar
            </button>
          </div>
        ) : (
          <>
            <div ref={kpiGridRef} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
              <div className="kpi-card p-4 rounded-xl border border-[var(--border)] bg-[var(--background)]">
                <div className="flex items-center justify-between text-xs font-medium text-[var(--foreground-secondary)]">
                  <span>Horas trabajadas del período</span>
                  <Clock size={15} className="text-[var(--primary)]" />
                </div>
                <p className="font-mono-num text-2xl font-semibold text-[var(--foreground)] mt-2">
                  {totalHours.toFixed(2)} h
                </p>
                <p className="text-xs text-[var(--foreground-secondary)] mt-1">
                  {report?.working_days_in_period ?? 0} días hábiles evaluados
                </p>
              </div>

              <div className="kpi-card p-4 rounded-xl border border-[var(--border)] bg-[var(--background)]">
                <div className="flex items-center justify-between text-xs font-medium text-[var(--foreground-secondary)]">
                  <span>Llegadas tarde / Salidas anticipadas</span>
                  <AlertTriangle size={15} className="text-[var(--warning)]" />
                </div>
                <p className="font-mono-num text-2xl font-semibold text-[var(--foreground)] mt-2">
                  {totalLates} / {totalEarlyExits}
                </p>
                <p className="text-xs text-[var(--foreground-secondary)] mt-1">
                  {totalIncomplete} día(s) sin salida registrada
                </p>
              </div>

              <div className="kpi-card p-4 rounded-xl border border-[var(--border)] bg-[var(--background)]">
                <div className="flex items-center justify-between text-xs font-medium text-[var(--foreground-secondary)]">
                  <span>Presentismo promedio</span>
                  <UserCheck size={15} className="text-[var(--success)]" />
                </div>
                <p className="font-mono-num text-2xl font-semibold text-[var(--foreground)] mt-2">
                  {avgPresentism}%
                </p>
                <div className="w-full h-2 rounded-full bg-[var(--secondary)] mt-2 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[var(--success)] transition-all duration-300"
                    style={{ width: `${Math.min(100, Number(avgPresentism))}%` }}
                  />
                </div>
                <p className="text-xs text-[var(--foreground-secondary)] mt-1">
                  {totalAbsences} falta(s) injustificada(s) en el período
                </p>
              </div>
            </div>

            {rows.length === 0 ? (
              <div className="text-center py-12 text-[var(--foreground-secondary)]">
                <CalendarDays size={32} className="mx-auto mb-3 opacity-50" />
                <p>No hay empleados registrados para este período</p>
              </div>
            ) : (
              <>
                {/* Desktop Table View */}
                <div className="hidden lg:block overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b border-[var(--border)] bg-[var(--secondary)]">
                        <th className="text-left px-4 py-3 text-xs font-semibold text-[var(--foreground)] uppercase tracking-wider">
                          Empleado
                        </th>
                        <th className="text-left px-4 py-3 text-xs font-semibold text-[var(--foreground)] uppercase tracking-wider">
                          Área
                        </th>
                        <th className="text-right px-4 py-3 text-xs font-semibold text-[var(--foreground)] uppercase tracking-wider">
                          Días
                        </th>
                        <th className="text-right px-4 py-3 text-xs font-semibold text-[var(--foreground)] uppercase tracking-wider">
                          Horas
                        </th>
                        <th className="text-right px-4 py-3 text-xs font-semibold text-[var(--foreground)] uppercase tracking-wider">
                          Tardes
                        </th>
                        <th className="text-right px-4 py-3 text-xs font-semibold text-[var(--foreground)] uppercase tracking-wider">
                          Sal. Ant.
                        </th>
                        <th className="text-right px-4 py-3 text-xs font-semibold text-[var(--foreground)] uppercase tracking-wider">
                          Faltas
                        </th>
                        <th className="text-right px-4 py-3 text-xs font-semibold text-[var(--foreground)] uppercase tracking-wider">
                          A revisar
                        </th>
                        <th className="text-right px-4 py-3 text-xs font-semibold text-[var(--foreground)] uppercase tracking-wider">
                          Presentismo
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((row) => (
                        <tr
                          key={row.user_id}
                          className="border-b border-[var(--border)] hover:bg-[var(--secondary)] transition-colors"
                        >
                          <td className="px-4 py-3 font-medium text-[var(--foreground)]">{row.name}</td>
                          <td className="px-4 py-3 text-sm text-[var(--foreground-secondary)]">
                            {row.department}
                          </td>
                          <td className="font-mono-num px-4 py-3 text-right text-sm text-[var(--foreground)]">
                            {row.days_worked}
                          </td>
                          <td className="font-mono-num px-4 py-3 text-right text-sm text-[var(--foreground)]">
                            {row.total_hours.toFixed(2)} h
                          </td>
                          <td className="font-mono-num px-4 py-3 text-right text-sm text-[var(--warning)]">
                            {row.late_count}
                          </td>
                          <td className="font-mono-num px-4 py-3 text-right text-sm text-[var(--foreground-secondary)]">
                            {row.early_exit_count}
                          </td>
                          <td className="font-mono-num px-4 py-3 text-right text-sm text-[var(--destructive)]">
                            {row.absences}
                          </td>
                          <td className="font-mono-num px-4 py-3 text-right text-sm text-[var(--foreground-secondary)]">
                            {row.incomplete_days}
                          </td>
                          <td className="font-mono-num px-4 py-3 text-right text-sm font-semibold text-[var(--success)]">
                            {row.presentism_pct.toFixed(1)}%
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Card View (no horizontal overflow on 390px) */}
                <div className="lg:hidden space-y-3">
                  {rows.map((row) => (
                    <div
                      key={row.user_id}
                      className="p-4 rounded-xl bg-[var(--secondary)] border border-[var(--border)] space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-semibold text-[var(--foreground)] truncate">{row.name}</p>
                          <p className="text-xs text-[var(--foreground-secondary)] truncate">{row.department}</p>
                        </div>
                        <span className="font-mono-num px-2.5 py-1 rounded-lg text-xs font-semibold bg-[var(--success-bg)] border border-[var(--success-border)] text-[var(--success)] shrink-0">
                          {row.presentism_pct.toFixed(1)}%
                        </span>
                      </div>
                      <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[var(--border)] text-center">
                        <div className="bg-[var(--card)] rounded-lg p-2 border border-[var(--border)]">
                          <p className="text-[11px] text-[var(--foreground-secondary)]">Horas</p>
                          <p className="font-mono-num text-sm font-semibold text-[var(--foreground)]">
                            {row.total_hours.toFixed(1)}h
                          </p>
                        </div>
                        <div className="bg-[var(--card)] rounded-lg p-2 border border-[var(--border)]">
                          <p className="text-[11px] text-[var(--foreground-secondary)]">Tardes / Ant.</p>
                          <p className="font-mono-num text-sm font-semibold text-[var(--warning)]">
                            {row.late_count} / {row.early_exit_count}
                          </p>
                        </div>
                        <div className="bg-[var(--card)] rounded-lg p-2 border border-[var(--border)]">
                          <p className="text-[11px] text-[var(--foreground-secondary)]">Faltas / Rev.</p>
                          <p className="font-mono-num text-sm font-semibold text-[var(--destructive)]">
                            {row.absences} / {row.incomplete_days}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}

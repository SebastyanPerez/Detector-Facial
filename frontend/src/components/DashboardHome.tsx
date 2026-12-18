import { useState, useEffect, useCallback } from 'react';
import { Users, UserCheck, Building2, Clock, TrendingUp, AlertTriangle, RefreshCw } from 'lucide-react';
import { Skeleton } from './ui/skeleton';
import {
    BarChart,
    Bar,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    ResponsiveContainer,
    Cell,
    PieChart,
    Pie,
} from 'recharts';
import { api } from '../services/api';
import { useAuth } from '../contexts/AuthContext';

interface DashboardHomeProps {
    onViewAllLogs?: () => void;
    onNavigateTab?: (tab: string) => void;
}

interface SummaryData {
    total_employees: number;
    attendance_today: number;
    on_time_today: number;
    late_today: number;
    early_exits_today?: number;
    incomplete_days_count?: number;
    active_departments: number;
    weekly_attendance: { date: string; day: string; count: number }[];
    department_distribution: { name: string; value: number }[];
    recent_activity: {
        id: number;
        user_name: string;
        department: string;
        timestamp: string;
        event_type: string;
        punctuality_status?: string | null;
        late_minutes: number;
        worked_hours?: number | null;
    }[];
}

const PIE_COLORS = ['#EA580C', '#059669', '#CA8A04', '#57534E', '#78716C', '#A8A29E'];

export function DashboardHome({ onViewAllLogs, onNavigateTab }: DashboardHomeProps) {
    const { user, isDemo } = useAuth();
    const [summary, setSummary] = useState<SummaryData | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const loadSummary = useCallback(async () => {
        try {
            setLoading(true);
            setError(null);
            const data = await api.getDashboardSummary();
            setSummary(data);
        } catch (err) {
            console.error('Error loading dashboard summary:', err);
            setError('No se pudieron cargar las métricas del dashboard.');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadSummary();
    }, [user, isDemo, loadSummary]);

    if (loading) {
        return (
            <div className="space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {[1, 2, 3, 4].map((i) => (
                        <div key={i} className="bg-[var(--card)] p-5 rounded-2xl border border-[var(--border)] space-y-3">
                            <div className="flex items-start justify-between">
                                <div className="space-y-2">
                                    <Skeleton className="h-3.5 w-24" />
                                    <Skeleton className="h-8 w-16" />
                                </div>
                                <Skeleton className="h-10 w-10 rounded-[10px]" />
                            </div>
                            <Skeleton className="h-3 w-36" />
                        </div>
                    ))}
                </div>
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    <Skeleton className="lg:col-span-2 h-[360px] rounded-2xl" />
                    <Skeleton className="h-[360px] rounded-2xl" />
                </div>
            </div>
        );
    }

    if (error) {
        return (
            <div className="bg-[var(--destructive-bg)] border border-[var(--destructive-border)] rounded-2xl p-8 text-center space-y-3">
                <p className="text-sm font-medium text-[var(--destructive)]">{error}</p>
                <button
                    type="button"
                    onClick={loadSummary}
                    className="btn-press min-h-[44px] px-4 py-2 rounded-[10px] bg-[var(--card)] border border-[var(--border)] text-sm font-semibold text-[var(--foreground)] hover:bg-[var(--secondary)] inline-flex items-center gap-2"
                >
                    <RefreshCw size={15} />
                    Reintentar
                </button>
            </div>
        );
    }

    const totalEmployees = summary?.total_employees ?? 0;
    const attendanceToday = summary?.attendance_today ?? 0;
    const onTimeToday = summary?.on_time_today ?? 0;
    const lateToday = summary?.late_today ?? 0;
    const earlyExitsToday = summary?.early_exits_today ?? 0;
    const incompleteDaysCount = summary?.incomplete_days_count ?? 0;
    const activeDepartments = summary?.active_departments ?? 0;
    const attendancePct =
        totalEmployees > 0 ? Math.round((attendanceToday / totalEmployees) * 100) : 0;

    const weeklyAttendance = summary?.weekly_attendance ?? [];
    const distributionData = (summary?.department_distribution ?? []).map((item, idx) => ({
        ...item,
        color: PIE_COLORS[idx % PIE_COLORS.length],
    }));
    const recentActivity = summary?.recent_activity ?? [];

    return (
        <div className="space-y-6">
            {/* Summary Cards Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <SummaryCard
                    title="Total Personal"
                    value={totalEmployees}
                    icon={Users}
                    trend="Empleados activos"
                    tone="neutral"
                    onClick={() => onNavigateTab?.('staff')}
                />
                <SummaryCard
                    title="Asistencias Hoy"
                    value={attendanceToday}
                    icon={UserCheck}
                    trend={`${attendancePct}% del total (${onTimeToday} puntuales)`}
                    tone="success"
                    onClick={() => onNavigateTab?.('logs')}
                />
                <SummaryCard
                    title="Tardanzas Hoy"
                    value={lateToday}
                    icon={AlertTriangle}
                    trend={
                        incompleteDaysCount > 0
                            ? `${incompleteDaysCount} día(s) por revisar · ${earlyExitsToday} salida(s) ant.`
                            : lateToday > 0
                              ? 'Revisar puntualidad'
                              : 'Sin tardanzas hoy'
                    }
                    tone={lateToday > 0 || incompleteDaysCount > 0 ? 'warning' : 'neutral'}
                    onClick={() => onNavigateTab?.('reports')}
                />
                <SummaryCard
                    title="Áreas Activas"
                    value={activeDepartments}
                    icon={Building2}
                    trend="Departamentos"
                    tone="neutral"
                    onClick={() => onNavigateTab?.('departments')}
                />
            </div>

            {/* Bento Grid Layout */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Main Chart - Weekly Activity */}
                <div className="lg:col-span-2 bg-[var(--card)] rounded-2xl p-6 border border-[var(--border)] shadow-sm">
                    <div className="flex items-center justify-between mb-6">
                        <div>
                            <h3 className="text-lg font-semibold text-[var(--foreground)]">Asistencia Semanal</h3>
                            <p className="text-sm text-[var(--foreground-secondary)]">
                                Empleados únicos con entrada registrada en los últimos 7 días
                            </p>
                        </div>
                        <div className="p-2 bg-[var(--secondary)] rounded-lg text-[var(--primary)]">
                            <TrendingUp size={20} />
                        </div>
                    </div>
                    <div className="h-[300px] w-full">
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={weeklyAttendance}>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
                                <XAxis
                                    dataKey="day"
                                    axisLine={false}
                                    tickLine={false}
                                    tick={{ fill: 'var(--foreground-secondary)', fontSize: 12 }}
                                />
                                <YAxis
                                    allowDecimals={false}
                                    axisLine={false}
                                    tickLine={false}
                                    tick={{ fill: 'var(--foreground-secondary)', fontSize: 12 }}
                                />
                                <Tooltip
                                    cursor={{ fill: 'var(--secondary)' }}
                                    contentStyle={{
                                        backgroundColor: 'var(--card)',
                                        border: '1px solid var(--border)',
                                        borderRadius: '12px',
                                        color: 'var(--foreground)',
                                    }}
                                />
                                <Bar dataKey="count" fill="var(--primary)" radius={[4, 4, 0, 0]} maxBarSize={36} />
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                </div>

                {/* Distribution Chart */}
                <div className="bg-[var(--card)] rounded-2xl p-6 border border-[var(--border)] shadow-sm">
                    <h3 className="text-lg font-semibold text-[var(--foreground)] mb-1">Distribución</h3>
                    <p className="text-sm text-[var(--foreground-secondary)] mb-6">Personal por departamento</p>
                    {distributionData.length === 0 ? (
                        <div className="h-[240px] flex items-center justify-center text-sm text-[var(--foreground-secondary)]">
                            Sin empleados registrados aún
                        </div>
                    ) : (
                        <>
                            <div className="h-[200px] w-full mb-6">
                                <ResponsiveContainer width="100%" height="100%">
                                    <PieChart>
                                        <Pie
                                            data={distributionData}
                                            cx="50%"
                                            cy="50%"
                                            innerRadius={60}
                                            outerRadius={80}
                                            paddingAngle={5}
                                            dataKey="value"
                                        >
                                            {distributionData.map((entry, index) => (
                                                <Cell key={`cell-${index}`} fill={entry.color} />
                                            ))}
                                        </Pie>
                                        <Tooltip
                                            contentStyle={{
                                                backgroundColor: 'var(--card)',
                                                border: '1px solid var(--border)',
                                                borderRadius: '12px',
                                                color: 'var(--foreground)',
                                            }}
                                            itemStyle={{ color: 'var(--foreground)' }}
                                        />
                                    </PieChart>
                                </ResponsiveContainer>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2.5">
                                {distributionData.map((item) => (
                                    <div key={item.name} className="flex items-center justify-between">
                                        <div className="flex items-center gap-2">
                                            <div
                                                className="w-3 h-3 rounded-full"
                                                style={{ backgroundColor: item.color }}
                                            ></div>
                                            <span className="text-sm text-[var(--foreground-secondary)]">
                                                {item.name}
                                            </span>
                                        </div>
                                        <span className="text-sm font-medium text-[var(--foreground)]">
                                            {item.value}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        </>
                    )}
                </div>

                {/* Live Activity Feed */}
                <div className="lg:col-span-3 bg-[var(--card)] rounded-2xl p-6 border border-[var(--border)] shadow-sm">
                    <div className="flex items-center justify-between mb-6">
                        <div className="flex items-center gap-2">
                            <Clock size={20} className="text-[var(--primary)]" />
                            <h3 className="text-lg font-semibold text-[var(--foreground)]">Actividad Reciente</h3>
                        </div>
                        <button
                            onClick={onViewAllLogs}
                            className="text-sm text-[var(--primary)] font-medium hover:underline"
                        >
                            Ver todo
                        </button>
                    </div>
                    {recentActivity.length === 0 ? (
                        <div className="py-10 text-center text-sm text-[var(--foreground-secondary)]">
                            Sin marcaciones recientes
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                            {recentActivity.slice(0, 8).map((activity) => {
                                const isCheckIn = activity.event_type === 'CHECK_IN';
                                const isJustified = activity.event_type === 'JUSTIFIED_ABSENCE';
                                const isEarlyExit =
                                    activity.event_type === 'CHECK_OUT' &&
                                    activity.punctuality_status === 'EARLY_EXIT';
                                const timeLabel = new Date(activity.timestamp).toLocaleTimeString('es-ES', {
                                    hour: '2-digit',
                                    minute: '2-digit',
                                });
                                return (
                                    <div
                                        key={activity.id}
                                        className="p-4 bg-[var(--secondary)] rounded-xl border border-[var(--border)] group hover:border-[var(--primary)] transition-colors duration-150"
                                    >
                                        <div className="flex items-center gap-3 mb-3">
                                            <div className="w-9 h-9 rounded-full bg-[var(--card)] border border-[var(--border)] flex items-center justify-center text-[var(--foreground)] font-semibold text-xs shrink-0">
                                                {activity.user_name.charAt(0).toUpperCase()}
                                            </div>
                                            <div className="overflow-hidden">
                                                <p className="font-semibold text-[var(--foreground)] text-sm truncate">
                                                    {activity.user_name}
                                                </p>
                                                <p className="text-xs text-[var(--foreground-secondary)] truncate">
                                                    {activity.department}
                                                </p>
                                            </div>
                                        </div>
                                        <div className="flex items-center justify-between gap-2">
                                            <div className="flex items-center gap-1.5 flex-wrap">
                                                <span
                                                    className={`px-2 py-0.5 rounded-md text-[10px] font-semibold uppercase border ${
                                                        isJustified
                                                            ? 'bg-[var(--warning-bg)] border-[var(--warning-border)] text-[var(--warning)]'
                                                            : isCheckIn
                                                              ? 'bg-[var(--success-bg)] border-[var(--success-border)] text-[var(--success)]'
                                                              : 'bg-[var(--card)] border-[var(--border)] text-[var(--foreground-secondary)]'
                                                    }`}
                                                >
                                                    {isJustified ? 'Ausencia' : isCheckIn ? 'Entrada' : 'Salida'}
                                                </span>
                                                {activity.punctuality_status === 'LATE' && (
                                                    <span className="font-mono-num px-2 py-0.5 rounded-md text-[10px] font-semibold border bg-[var(--warning-bg)] border-[var(--warning-border)] text-[var(--warning)]">
                                                        +{activity.late_minutes}m
                                                    </span>
                                                )}
                                                {isEarlyExit && (
                                                    <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold border bg-[var(--warning-bg)] border-[var(--warning-border)] text-[var(--warning)]">
                                                        Anticipada
                                                    </span>
                                                )}
                                                {!isCheckIn && !isJustified && activity.worked_hours != null && (
                                                    <span className="font-mono-num px-2 py-0.5 rounded-md text-[10px] font-medium border bg-[var(--card)] border-[var(--border)] text-[var(--foreground-secondary)]">
                                                        {activity.worked_hours.toFixed(1)}h
                                                    </span>
                                                )}
                                            </div>
                                            <span className="font-mono-num text-xs text-[var(--foreground-secondary)]">
                                                {timeLabel}
                                            </span>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}

function SummaryCard({
    title,
    value,
    icon: Icon,
    trend,
    tone = 'neutral',
    onClick,
}: {
    title: string;
    value: number;
    icon: any;
    trend: string;
    tone?: 'neutral' | 'success' | 'warning';
    onClick?: () => void;
}) {
    const toneClass =
        tone === 'success'
            ? 'text-[var(--success)]'
            : tone === 'warning'
              ? 'text-[var(--warning)]'
              : 'text-[var(--foreground-secondary)]';

    return (
        <button
            type="button"
            onClick={onClick}
            className="btn-press hover-lift text-left w-full bg-[var(--card)] p-5 rounded-2xl border border-[var(--border)] transition-colors duration-150 hover:border-[var(--foreground-secondary)]/40"
        >
            <div className="flex items-start justify-between">
                <div>
                    <p className="text-xs font-medium text-[var(--foreground-secondary)]">{title}</p>
                    <p className="font-mono-num text-3xl font-bold text-[var(--foreground)] mt-1.5">{value}</p>
                </div>
                <div className={`p-2.5 rounded-[10px] bg-[var(--secondary)] border border-[var(--border)] ${toneClass}`}>
                    <Icon size={20} />
                </div>
            </div>

            <div className="mt-3.5 pt-3 border-t border-[var(--border)]">
                <span className={`text-xs font-medium ${toneClass}`}>{trend}</span>
            </div>
        </button>
    );
}

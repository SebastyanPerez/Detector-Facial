import { useState, useEffect } from 'react';
import { Users, UserCheck, Building2, Clock, TrendingUp, AlertTriangle, Loader2 } from 'lucide-react';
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
}

interface SummaryData {
    total_employees: number;
    attendance_today: number;
    on_time_today: number;
    late_today: number;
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

const PIE_COLORS = ['#6366f1', '#8b5cf6', '#3b82f6', '#10b981', '#f59e0b', '#ec4899'];

export function DashboardHome({ onViewAllLogs }: DashboardHomeProps) {
    const { user, isDemo } = useAuth();
    const [summary, setSummary] = useState<SummaryData | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        let active = true;
        const loadSummary = async () => {
            try {
                setLoading(true);
                const data = await api.getDashboardSummary();
                if (active) setSummary(data);
            } catch (error) {
                console.error('Error loading dashboard summary:', error);
            } finally {
                if (active) setLoading(false);
            }
        };
        loadSummary();
        return () => {
            active = false;
        };
    }, [user, isDemo]);

    if (loading) {
        return (
            <div className="flex justify-center items-center h-64">
                <Loader2 className="h-8 w-8 animate-spin text-[var(--primary)]" />
            </div>
        );
    }

    const totalEmployees = summary?.total_employees ?? 0;
    const attendanceToday = summary?.attendance_today ?? 0;
    const onTimeToday = summary?.on_time_today ?? 0;
    const lateToday = summary?.late_today ?? 0;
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
        <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
            {/* Summary Cards Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
                <SummaryCard
                    title="Total Personal"
                    value={totalEmployees}
                    icon={Users}
                    trend="Empleados activos"
                    color="var(--primary)"
                />
                <SummaryCard
                    title="Asistencias Hoy"
                    value={attendanceToday}
                    icon={UserCheck}
                    trend={`${attendancePct}% del total (${onTimeToday} puntuales)`}
                    color="#10b981"
                />
                <SummaryCard
                    title="Tardanzas Hoy"
                    value={lateToday}
                    icon={AlertTriangle}
                    trend={lateToday > 0 ? 'Revisar puntualidad' : 'Sin tardanzas hoy'}
                    color={lateToday > 0 ? '#f59e0b' : '#6b7280'}
                />
                <SummaryCard
                    title="Áreas Activas"
                    value={activeDepartments}
                    icon={Building2}
                    trend="Departamentos"
                    color="#3b82f6"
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
                                <Bar dataKey="count" fill="var(--primary)" radius={[4, 4, 0, 0]} barSize={40} />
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
                                        <Tooltip />
                                    </PieChart>
                                </ResponsiveContainer>
                            </div>
                            <div className="space-y-3">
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
                                const timeLabel = new Date(activity.timestamp).toLocaleTimeString('es-ES', {
                                    hour: '2-digit',
                                    minute: '2-digit',
                                });
                                return (
                                    <div
                                        key={activity.id}
                                        className="p-4 bg-[var(--secondary)] rounded-xl border border-[var(--border)] group hover:border-[var(--primary)] transition-all"
                                    >
                                        <div className="flex items-center gap-3 mb-3">
                                            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[var(--primary)] to-indigo-600 flex items-center justify-center text-white font-bold text-sm">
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
                                                    className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                                                        isCheckIn
                                                            ? 'bg-green-100 text-green-700'
                                                            : 'bg-blue-100 text-blue-700'
                                                    }`}
                                                >
                                                    {isCheckIn ? 'Entrada' : 'Salida'}
                                                </span>
                                                {activity.punctuality_status === 'LATE' && (
                                                    <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-amber-100 text-amber-700">
                                                        +{activity.late_minutes}m
                                                    </span>
                                                )}
                                                {!isCheckIn && activity.worked_hours != null && (
                                                    <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-200 text-slate-700">
                                                        {activity.worked_hours.toFixed(1)}h
                                                    </span>
                                                )}
                                            </div>
                                            <span className="text-xs text-[var(--foreground-secondary)]">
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

function SummaryCard({ title, value, icon: Icon, trend, color }: any) {
    return (
        <div className="bg-[var(--card)] p-5 sm:p-6 rounded-2xl border border-[var(--border)] shadow-sm hover:shadow-md transition-all group overflow-hidden relative">
            <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-br from-transparent to-[var(--secondary)] opacity-20 -mr-8 -mt-8 rounded-full transition-transform group-hover:scale-110"></div>

            <div className="flex items-start justify-between relative z-10">
                <div>
                    <p className="text-sm font-medium text-[var(--foreground-secondary)] mb-1">{title}</p>
                    <p className="text-3xl font-bold text-[var(--foreground)] tracking-tight">{value}</p>
                </div>
                <div
                    className="p-3 rounded-xl bg-[var(--secondary)] text-[var(--foreground)] group-hover:bg-[var(--primary)] group-hover:text-white transition-colors"
                    style={{ color: color }}
                >
                    <Icon size={24} />
                </div>
            </div>

            <div className="mt-4 flex items-center gap-1.5 relative z-10">
                <span className="text-xs font-medium" style={{ color: color }}>
                    {trend}
                </span>
            </div>
        </div>
    );
}

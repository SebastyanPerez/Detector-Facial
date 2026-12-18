import {
    MOCK_ATTENDANCE,
    MOCK_DEPARTMENTS,
    MOCK_SETTINGS,
    MOCK_USERS,
} from './index';
import type { RegisterFacePayload } from '../services/api';

const DEMO_DB_KEY = 'atempo_demo_db_v1';
const SPANISH_WEEKDAYS = ['Dom', 'Lun', 'Mar', 'Mie', 'Jue', 'Vie', 'Sab'];

interface DemoDepartment {
    id: string;
    name: string;
    company_id: string;
}

interface DemoUser {
    id: string;
    name: string;
    role: string;
    department_id: string | null;
    department_name: string;
    email: string | null;
    phone: string | null;
    status: string;
    owner_id: string;
    employee_id: string | null;
    pin?: string | null;
    created_at: string;
}

interface DemoAttendance {
    id: number;
    user_id: string;
    user_name: string;
    department_name: string;
    timestamp: string;
    status: string;
    event_type: 'CHECK_IN' | 'CHECK_OUT' | 'JUSTIFIED_ABSENCE';
    punctuality_status: 'ON_TIME' | 'LATE' | null;
    late_minutes: number;
    worked_hours: number | null;
    is_manual?: boolean;
    reason?: string | null;
}

interface DemoState {
    departments: DemoDepartment[];
    users: DemoUser[];
    attendance: DemoAttendance[];
    settings: Record<string, any>;
    scanCursor: number;
}

function createInitialState(): DemoState {
    return {
        departments: MOCK_DEPARTMENTS.map((d) => ({ ...d })),
        users: MOCK_USERS.map((u) => ({ ...u })),
        attendance: MOCK_ATTENDANCE.map((a) => ({
            ...a,
            event_type: a.event_type as 'CHECK_IN' | 'CHECK_OUT',
            punctuality_status: a.punctuality_status as 'ON_TIME' | 'LATE' | null,
        })),
        settings: { ...MOCK_SETTINGS },
        scanCursor: 0,
    };
}

function loadState(): DemoState {
    try {
        const raw = localStorage.getItem(DEMO_DB_KEY);
        if (!raw) {
            const initial = createInitialState();
            localStorage.setItem(DEMO_DB_KEY, JSON.stringify(initial));
            return initial;
        }
        return JSON.parse(raw) as DemoState;
    } catch {
        return createInitialState();
    }
}

function saveState(state: DemoState): void {
    localStorage.setItem(DEMO_DB_KEY, JSON.stringify(state));
}

function toDateKey(dt: Date): string {
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, '0');
    const d = String(dt.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

export const demoStore = {
    reset: () => {
        const initial = createInitialState();
        saveState(initial);
        return initial;
    },

    getDepartments: () => loadState().departments,

    createDepartment: (name: string) => {
        const state = loadState();
        const dept: DemoDepartment = {
            id: `demo-dept-${Date.now()}`,
            name: name.trim(),
            company_id: 'demo-org',
        };
        state.departments = [dept, ...state.departments];
        saveState(state);
        return dept;
    },

    deleteDepartment: (deptId: string) => {
        const state = loadState();
        state.departments = state.departments.filter((d) => d.id !== deptId);
        state.users = state.users.map((u) =>
            u.department_id === deptId
                ? { ...u, department_id: null, department_name: 'Sin asignar' }
                : u
        );
        saveState(state);
        return { message: 'Department deleted successfully' };
    },

    getUsers: () => loadState().users,

    registerUser: (payload: RegisterFacePayload) => {
        const state = loadState();
        const exists = state.users.some(
            (u) => u.name.toLowerCase() === payload.name.trim().toLowerCase()
        );
        if (exists) {
            const err: any = new Error(`El usuario '${payload.name}' ya existe`);
            err.response = { data: { detail: `El usuario '${payload.name}' ya existe` } };
            throw err;
        }

        const dept = state.departments.find((d) => d.id === payload.department_id);
        const newUser: DemoUser = {
            id: `demo-u-${Date.now()}`,
            name: payload.name.trim(),
            employee_id: payload.employee_id || null,
            pin: (payload as any).pin || null,
            department_id: dept?.id || null,
            department_name: dept?.name || 'Sin asignar',
            role: payload.role || 'Staff',
            email: payload.email || null,
            phone: payload.phone || null,
            status: 'active',
            owner_id: 'demo-org',
            created_at: new Date().toISOString(),
        };

        state.users = [newUser, ...state.users];
        // Prioritize newly registered user on next demo scan
        state.scanCursor = 0;
        saveState(state);
        return newUser;
    },

    deleteUser: (identifier: string) => {
        const state = loadState();
        const target = state.users.find(
            (u) => u.id === identifier || u.name === identifier
        );
        if (target) {
            state.users = state.users.filter((u) => u.id !== target.id);
            state.attendance = state.attendance.filter((a) => a.user_id !== target.id);
            saveState(state);
            return { success: true, message: `Usuario '${target.name}' eliminado` };
        }
        return { success: false, message: 'Usuario no encontrado' };
    },

    updateUserPin: (userId: string, pin: string | null) => {
        const state = loadState();
        const cleanPin = pin ? pin.trim() : null;
        if (cleanPin) {
            const taken = state.users.some((u) => u.id !== userId && u.pin === cleanPin);
            if (taken) {
                throw new Error('Ese PIN ya está asignado a otro empleado');
            }
        }
        const target = state.users.find((u) => u.id === userId);
        if (!target) throw new Error('Empleado no encontrado');
        target.pin = cleanPin;
        saveState(state);
        return { ...target, has_pin: Boolean(cleanPin) };
    },

    getAttendance: () => loadState().attendance,

    recordManualAttendance: (payload: {
        user_id: string;
        date: string;
        entry_type: 'CHECK_IN_OUT' | 'JUSTIFIED_ABSENCE';
        check_in_time?: string;
        check_out_time?: string;
        reason: string;
    }) => {
        const state = loadState();
        const user = state.users.find((u) => u.id === payload.user_id);
        if (!user) throw new Error('Empleado no encontrado');

        let nextId =
            state.attendance.reduce((max, item) => Math.max(max, Number(item.id) || 0), 0) + 1;
        const created: DemoAttendance[] = [];

        if (payload.entry_type === 'JUSTIFIED_ABSENCE') {
            created.push({
                id: nextId++,
                user_id: user.id,
                user_name: user.name,
                department_name: user.department_name || 'Sin asignar',
                timestamp: new Date(`${payload.date}T09:00:00`).toISOString(),
                status: 'justified_absence',
                event_type: 'JUSTIFIED_ABSENCE',
                punctuality_status: null,
                late_minutes: 0,
                worked_hours: null,
                is_manual: true,
                reason: payload.reason.trim(),
            });
        } else {
            let checkInDate: Date | null = null;
            if (payload.check_in_time) {
                checkInDate = new Date(`${payload.date}T${payload.check_in_time}:00`);
                const expectedStr = String(state.settings.expected_check_in_time || '09:00');
                const [expH, expM] = expectedStr.split(':').map((n) => parseInt(n, 10) || 0);
                const toleranceMin = Number(state.settings.late_tolerance_minutes ?? 10);
                const expectedDt = new Date(checkInDate);
                expectedDt.setHours(expH, expM, 0, 0);
                const diffMin = Math.floor((checkInDate.getTime() - expectedDt.getTime()) / 60000);
                const isLate = diffMin > toleranceMin;
                created.push({
                    id: nextId++,
                    user_id: user.id,
                    user_name: user.name,
                    department_name: user.department_name || 'Sin asignar',
                    timestamp: checkInDate.toISOString(),
                    status: 'present',
                    event_type: 'CHECK_IN',
                    punctuality_status: isLate ? 'LATE' : 'ON_TIME',
                    late_minutes: isLate ? Math.max(1, diffMin) : 0,
                    worked_hours: null,
                    is_manual: true,
                    reason: payload.reason.trim(),
                });
            }
            if (payload.check_out_time) {
                const checkOutDate = new Date(`${payload.date}T${payload.check_out_time}:00`);
                const workedHours = checkInDate
                    ? Number(((checkOutDate.getTime() - checkInDate.getTime()) / 3600000).toFixed(2))
                    : null;
                created.push({
                    id: nextId++,
                    user_id: user.id,
                    user_name: user.name,
                    department_name: user.department_name || 'Sin asignar',
                    timestamp: checkOutDate.toISOString(),
                    status: 'present',
                    event_type: 'CHECK_OUT',
                    punctuality_status: null,
                    late_minutes: 0,
                    worked_hours: workedHours,
                    is_manual: true,
                    reason: payload.reason.trim(),
                });
            }
        }

        state.attendance = [...created.reverse(), ...state.attendance];
        saveState(state);
        return created;
    },

    recognizeFace: () => {
        const state = loadState();
        if (state.users.length === 0) {
            return {
                recognized: false,
                name: null,
                confidence: 0,
                message: 'No hay empleados registrados en el modo demo',
            };
        }

        const user = state.users[state.scanCursor % state.users.length];
        state.scanCursor = (state.scanCursor + 1) % state.users.length;
        saveState(state);
        return demoStore._recordUserAttendance(user, 0.96);
    },

    recognizeByPin: (pin: string) => {
        const state = loadState();
        const user = state.users.find((u) => u.pin && u.pin === pin.trim());
        if (!user) {
            return {
                recognized: false,
                name: null,
                confidence: 0,
                message: 'PIN no reconocido',
            };
        }
        return demoStore._recordUserAttendance(user, 1.0);
    },

    _recordUserAttendance: (user: DemoUser, confidence: number) => {
        const state = loadState();

        const now = new Date();
        const todayKey = toDateKey(now);
        const userTodayLogs = state.attendance.filter(
            (log) => log.user_id === user.id && toDateKey(new Date(log.timestamp)) === todayKey
        );

        const existingCheckIn = userTodayLogs.find((l) => l.event_type === 'CHECK_IN');
        const existingCheckOut = userTodayLogs.find((l) => l.event_type === 'CHECK_OUT');

        const nextId =
            state.attendance.reduce((max, item) => Math.max(max, Number(item.id) || 0), 0) + 1;

        if (!existingCheckIn) {
            const expectedStr = String(state.settings.expected_check_in_time || '09:00');
            const [expH, expM] = expectedStr.split(':').map((n) => parseInt(n, 10) || 0);
            const toleranceMin = Number(state.settings.late_tolerance_minutes ?? 10);

            const expectedDt = new Date(now);
            expectedDt.setHours(expH, expM, 0, 0);
            const diffMin = Math.floor((now.getTime() - expectedDt.getTime()) / 60000);

            const isLate = diffMin > toleranceMin;
            const punctuality_status: 'ON_TIME' | 'LATE' = isLate ? 'LATE' : 'ON_TIME';
            const late_minutes = isLate ? Math.max(1, diffMin) : 0;

            const record: DemoAttendance = {
                id: nextId,
                user_id: user.id,
                user_name: user.name,
                department_name: user.department_name || 'Sin asignar',
                timestamp: now.toISOString(),
                status: 'present',
                event_type: 'CHECK_IN',
                punctuality_status,
                late_minutes,
                worked_hours: null,
            };

            state.attendance = [record, ...state.attendance];
            saveState(state);

            return {
                recognized: true,
                name: user.name,
                confidence: 0.96,
                event_type: 'CHECK_IN',
                punctuality_status,
                late_minutes,
                worked_hours: null,
                message: isLate
                    ? `Entrada registrada con ${late_minutes} min de tardanza`
                    : 'Entrada registrada a tiempo',
            };
        }

        if (!existingCheckOut) {
            const checkInMs = new Date(existingCheckIn.timestamp).getTime();
            const elapsedHours = Math.max(
                0.25,
                Math.round(((now.getTime() - checkInMs) / 3600000) * 100) / 100
            );

            const record: DemoAttendance = {
                id: nextId,
                user_id: user.id,
                user_name: user.name,
                department_name: user.department_name || 'Sin asignar',
                timestamp: now.toISOString(),
                status: 'present',
                event_type: 'CHECK_OUT',
                punctuality_status: null,
                late_minutes: 0,
                worked_hours: elapsedHours,
            };

            state.attendance = [record, ...state.attendance];
            saveState(state);

            return {
                recognized: true,
                name: user.name,
                confidence: 0.97,
                event_type: 'CHECK_OUT',
                punctuality_status: null,
                late_minutes: 0,
                worked_hours: elapsedHours,
                message: `Salida registrada (${elapsedHours.toFixed(2)} h trabajadas)`,
            };
        }

        saveState(state);
        return {
            recognized: true,
            name: user.name,
            confidence: 0.95,
            event_type: 'CHECK_OUT',
            punctuality_status: existingCheckIn.punctuality_status,
            late_minutes: existingCheckIn.late_minutes,
            worked_hours: existingCheckOut.worked_hours,
            message: 'Jornada diaria ya completada',
        };
    },

    getSummary: () => {
        const state = loadState();
        const today = new Date();
        const todayKey = toDateKey(today);

        const weekBuckets = new Map<string, { date: string; day: string; users: Set<string> }>();
        for (let offset = 6; offset >= 0; offset--) {
            const d = new Date(today);
            d.setDate(today.getDate() - offset);
            const key = toDateKey(d);
            weekBuckets.set(key, {
                date: key,
                day: SPANISH_WEEKDAYS[d.getDay()],
                users: new Set<string>(),
            });
        }

        const onTimeToday = new Set<string>();
        const lateToday = new Set<string>();

        for (const log of state.attendance) {
            if (log.event_type !== 'CHECK_IN') continue;
            const key = toDateKey(new Date(log.timestamp));
            const bucket = weekBuckets.get(key);
            if (bucket) {
                bucket.users.add(log.user_id);
            }
            if (key === todayKey) {
                if (log.punctuality_status === 'LATE') {
                    lateToday.add(log.user_id);
                } else {
                    onTimeToday.add(log.user_id);
                }
            }
        }

        const deptCounts = new Map<string, number>();
        for (const user of state.users) {
            const name = user.department_name || 'Sin asignar';
            deptCounts.set(name, (deptCounts.get(name) || 0) + 1);
        }

        return {
            total_employees: state.users.length,
            attendance_today: weekBuckets.get(todayKey)?.users.size || 0,
            on_time_today: onTimeToday.size,
            late_today: lateToday.size,
            active_departments: state.departments.length,
            weekly_attendance: Array.from(weekBuckets.values()).map((b) => ({
                date: b.date,
                day: b.day,
                count: b.users.size,
            })),
            department_distribution: Array.from(deptCounts.entries()).map(([name, value]) => ({
                name,
                value,
            })),
            recent_activity: state.attendance.slice(0, 10).map((item) => ({
                id: item.id,
                user_name: item.user_name,
                department: item.department_name || 'Sin asignar',
                timestamp: item.timestamp,
                event_type: item.event_type,
                punctuality_status: item.punctuality_status,
                late_minutes: item.late_minutes,
                worked_hours: item.worked_hours,
            })),
        };
    },

    exportCsvContent: (startDate?: string, endDate?: string) => {
        const state = loadState();
        const filtered = state.attendance.filter((item) => {
            const key = toDateKey(new Date(item.timestamp));
            if (startDate && key < startDate) return false;
            if (endDate && key > endDate) return false;
            return true;
        });

        const sanitizeCsvCell = (raw: string): string => {
            const trimmedLeft = raw.replace(/^ +/, '');
            const neutralized =
                /^[=+\-@\t\r]/.test(raw) || /^[=+\-@\t\r]/.test(trimmedLeft)
                    ? `'${raw}`
                    : raw;
            return `"${neutralized.replace(/"/g, '""')}"`;
        };

        const headers =
            'Fecha,Hora,Empleado,ID Empleado,Departamento,Evento,Puntualidad,Minutos Tardanza,Horas Trabajadas\n';
        const rows = filtered
            .map((a) => {
                const dt = new Date(a.timestamp);
                const user = state.users.find((u) => u.id === a.user_id);
                return [
                    toDateKey(dt),
                    dt.toTimeString().split(' ')[0],
                    sanitizeCsvCell(a.user_name || 'Desconocido'),
                    sanitizeCsvCell(user?.employee_id || ''),
                    sanitizeCsvCell(a.department_name || 'Sin asignar'),
                    a.event_type,
                    a.punctuality_status || '',
                    a.late_minutes || 0,
                    a.worked_hours != null ? a.worked_hours.toFixed(2) : '',
                ].join(',');
            })
            .join('\n');

        return '\ufeff' + headers + rows;
    },

    getSettings: () => loadState().settings,

    getMonthlyReport: (year: number, month: number, userId?: string) => {
        const state = loadState();
        const today = new Date();
        const lastDay = new Date(year, month, 0).getDate();
        const cutoff =
            year === today.getFullYear() && month === today.getMonth() + 1
                ? today.getDate()
                : lastDay;
        let workingDays = 0;
        for (let d = 1; d <= cutoff; d++) {
            const day = new Date(year, month - 1, d).getDay();
            if (day !== 0 && day !== 6) workingDays++;
        }

        const users = userId ? state.users.filter((u) => u.id === userId) : state.users;
        const employees = users.map((u) => {
            const uLogs = state.attendance.filter((a) => {
                if (a.user_id !== u.id) return false;
                const dt = new Date(a.timestamp);
                return dt.getFullYear() === year && dt.getMonth() + 1 === month;
            });
            const checkInDays = new Set<string>();
            const checkOutDays = new Set<string>();
            const justifiedDays = new Set<string>();
            let totalHours = 0;
            let lateCount = 0;
            let earlyExitCount = 0;

            for (const l of uLogs) {
                const key = toDateKey(new Date(l.timestamp));
                if (l.event_type === 'CHECK_IN') {
                    checkInDays.add(key);
                    if (l.punctuality_status === 'LATE') lateCount++;
                } else if (l.event_type === 'CHECK_OUT') {
                    checkOutDays.add(key);
                    if (l.worked_hours != null) totalHours += Number(l.worked_hours);
                } else if (l.event_type === 'JUSTIFIED_ABSENCE') {
                    justifiedDays.add(key);
                }
            }

            const daysWorked = checkInDays.size;
            const justifiedAbsences = Array.from(justifiedDays).filter((d) => !checkInDays.has(d)).length;
            const todayKey = toDateKey(today);
            const incompleteDays = Array.from(checkInDays).filter(
                (d) => d < todayKey && !checkOutDays.has(d)
            ).length;
            const absences = Math.max(0, workingDays - daysWorked - justifiedAbsences);
            const presentismPct =
                workingDays > 0
                    ? Number(
                          Math.min(100, ((daysWorked + justifiedAbsences) / workingDays) * 100).toFixed(1)
                      )
                    : 0;

            return {
                user_id: u.id,
                name: u.name,
                employee_id: u.employee_id,
                department: u.department_name || 'Sin asignar',
                days_worked: daysWorked,
                total_hours: Number(totalHours.toFixed(2)),
                late_count: lateCount,
                early_exit_count: earlyExitCount,
                justified_absences: justifiedAbsences,
                absences,
                incomplete_days: incompleteDays,
                presentism_pct: presentismPct,
            };
        });

        return {
            year,
            month,
            working_days_in_period: workingDays,
            employees,
        };
    },

    updateSettings: (partial: Record<string, any>) => {
        const state = loadState();
        state.settings = { ...state.settings, ...partial };
        saveState(state);
        return state.settings;
    },
};

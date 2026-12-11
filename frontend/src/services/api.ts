import axios from 'axios';
import {
    MOCK_ATTENDANCE,
    MOCK_DEPARTMENTS,
    MOCK_SETTINGS,
    MOCK_SUMMARY,
    MOCK_USERS,
} from '../mocks';

const isDemoMode = () => localStorage.getItem('demo_mode') === 'true';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';

const http = axios.create({
    baseURL: API_BASE_URL,
});

http.interceptors.request.use(
    (config) => {
        const token = localStorage.getItem('auth_token');
        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
    },
    (error) => Promise.reject(error)
);

http.interceptors.response.use(
    (response) => response,
    (error) => {
        if (error.response?.status === 401 && !isDemoMode()) {
            localStorage.removeItem('auth_token');
        }
        return Promise.reject(error);
    }
);

export interface RegisterFacePayload {
    name: string;
    image: string;
    employee_id?: string;
    department_id?: string;
    role?: string;
    email?: string;
    phone?: string;
}

export const api = {
    // --- RECONOCIMIENTO FACIAL Y ASISTENCIA ---
    recognizeFace: async (image: string) => {
        if (isDemoMode()) {
            return {
                recognized: true,
                name: 'Carlos Mendoza',
                confidence: 0.96,
                message: 'Entrada registrada a tiempo',
                event_type: 'CHECK_IN',
                punctuality_status: 'ON_TIME',
                late_minutes: 0,
                worked_hours: null,
            };
        }
        const response = await http.post('/api/v1/face/recognize', { image });
        return response.data;
    },

    registerFace: async (payload: RegisterFacePayload) => {
        if (isDemoMode()) {
            const dept = MOCK_DEPARTMENTS.find((d) => d.id === payload.department_id);
            return {
                id: `demo-${Date.now()}`,
                name: payload.name,
                employee_id: payload.employee_id || null,
                department_id: payload.department_id || null,
                department_name: dept?.name || 'General',
                role: payload.role || 'Staff',
                email: payload.email || null,
                phone: payload.phone || null,
                status: 'active',
                created_at: new Date().toISOString(),
            };
        }
        const response = await http.post('/api/v1/face/register', payload);
        return response.data;
    },

    getAttendance: async () => {
        if (isDemoMode()) return MOCK_ATTENDANCE;
        const response = await http.get('/api/v1/face/attendance');
        return response.data;
    },

    getUsers: async () => {
        if (isDemoMode()) return MOCK_USERS;
        const response = await http.get('/api/v1/face/users');
        return response.data;
    },

    deleteUser: async (name: string) => {
        if (isDemoMode()) return { success: true, message: `Usuario '${name}' eliminado` };
        const response = await http.delete(`/api/v1/face/users/${encodeURIComponent(name)}`);
        return response.data;
    },

    // --- REPORTES ---
    getDashboardSummary: async () => {
        if (isDemoMode()) return MOCK_SUMMARY;
        const response = await http.get('/api/v1/reports/summary');
        return response.data;
    },

    exportAttendanceCsv: async (startDate?: string, endDate?: string) => {
        if (isDemoMode()) {
            const headers = 'Fecha,Hora,Empleado,Departamento,Evento,Puntualidad,Minutos Tardanza,Horas Trabajadas\n';
            const rows = MOCK_ATTENDANCE.map((a) => {
                const dt = new Date(a.timestamp);
                return `${dt.toISOString().split('T')[0]},${dt.toTimeString().split(' ')[0]},"${a.user_name}","${a.department_name}",${a.event_type},${a.punctuality_status || ''},${a.late_minutes},${a.worked_hours ?? ''}`;
            }).join('\n');
            const blob = new Blob(['\ufeff' + headers + rows], { type: 'text/csv;charset=utf-8;' });
            const url = window.URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.setAttribute('download', 'asistencia_demo.csv');
            document.body.appendChild(link);
            link.click();
            link.remove();
            window.URL.revokeObjectURL(url);
            return;
        }

        const params: Record<string, string> = {};
        if (startDate) params.start_date = startDate;
        if (endDate) params.end_date = endDate;

        const response = await http.get('/api/v1/reports/export', {
            params,
            responseType: 'blob',
        });

        const blob = new Blob([response.data], { type: 'text/csv;charset=utf-8;' });
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        const filename =
            startDate || endDate
                ? `asistencia_${startDate || 'inicio'}_${endDate || 'hoy'}.csv`
                : 'asistencia.csv';
        link.setAttribute('download', filename);
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.URL.revokeObjectURL(url);
    },

    // --- SETTINGS ---
    getSettings: async () => {
        if (isDemoMode()) return MOCK_SETTINGS;
        const response = await http.get('/api/v1/settings/');
        return response.data;
    },

    updateSettings: async (settings: Record<string, any>) => {
        if (isDemoMode()) return { ...MOCK_SETTINGS, ...settings };
        const response = await http.put('/api/v1/settings/', settings);
        return response.data;
    },

    // --- GENERIC METHODS ---
    get: async (url: string) => {
        if (isDemoMode()) {
            if (url.includes('/api/v1/departments/')) return { data: MOCK_DEPARTMENTS };
            return { data: [] };
        }
        return http.get(url);
    },
    post: async (url: string, data?: any) => {
        if (isDemoMode()) return { data: { message: 'Demo success', ...data } };
        return http.post(url, data);
    },
    delete: async (url: string) => {
        if (isDemoMode()) return { data: { message: 'Demo delete success' } };
        return http.delete(url);
    },
    put: async (url: string, data?: any) => {
        if (isDemoMode()) return { data: { message: 'Demo success', ...data } };
        return http.put(url, data);
    },
};

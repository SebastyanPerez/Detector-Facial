import axios from 'axios';
import { demoStore } from '../mocks/demoStore';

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
    pin?: string;
}

export interface ManualAttendancePayload {
    user_id: string;
    date: string;
    entry_type: 'CHECK_IN_OUT' | 'JUSTIFIED_ABSENCE';
    check_in_time?: string;
    check_out_time?: string;
    reason: string;
}

export const api = {
    // --- RECONOCIMIENTO FACIAL Y ASISTENCIA ---
    recognizeFace: async (image: string) => {
        if (isDemoMode()) {
            return demoStore.recognizeFace();
        }
        const response = await http.post('/api/v1/face/recognize', { image });
        return response.data;
    },

    recognizeByPin: async (pin: string) => {
        if (isDemoMode()) {
            return demoStore.recognizeByPin(pin);
        }
        const response = await http.post('/api/v1/face/recognize-pin', { pin });
        return response.data;
    },

    registerFace: async (payload: RegisterFacePayload) => {
        if (isDemoMode()) {
            return demoStore.registerUser(payload);
        }
        const response = await http.post('/api/v1/face/register', payload);
        return response.data;
    },

    getAttendance: async () => {
        if (isDemoMode()) return demoStore.getAttendance();
        const response = await http.get('/api/v1/face/attendance');
        return response.data;
    },

    recordManualAttendance: async (payload: ManualAttendancePayload) => {
        if (isDemoMode()) return demoStore.recordManualAttendance(payload);
        const response = await http.post('/api/v1/face/attendance/manual', payload);
        return response.data;
    },

    getUsers: async () => {
        if (isDemoMode()) return demoStore.getUsers();
        const response = await http.get('/api/v1/face/users');
        return response.data;
    },

    deleteUser: async (name: string) => {
        if (isDemoMode()) return demoStore.deleteUser(name);
        const response = await http.delete(`/api/v1/face/users/${encodeURIComponent(name)}`);
        return response.data;
    },

    // --- REPORTES ---
    getDashboardSummary: async () => {
        if (isDemoMode()) return demoStore.getSummary();
        const response = await http.get('/api/v1/reports/summary');
        return response.data;
    },

    getMonthlyReport: async (year: number, month: number, userId?: string) => {
        if (isDemoMode()) return demoStore.getMonthlyReport(year, month, userId);
        const params: Record<string, string | number> = { year, month };
        if (userId) params.user_id = userId;
        const response = await http.get('/api/v1/reports/monthly', { params });
        return response.data;
    },

    exportMonthlyReport: async (
        format: 'xlsx' | 'pdf',
        year: number,
        month: number,
        userId?: string
    ) => {
        const paddedMonth = String(month).padStart(2, '0');
        if (isDemoMode()) {
            const csvText = demoStore.exportCsvContent();
            const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8;' });
            const url = window.URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.setAttribute('download', `demo_reporte_mensual_${year}_${paddedMonth}.csv`);
            document.body.appendChild(link);
            link.click();
            link.remove();
            window.URL.revokeObjectURL(url);
            return;
        }

        const params: Record<string, string | number> = { year, month };
        if (userId) params.user_id = userId;
        const response = await http.get(`/api/v1/reports/export/${format}`, {
            params,
            responseType: 'blob',
        });
        const url = window.URL.createObjectURL(new Blob([response.data]));
        const link = document.createElement('a');
        link.href = url;
        link.setAttribute('download', `reporte_mensual_${year}_${paddedMonth}.${format}`);
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.URL.revokeObjectURL(url);
    },

    exportAttendanceCsv: async (startDate?: string, endDate?: string) => {
        const filename =
            startDate || endDate
                ? `asistencia_${startDate || 'inicio'}_${endDate || 'hoy'}.csv`
                : 'asistencia.csv';

        if (isDemoMode()) {
            const csvText = demoStore.exportCsvContent(startDate, endDate);
            const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8;' });
            const url = window.URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.setAttribute('download', `demo_${filename}`);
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
        link.setAttribute('download', filename);
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.URL.revokeObjectURL(url);
    },

    // --- SETTINGS ---
    getSettings: async () => {
        if (isDemoMode()) return demoStore.getSettings();
        const response = await http.get('/api/v1/settings/');
        return response.data;
    },

    updateSettings: async (settings: Record<string, any>) => {
        if (isDemoMode()) return demoStore.updateSettings(settings);
        const response = await http.put('/api/v1/settings/', settings);
        return response.data;
    },

    // --- GENERIC METHODS ---
    get: async (url: string) => {
        if (isDemoMode()) {
            if (url.includes('/api/v1/departments/')) {
                return { data: demoStore.getDepartments() };
            }
            return { data: [] };
        }
        return http.get(url);
    },
    post: async (url: string, data?: any) => {
        if (isDemoMode()) {
            if (url.includes('/api/v1/departments/') && data?.name) {
                return { data: demoStore.createDepartment(data.name) };
            }
            return { data: { message: 'Demo success', ...data } };
        }
        return http.post(url, data);
    },
    delete: async (url: string) => {
        if (isDemoMode()) {
            const deptMatch = url.match(/\/api\/v1\/departments\/([^/]+)/);
            if (deptMatch) {
                return { data: demoStore.deleteDepartment(deptMatch[1]) };
            }
            return { data: { message: 'Demo delete success' } };
        }
        return http.delete(url);
    },
    put: async (url: string, data?: any) => {
        if (isDemoMode()) return { data: { message: 'Demo success', ...data } };
        return http.put(url, data);
    },
};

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

    updateUserPin: async (userId: string, pin: string | null) => {
        if (isDemoMode()) return demoStore.updateUserPin(userId, pin);
        const response = await http.put(`/api/v1/face/users/${encodeURIComponent(userId)}/pin`, { pin });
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
            const report = demoStore.getMonthlyReport(year, month, userId);
            const settings = demoStore.getSettings();
            const orgName = String(settings.organization_name || 'Atempo Control');
            const sanitizeExcelText = (val: string) =>
                /^[=+\-@\t\r]/.test(val.replace(/^ +/, '')) ? `'${val}` : val;

            if (format === 'xlsx') {
                const { default: writeXlsxFile } = await import('write-excel-file/browser');
                const headerStyle = {
                    fontWeight: 'bold' as const,
                    backgroundColor: '#1C1917',
                    color: '#FFFFFF',
                };
                const headers = [
                    'Empleado',
                    'ID Empleado',
                    'Área',
                    'Días Trabajados',
                    'Horas Totales',
                    'Tardanzas',
                    'Salidas Anticipadas',
                    'Ausencias Justificadas',
                    'Faltas',
                    'Días a Revisar',
                    'Presentismo (%)',
                ].map((title) => ({ value: title, ...headerStyle }));

                const rows = report.employees.map((emp) => [
                    { value: sanitizeExcelText(emp.name), type: String },
                    { value: sanitizeExcelText(emp.employee_id || ''), type: String },
                    { value: sanitizeExcelText(emp.department), type: String },
                    { value: emp.days_worked, type: Number },
                    { value: emp.total_hours, type: Number },
                    { value: emp.late_count, type: Number },
                    { value: emp.early_exit_count, type: Number },
                    { value: emp.justified_absences, type: Number },
                    { value: emp.absences, type: Number },
                    { value: emp.incomplete_days, type: Number },
                    { value: emp.presentism_pct, type: Number },
                ]);

                await writeXlsxFile([headers, ...rows], {
                    sheet: 'Resumen Mensual',
                }).toFile(`reporte_mensual_${year}_${paddedMonth}.xlsx`);
                return;
            }

            const { jsPDF } = await import('jspdf');
            const autoTable = (await import('jspdf-autotable')).default;
            const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });

            doc.setFontSize(16);
            doc.setTextColor(28, 25, 23);
            doc.text(`${orgName} - Reporte Mensual ${paddedMonth}/${year}`, 14, 16);

            doc.setFontSize(10);
            doc.setTextColor(87, 83, 78);
            doc.text(
                `Días hábiles evaluados: ${report.working_days_in_period} | Empleados: ${report.employees.length}`,
                14,
                23
            );

            autoTable(doc, {
                startY: 28,
                head: [[
                    'Empleado',
                    'Área',
                    'Días',
                    'Horas',
                    'Tardes',
                    'Sal. Ant.',
                    'Faltas',
                    'Revisar',
                    'Presentismo',
                ]],
                body: report.employees.map((emp) => [
                    emp.name,
                    emp.department,
                    String(emp.days_worked),
                    `${emp.total_hours.toFixed(2)} h`,
                    String(emp.late_count),
                    String(emp.early_exit_count),
                    String(emp.absences),
                    String(emp.incomplete_days),
                    `${emp.presentism_pct.toFixed(1)}%`,
                ]),
                headStyles: { fillColor: [28, 25, 23], textColor: [255, 255, 255] },
                styles: { fontSize: 9 },
            });

            doc.save(`reporte_mensual_${year}_${paddedMonth}.pdf`);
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

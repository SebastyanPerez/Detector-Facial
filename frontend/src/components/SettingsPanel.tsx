import { useState, useEffect, useRef, useMemo } from 'react';
import gsap from 'gsap';
import { api } from '../services/api';
import { useOrg } from '../contexts/OrgContext';
import { toast } from 'sonner';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Switch } from './ui/switch';
import { Slider } from './ui/slider';
import { Skeleton } from './ui/skeleton';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { Label } from './ui/label';
import { Save, Loader2, RefreshCw, RotateCcw } from 'lucide-react';

interface SettingsMap {
    organization_name: string;
    recognition_threshold: number;
    expected_check_in_time: string;
    expected_check_out_time: string;
    late_tolerance_minutes: number;
    min_checkout_interval_minutes: number;
    timezone: string;
    email_notifications: boolean;
    realtime_alerts: boolean;
    weekly_reports: boolean;
}

const DEFAULTS: SettingsMap = {
    organization_name: 'Mi Empresa',
    recognition_threshold: 0.6,
    expected_check_in_time: '09:00',
    expected_check_out_time: '18:00',
    late_tolerance_minutes: 10,
    min_checkout_interval_minutes: 5,
    timezone: 'America/Lima',
    email_notifications: true,
    realtime_alerts: true,
    weekly_reports: false,
};

const TIMEZONES = [
    { value: 'America/Lima', label: 'América / Lima (UTC-5)' },
    { value: 'America/Bogota', label: 'América / Bogotá (UTC-5)' },
    { value: 'America/Mexico_City', label: 'América / Ciudad de México (UTC-6)' },
    { value: 'America/Santiago', label: 'América / Santiago (UTC-3/-4)' },
    { value: 'America/Argentina/Buenos_Aires', label: 'América / Buenos Aires (UTC-3)' },
    { value: 'Europe/Madrid', label: 'Europa / Madrid (UTC+1/+2)' },
    { value: 'UTC', label: 'UTC' },
];

const pickKnownSettings = (raw: any): SettingsMap => ({
    organization_name: raw?.organization_name ?? DEFAULTS.organization_name,
    recognition_threshold: Number(raw?.recognition_threshold ?? DEFAULTS.recognition_threshold),
    expected_check_in_time: raw?.expected_check_in_time ?? DEFAULTS.expected_check_in_time,
    expected_check_out_time: raw?.expected_check_out_time ?? DEFAULTS.expected_check_out_time,
    late_tolerance_minutes: Number(raw?.late_tolerance_minutes ?? DEFAULTS.late_tolerance_minutes),
    min_checkout_interval_minutes: Number(
        raw?.min_checkout_interval_minutes ?? DEFAULTS.min_checkout_interval_minutes
    ),
    timezone: raw?.timezone ?? DEFAULTS.timezone,
    email_notifications: Boolean(raw?.email_notifications ?? DEFAULTS.email_notifications),
    realtime_alerts: Boolean(raw?.realtime_alerts ?? DEFAULTS.realtime_alerts),
    weekly_reports: Boolean(raw?.weekly_reports ?? DEFAULTS.weekly_reports),
});

export function SettingsPanel() {
    const { refreshOrganization } = useOrg();
    const [settings, setSettings] = useState<SettingsMap>(DEFAULTS);
    const [savedSnapshot, setSavedSnapshot] = useState<SettingsMap>(DEFAULTS);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);
    const stickyBarRef = useRef<HTMLDivElement | null>(null);

    const isDirty = useMemo(
        () => JSON.stringify(settings) !== JSON.stringify(savedSnapshot),
        [settings, savedSnapshot]
    );

    useEffect(() => {
        loadSettings();
    }, []);

    useEffect(() => {
        if (!isDirty || !stickyBarRef.current) return;
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        gsap.fromTo(
            stickyBarRef.current,
            { opacity: 0, y: 14 },
            { opacity: 1, y: 0, duration: 0.22, ease: 'power2.out' }
        );
    }, [isDirty]);

    const loadSettings = async () => {
        setLoading(true);
        setError(null);
        try {
            const data = await api.getSettings();
            const normalized = pickKnownSettings(data);
            setSettings(normalized);
            setSavedSnapshot(normalized);
        } catch (err) {
            console.error(err);
            setError('No se pudieron cargar las configuraciones del sistema.');
            toast.error('Error al cargar configuraciones');
        } finally {
            setLoading(false);
        }
    };

    const handleSave = async () => {
        setSaving(true);
        try {
            await api.updateSettings(settings);
            setSavedSnapshot(settings);
            await refreshOrganization();
            toast.success('Configuración guardada', {
                description: 'Los cambios se han aplicado correctamente.',
            });
        } catch (err) {
            console.error(err);
            toast.error('Error al guardar', {
                description: 'No se pudieron guardar los cambios. Intenta nuevamente.',
            });
        } finally {
            setSaving(false);
        }
    };

    const updateSetting = <K extends keyof SettingsMap>(key: K, value: SettingsMap[K]) => {
        setSettings((prev) => ({
            ...prev,
            [key]: value,
        }));
    };

    if (loading) {
        return (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {[1, 2, 3, 4].map((i) => (
                    <div
                        key={i}
                        className="bg-[var(--card)] rounded-2xl border border-[var(--border)] p-6 space-y-4"
                    >
                        <Skeleton className="h-5 w-44" />
                        <Skeleton className="h-3.5 w-64" />
                        <Skeleton className="h-11 w-full rounded-[10px]" />
                        <Skeleton className="h-11 w-full rounded-[10px]" />
                    </div>
                ))}
            </div>
        );
    }

    if (error) {
        return (
            <div className="bg-[var(--destructive-bg)] border border-[var(--destructive-border)] rounded-2xl p-8 text-center space-y-3">
                <p className="text-sm font-medium text-[var(--destructive)]">{error}</p>
                <button
                    type="button"
                    onClick={loadSettings}
                    className="btn-press min-h-[44px] px-4 py-2 rounded-[10px] bg-[var(--card)] border border-[var(--border)] text-sm font-semibold text-[var(--foreground)] hover:bg-[var(--secondary)] inline-flex items-center gap-2"
                >
                    <RefreshCw size={15} />
                    Reintentar
                </button>
            </div>
        );
    }

    return (
        <div className="space-y-6 pb-20">
            <div className="flex items-center justify-end gap-2">
                <button
                    type="button"
                    onClick={loadSettings}
                    disabled={saving}
                    aria-label="Recargar configuraciones"
                    className="btn-press min-h-[44px] px-3.5 py-2 rounded-[10px] bg-[var(--card)] border border-[var(--border)] text-sm font-medium text-[var(--foreground-secondary)] hover:text-[var(--foreground)] hover:bg-[var(--secondary)] inline-flex items-center gap-2 disabled:opacity-50"
                >
                    <RefreshCw className="h-4 w-4" />
                    Recargar
                </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
                <Card className="rounded-2xl border-[var(--border)]">
                    <CardHeader>
                        <CardTitle>Organización</CardTitle>
                        <CardDescription>Información básica de tu empresa.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div className="space-y-2">
                            <Label htmlFor="org-name">Nombre de la Empresa</Label>
                            <Input
                                id="org-name"
                                className="min-h-[44px]"
                                value={settings.organization_name}
                                onChange={(e) => updateSetting('organization_name', e.target.value)}
                                placeholder="Ej. Empresa Demo S.A.C."
                            />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="timezone">Zona Horaria</Label>
                            <select
                                id="timezone"
                                value={settings.timezone}
                                onChange={(e) => updateSetting('timezone', e.target.value)}
                                className="w-full min-h-[44px] px-3 rounded-md border border-input bg-background text-sm"
                            >
                                {TIMEZONES.map((tz) => (
                                    <option key={tz.value} value={tz.value}>
                                        {tz.label}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </CardContent>
                </Card>

                <Card className="rounded-2xl border-[var(--border)]">
                    <CardHeader>
                        <CardTitle>Horario Laboral y Puntualidad</CardTitle>
                        <CardDescription>
                            Reglas para calcular entradas, tardanzas y salidas anticipadas.
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <Label htmlFor="expected-checkin">Hora de Entrada</Label>
                                <Input
                                    id="expected-checkin"
                                    type="time"
                                    className="font-mono-num min-h-[44px]"
                                    value={settings.expected_check_in_time}
                                    onChange={(e) => updateSetting('expected_check_in_time', e.target.value)}
                                />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="expected-checkout">Hora de Salida</Label>
                                <Input
                                    id="expected-checkout"
                                    type="time"
                                    className="font-mono-num min-h-[44px]"
                                    value={settings.expected_check_out_time}
                                    onChange={(e) => updateSetting('expected_check_out_time', e.target.value)}
                                />
                            </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <Label htmlFor="late-tolerance">Tolerancia Tardanza (min)</Label>
                                <Input
                                    id="late-tolerance"
                                    type="number"
                                    min={0}
                                    max={240}
                                    className="font-mono-num min-h-[44px]"
                                    value={settings.late_tolerance_minutes}
                                    onChange={(e) =>
                                        updateSetting(
                                            'late_tolerance_minutes',
                                            Math.max(0, Number(e.target.value) || 0)
                                        )
                                    }
                                />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="min-checkout">Anti-Rebote Salida (min)</Label>
                                <Input
                                    id="min-checkout"
                                    type="number"
                                    min={1}
                                    max={720}
                                    className="font-mono-num min-h-[44px]"
                                    value={settings.min_checkout_interval_minutes}
                                    onChange={(e) =>
                                        updateSetting(
                                            'min_checkout_interval_minutes',
                                            Math.max(1, Number(e.target.value) || 5)
                                        )
                                    }
                                />
                            </div>
                        </div>
                    </CardContent>
                </Card>

                <Card className="rounded-2xl border-[var(--border)]">
                    <CardHeader>
                        <CardTitle>Reconocimiento Facial</CardTitle>
                        <CardDescription>Ajustes de sensibilidad y seguridad biométrica.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div className="flex justify-between items-center">
                            <Label htmlFor="threshold">
                                Umbral de Confianza{' '}
                                <span className="font-mono-num text-[var(--primary)]">
                                    ({Math.round(settings.recognition_threshold * 100)}%)
                                </span>
                            </Label>
                            <span className="text-xs text-[var(--foreground-secondary)]">
                                Más alto = Más estricto
                            </span>
                        </div>
                        <Slider
                            id="threshold"
                            min={0.4}
                            max={0.9}
                            step={0.05}
                            value={[settings.recognition_threshold]}
                            onValueChange={(vals: number[]) => updateSetting('recognition_threshold', vals[0])}
                        />
                        <p className="text-xs text-[var(--foreground-secondary)]">
                            Valor recomendado: 60%. Aumentar si hay falsos positivos; disminuir si no reconoce a
                            empleados registrados.
                        </p>
                    </CardContent>
                </Card>

                <Card className="rounded-2xl border-[var(--border)]">
                    <CardHeader>
                        <CardTitle>Notificaciones y Alertas</CardTitle>
                        <CardDescription>Preferencias de alertas y reportes operativos.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div className="flex items-center justify-between gap-3 min-h-[44px]">
                            <Label htmlFor="email-notif" className="flex flex-col space-y-0.5 cursor-pointer">
                                <span>Notificaciones por Email</span>
                                <span className="font-normal text-xs text-[var(--foreground-secondary)]">
                                    Recibir resúmenes diarios de asistencia.
                                </span>
                            </Label>
                            <Switch
                                id="email-notif"
                                checked={settings.email_notifications}
                                onCheckedChange={(checked: boolean) =>
                                    updateSetting('email_notifications', checked)
                                }
                            />
                        </div>

                        <div className="flex items-center justify-between gap-3 min-h-[44px]">
                            <Label htmlFor="realtime-alerts" className="flex flex-col space-y-0.5 cursor-pointer">
                                <span>Alertas en Tiempo Real</span>
                                <span className="font-normal text-xs text-[var(--foreground-secondary)]">
                                    Avisar ante intentos de acceso no reconocidos.
                                </span>
                            </Label>
                            <Switch
                                id="realtime-alerts"
                                checked={settings.realtime_alerts}
                                onCheckedChange={(checked: boolean) =>
                                    updateSetting('realtime_alerts', checked)
                                }
                            />
                        </div>

                        <div className="flex items-center justify-between gap-3 min-h-[44px]">
                            <Label htmlFor="reports" className="flex flex-col space-y-0.5 cursor-pointer">
                                <span>Reportes Semanales</span>
                                <span className="font-normal text-xs text-[var(--foreground-secondary)]">
                                    Preparar consolidado semanal para nómina los lunes.
                                </span>
                            </Label>
                            <Switch
                                id="reports"
                                checked={settings.weekly_reports}
                                onCheckedChange={(checked: boolean) =>
                                    updateSetting('weekly_reports', checked)
                                }
                            />
                        </div>
                    </CardContent>
                </Card>
            </div>

            {isDirty && (
                <div
                    ref={stickyBarRef}
                    className="sticky bottom-16 md:bottom-4 z-30 bg-[var(--card)]/95 backdrop-blur-md border border-[var(--border)] shadow-lg rounded-2xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                    <p className="text-sm font-medium text-[var(--foreground)]">
                        Tienes cambios sin guardar en la configuración
                    </p>
                    <div className="flex items-center gap-2.5">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setSettings(savedSnapshot)}
                            disabled={saving}
                            className="min-h-[44px]"
                        >
                            <RotateCcw className="mr-2 h-4 w-4" />
                            Descartar
                        </Button>
                        <Button
                            type="button"
                            onClick={handleSave}
                            disabled={saving}
                            className="min-h-[44px]"
                        >
                            {saving ? (
                                <>
                                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                    Guardando...
                                </>
                            ) : (
                                <>
                                    <Save className="mr-2 h-4 w-4" />
                                    Guardar Cambios
                                </>
                            )}
                        </Button>
                    </div>
                </div>
            )}
        </div>
    );
}

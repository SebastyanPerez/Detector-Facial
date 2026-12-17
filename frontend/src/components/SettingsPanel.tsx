import { useState, useEffect } from 'react';
import { api } from '../services/api';
import { useOrg } from '../contexts/OrgContext';
import { toast } from 'sonner';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Switch } from './ui/switch';
import { Slider } from './ui/slider';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from './ui/card';
import { Label } from './ui/label';
import { Save, Loader2, RefreshCw } from 'lucide-react';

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
    [key: string]: any;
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

export function SettingsPanel() {
    const { refreshOrganization } = useOrg();
    const [settings, setSettings] = useState<SettingsMap>(DEFAULTS);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        loadSettings();
    }, []);

    const loadSettings = async () => {
        setLoading(true);
        try {
            const data = await api.getSettings();
            setSettings({ ...DEFAULTS, ...data });
        } catch (error) {
            console.error(error);
            toast.error('Error al cargar configuraciones', {
                description: 'Se están usando valores por defecto.',
            });
        } finally {
            setLoading(false);
        }
    };

    const handleSave = async () => {
        setSaving(true);
        try {
            const payload = {
                organization_name: settings.organization_name,
                recognition_threshold: settings.recognition_threshold,
                expected_check_in_time: settings.expected_check_in_time,
                expected_check_out_time: settings.expected_check_out_time,
                late_tolerance_minutes: settings.late_tolerance_minutes,
                min_checkout_interval_minutes: settings.min_checkout_interval_minutes,
                timezone: settings.timezone,
                email_notifications: settings.email_notifications,
                realtime_alerts: settings.realtime_alerts,
                weekly_reports: settings.weekly_reports,
            };
            await api.updateSettings(payload);
            await refreshOrganization();
            toast.success('Configuración guardada', {
                description: 'Los cambios se han aplicado correctamente.',
            });
        } catch (error) {
            console.error(error);
            toast.error('Error al guardar', {
                description: 'No se pudieron guardar los cambios. Intenta nuevamente.',
            });
        } finally {
            setSaving(false);
        }
    };

    const updateSetting = (key: keyof SettingsMap, value: any) => {
        setSettings((prev) => ({
            ...prev,
            [key]: value,
        }));
    };

    if (loading) {
        return (
            <div className="flex justify-center items-center h-64">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
        );
    }

    return (
        <div className="max-w-2xl mx-auto space-y-6 p-4">
            <div className="flex justify-between items-center mb-6">
                <div>
                    <h2 className="text-2xl font-bold tracking-tight">Configuración del Sistema</h2>
                    <p className="text-muted-foreground">
                        Administra los parámetros de empresa, horario y biometría en Atempo Control.
                    </p>
                </div>
                <Button variant="outline" size="icon" onClick={loadSettings} disabled={saving}>
                    <RefreshCw className="h-4 w-4" />
                </Button>
            </div>

            <Card>
                <CardHeader>
                    <CardTitle>Organización</CardTitle>
                    <CardDescription>Información básica de tu empresa.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                    <div className="space-y-2">
                        <Label htmlFor="org-name">Nombre de la Empresa</Label>
                        <Input
                            id="org-name"
                            value={settings.organization_name}
                            onChange={(e) => updateSetting('organization_name', e.target.value)}
                            placeholder="Ej. Empresa Demo S.A.C."
                        />
                    </div>
                </CardContent>
            </Card>

            <Card>
                <CardHeader>
                    <CardTitle>Horario Laboral y Puntualidad</CardTitle>
                    <CardDescription>
                        Reglas para calcular entradas a tiempo, tardanzas y salidas diarias.
                    </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <Label htmlFor="expected-checkin">Hora de Entrada Esperada</Label>
                            <Input
                                id="expected-checkin"
                                type="time"
                                value={settings.expected_check_in_time}
                                onChange={(e) => updateSetting('expected_check_in_time', e.target.value)}
                            />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="late-tolerance">Tolerancia de Tardanza (minutos)</Label>
                            <Input
                                id="late-tolerance"
                                type="number"
                                min={0}
                                max={120}
                                value={settings.late_tolerance_minutes}
                                onChange={(e) =>
                                    updateSetting('late_tolerance_minutes', Math.max(0, Number(e.target.value) || 0))
                                }
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <Label htmlFor="min-checkout">Margen Anti-Rebote para Salida (min)</Label>
                            <Input
                                id="min-checkout"
                                type="number"
                                min={1}
                                max={240}
                                value={settings.min_checkout_interval_minutes}
                                onChange={(e) =>
                                    updateSetting(
                                        'min_checkout_interval_minutes',
                                        Math.max(1, Number(e.target.value) || 5)
                                    )
                                }
                            />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="timezone">Zona Horaria</Label>
                            <select
                                id="timezone"
                                value={settings.timezone}
                                onChange={(e) => updateSetting('timezone', e.target.value)}
                                className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm"
                            >
                                {TIMEZONES.map((tz) => (
                                    <option key={tz.value} value={tz.value}>
                                        {tz.label}
                                    </option>
                                ))}
                            </select>
                        </div>
                        <div className="space-y-2 sm:col-span-2">
                            <Label htmlFor="expected-checkout">Hora de Salida Esperada</Label>
                            <Input
                                id="expected-checkout"
                                type="time"
                                value={settings.expected_check_out_time}
                                onChange={(e) => updateSetting('expected_check_out_time', e.target.value)}
                            />
                            <p className="text-xs text-muted-foreground">
                                Si un empleado marca salida antes de esta hora, se registra como salida anticipada.
                            </p>
                        </div>
                    </div>
                </CardContent>
            </Card>

            <Card>
                <CardHeader>
                    <CardTitle>Reconocimiento Facial</CardTitle>
                    <CardDescription>Ajustes de sensibilidad y seguridad biométrica.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                    <div className="space-y-4">
                        <div className="flex justify-between">
                            <Label htmlFor="threshold">
                                Umbral de Confianza{' '}
                                <span className="font-mono-num">
                                    ({Math.round(settings.recognition_threshold * 100)}%)
                                </span>
                            </Label>
                            <span className="text-xs text-muted-foreground">Más alto = Más estricto</span>
                        </div>
                        <Slider
                            id="threshold"
                            min={0.4}
                            max={0.9}
                            step={0.05}
                            value={[settings.recognition_threshold]}
                            onValueChange={(vals: number[]) => updateSetting('recognition_threshold', vals[0])}
                        />
                        <p className="text-xs text-muted-foreground">
                            Valor recomendado: 60%. Aumentar si hay falsos positivos. Disminuir si no reconoce a
                            empleados registrados.
                        </p>
                    </div>
                </CardContent>
            </Card>

            <Card>
                <CardHeader>
                    <CardTitle>Notificaciones y Alertas</CardTitle>
                    <CardDescription>Preferencias de alertas y reportes operativos.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                    <div className="flex items-center justify-between space-x-2">
                        <Label htmlFor="email-notif" className="flex flex-col space-y-1">
                            <span>Notificaciones por Email</span>
                            <span className="font-normal text-xs text-muted-foreground">
                                Recibir resúmenes diarios de asistencia.
                            </span>
                        </Label>
                        <Switch
                            id="email-notif"
                            checked={settings.email_notifications}
                            onCheckedChange={(checked: boolean) => updateSetting('email_notifications', checked)}
                        />
                    </div>

                    <div className="flex items-center justify-between space-x-2">
                        <Label htmlFor="realtime-alerts" className="flex flex-col space-y-1">
                            <span>Alertas en Tiempo Real</span>
                            <span className="font-normal text-xs text-muted-foreground">
                                Mostrar avisos cuando se detecta un intento de acceso no reconocido.
                            </span>
                        </Label>
                        <Switch
                            id="realtime-alerts"
                            checked={settings.realtime_alerts}
                            onCheckedChange={(checked: boolean) => updateSetting('realtime_alerts', checked)}
                        />
                    </div>

                    <div className="flex items-center justify-between space-x-2">
                        <Label htmlFor="reports" className="flex flex-col space-y-1">
                            <span>Reportes Semanales</span>
                            <span className="font-normal text-xs text-muted-foreground">
                                Preparar consolidado semanal para nómina los lunes.
                            </span>
                        </Label>
                        <Switch
                            id="reports"
                            checked={settings.weekly_reports}
                            onCheckedChange={(checked: boolean) => updateSetting('weekly_reports', checked)}
                        />
                    </div>
                </CardContent>
                <CardFooter className="bg-muted/50 p-4 flex justify-end rounded-b-lg">
                    <Button onClick={handleSave} disabled={saving} className="w-full sm:w-auto">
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
                </CardFooter>
            </Card>
        </div>
    );
}

import { useState, useEffect, useRef } from 'react';
import { Scan, CheckCircle2, XCircle, Clock, User, Power, Camera, KeyRound, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../services/api';

type ScanStatus = 'idle' | 'scanning' | 'success' | 'error';

interface RecentActivity {
  id: string | number;
  name: string;
  eventLabel: string;
  detail: string;
  time: string;
  status: 'success' | 'error';
}

const CAMERA_STORAGE_KEY = 'atempo_scanner_camera_active';
const AUTOSCAN_STORAGE_KEY = 'atempo_scanner_auto_scan';

export function ScannerView() {
  const [scanStatus, setScanStatus] = useState<ScanStatus>('idle');
  const [scanResult, setScanResult] = useState<{ name: string; time: string; detail: string } | null>(null);
  const [recentActivity, setRecentActivity] = useState<RecentActivity[]>([]);
  const [cameraActive, setCameraActive] = useState<boolean>(() => {
    const saved = localStorage.getItem(CAMERA_STORAGE_KEY);
    return saved === null ? true : saved === 'true';
  });
  const [autoScan, setAutoScan] = useState<boolean>(() => {
    const saved = localStorage.getItem(AUTOSCAN_STORAGE_KEY);
    return saved === null ? true : saved === 'true';
  });
  const [liveTime, setLiveTime] = useState(() =>
    new Date().toLocaleTimeString('es-ES', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    })
  );
  const [pinModeOpen, setPinModeOpen] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinSubmitting, setPinSubmitting] = useState(false);

  useEffect(() => {
    localStorage.setItem(CAMERA_STORAGE_KEY, String(cameraActive));
  }, [cameraActive]);

  useEffect(() => {
    localStorage.setItem(AUTOSCAN_STORAGE_KEY, String(autoScan));
  }, [autoScan]);

  useEffect(() => {
    const t = setInterval(() => {
      setLiveTime(
        new Date().toLocaleTimeString('es-ES', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        })
      );
    }, 1000);
    return () => clearInterval(t);
  }, []);

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const autoScanIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Iniciar / detener cámara respetando preferencia del usuario y evitando fugas al cambiar de vista
  useEffect(() => {
    let stream: MediaStream | null = null;
    let cancelled = false;

    const startCamera = async () => {
      try {
        const mediaStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' } });
        if (cancelled) {
          mediaStream.getTracks().forEach((track) => track.stop());
          return;
        }
        stream = mediaStream;
        if (videoRef.current) {
          videoRef.current.srcObject = mediaStream;
        }
      } catch (err) {
        if (cancelled) return;
        console.error('Error accessing camera:', err);
        setCameraActive(false);
        toast.error('No se pudo acceder a la cámara');
      }
    };

    if (cameraActive) {
      startCamera();
    } else if (videoRef.current) {
      videoRef.current.srcObject = null;
    }

    return () => {
      cancelled = true;
      if (stream) {
        stream.getTracks().forEach((track) => track.stop());
      }
      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }
    };
  }, [cameraActive]);

  // Auto-scan cada 5 segundos
  useEffect(() => {
    if (autoScan && cameraActive && scanStatus === 'idle') {
      autoScanIntervalRef.current = setInterval(() => {
        if (videoRef.current && canvasRef.current) {
          startScan();
        }
      }, 5000);
    }

    return () => {
      if (autoScanIntervalRef.current) {
        clearInterval(autoScanIntervalRef.current);
      }
    };
  }, [autoScan, cameraActive, scanStatus]);

  const startScan = async () => {
    if (!videoRef.current || !canvasRef.current || !cameraActive) return;

    setScanStatus('scanning');
    setScanResult(null);

    const context = canvasRef.current.getContext('2d');
    if (context && videoRef.current) {
      canvasRef.current.width = videoRef.current.videoWidth;
      canvasRef.current.height = videoRef.current.videoHeight;
      context.drawImage(videoRef.current, 0, 0);

      const imageData = canvasRef.current.toDataURL('image/jpeg');

      try {
        const base64Image = imageData.split(',')[1];
        const result = await api.recognizeFace(base64Image);

        if (result.recognized) {
          const time = new Date().toLocaleTimeString('es-ES', {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit'
          });

          const isCheckOut = result.event_type === 'CHECK_OUT';
          const eventLabel = isCheckOut ? 'Salida' : 'Entrada';
          const detail =
            result.message ||
            (isCheckOut && result.worked_hours != null
              ? `Salida (${result.worked_hours.toFixed(2)} h)`
              : result.punctuality_status === 'LATE'
                ? `Tardanza (+${result.late_minutes} min)`
                : 'A tiempo');

          setScanStatus('success');
          setScanResult({ name: result.name || 'Desconocido', time, detail });

          const newActivity: RecentActivity = {
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            name: result.name || 'Desconocido',
            eventLabel,
            detail,
            time,
            status: 'success'
          };
          setRecentActivity(prev => [newActivity, ...prev.slice(0, 9)]);

          toast.success(`${result.name}: ${detail}`);
          setTimeout(() => setScanStatus('idle'), 3000);
        } else {
          setScanStatus('error');
          toast.error('Rostro no reconocido');
          setTimeout(() => setScanStatus('idle'), 3000);
        }
      } catch (error: any) {
        console.error("Scan error:", error);
        setScanStatus('error');
        const status = error?.response?.status;
        if (status === 401) {
          setAutoScan(false);
          toast.error('Sesión expirada. Inicia sesión nuevamente en la terminal.');
        } else if (status === 429) {
          toast.warning('Demasiados escaneos seguidos. Espera unos segundos.');
        } else {
          toast.error('No se pudo conectar con el servicio de reconocimiento.');
        }
        setTimeout(() => setScanStatus('idle'), 3000);
      }
    }
  };

  const handlePinCheckIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{4,6}$/.test(pinInput.trim())) {
      toast.warning('Ingresa un PIN numérico de 4 a 6 dígitos');
      return;
    }

    try {
      setPinSubmitting(true);
      const result = await api.recognizeByPin(pinInput.trim());
      if (result.recognized) {
        const time = new Date().toLocaleTimeString('es-ES', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        });
        const isCheckOut = result.event_type === 'CHECK_OUT';
        const eventLabel = isCheckOut ? 'Salida (PIN)' : 'Entrada (PIN)';
        const detail =
          result.message ||
          (isCheckOut && result.worked_hours != null
            ? `Salida (${result.worked_hours.toFixed(2)} h)`
            : result.punctuality_status === 'LATE'
              ? `Tardanza (+${result.late_minutes} min)`
              : 'A tiempo');

        setScanStatus('success');
        setScanResult({ name: result.name || 'Desconocido', time, detail });
        setRecentActivity((prev) => [
          {
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            name: result.name || 'Desconocido',
            eventLabel,
            detail,
            time,
            status: 'success',
          },
          ...prev.slice(0, 9),
        ]);
        toast.success(`${result.name}: ${detail}`);
        setPinInput('');
        setPinModeOpen(false);
        setTimeout(() => setScanStatus('idle'), 3000);
      } else {
        setScanStatus('error');
        toast.error(result.message || 'PIN no reconocido');
        setTimeout(() => setScanStatus('idle'), 3000);
      }
    } catch (error: any) {
      const status = error?.response?.status;
      if (status === 429) {
        toast.warning('Demasiados intentos de PIN. Espera un minuto.');
      } else {
        toast.error('No se pudo validar el PIN.');
      }
    } finally {
      setPinSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-[var(--card)] rounded-xl shadow-sm p-6 border border-[var(--border)]">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div>
            <h2 className="text-2xl font-semibold text-[var(--foreground)]">Validación de Escáner</h2>
            <p className="text-[var(--foreground-secondary)] mt-1">Escanea empleados automáticamente cada 5 segundos</p>
          </div>
          <div className="flex items-center gap-3">
            <span className="font-mono-num px-3.5 py-2 rounded-[10px] bg-[var(--secondary)] border border-[var(--border)] text-sm font-semibold text-[var(--foreground)]">
              {liveTime}
            </span>
            <div
              className={`flex items-center gap-2 px-3.5 py-2 rounded-[10px] border ${
                cameraActive
                  ? 'bg-[var(--success-bg)] border-[var(--success-border)]'
                  : 'bg-[var(--destructive-bg)] border-[var(--destructive-border)]'
              }`}
            >
              <div
                className={`w-2 h-2 rounded-full ${
                  cameraActive ? 'bg-[var(--success)]' : 'bg-[var(--destructive)]'
                }`}
              ></div>
              <span
                className={`text-xs font-semibold ${
                  cameraActive ? 'text-[var(--success)]' : 'text-[var(--destructive)]'
                }`}
              >
                {cameraActive ? 'Cámara Activa' : 'Cámara Inactiva'}
              </span>
            </div>
          </div>
        </div>

        {/* Controls */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mt-4">
          <button
            onClick={() => setCameraActive(!cameraActive)}
            className={`btn-press min-h-[44px] flex items-center justify-center gap-2 px-4 py-2.5 rounded-[10px] font-semibold text-sm ${
              cameraActive
                ? 'bg-[var(--destructive)] hover:opacity-90 text-[var(--destructive-foreground)]'
                : 'bg-[var(--success)] hover:opacity-90 text-[var(--success-foreground)]'
            }`}
          >
            <Power size={18} />
            {cameraActive ? 'Apagar Cámara' : 'Encender Cámara'}
          </button>

          <label className="min-h-[44px] flex items-center gap-2.5 px-4 py-2.5 bg-[var(--secondary)] border border-[var(--border)] rounded-[10px] cursor-pointer hover:border-[var(--foreground-secondary)]/40 transition-colors duration-150">
            <input
              type="checkbox"
              checked={autoScan}
              onChange={(e) => setAutoScan(e.target.checked)}
              className="w-4 h-4 accent-[var(--primary)]"
            />
            <span className="text-sm font-medium text-[var(--foreground)]">Escaneo Automático</span>
          </label>

          <button
            type="button"
            onClick={() => setPinModeOpen((prev) => !prev)}
            className="btn-press min-h-[44px] flex items-center justify-center gap-2 px-4 py-2.5 rounded-[10px] font-semibold text-sm bg-[var(--card)] border border-[var(--border)] text-[var(--foreground)] hover:bg-[var(--secondary)]"
          >
            <KeyRound size={17} />
            {pinModeOpen ? 'Ocultar PIN' : 'Marcar con PIN'}
          </button>
        </div>

        {pinModeOpen && (
          <form
            onSubmit={handlePinCheckIn}
            className="mt-4 p-4 rounded-xl bg-[var(--secondary)] border border-[var(--border)] flex flex-col sm:flex-row items-stretch sm:items-center gap-3"
          >
            <input
              type="password"
              inputMode="numeric"
              maxLength={6}
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="Ingresa tu PIN personal (4-6 dígitos)"
              className="font-mono-num flex-1 min-h-[44px] px-4 py-2 bg-[var(--card)] border border-[var(--border)] rounded-[10px] text-sm text-[var(--foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
            />
            <button
              type="submit"
              disabled={pinSubmitting}
              className="btn-press min-h-[44px] px-5 py-2 rounded-[10px] bg-[var(--primary)] text-[var(--primary-foreground)] hover:bg-[var(--primary-hover)] text-sm font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {pinSubmitting && <Loader2 size={16} className="animate-spin" />}
              Registrar por PIN
            </button>
          </form>
        )}
      </div>

      {/* Camera Viewport */}
      <div className="bg-[var(--card)] rounded-xl overflow-hidden border border-[var(--border)]">
        <div className="relative w-full aspect-[4/3] sm:aspect-video bg-[#0C0A09] rounded-xl overflow-hidden">
          {cameraActive ? (
            <>
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="w-full h-full object-cover transform scale-x-[-1]"
              />
              <canvas ref={canvasRef} className="hidden" />

              {/* Face Guide Overlay (responsive to mobile 390px and desktop) */}
              <div className="absolute inset-0 pointer-events-none flex items-center justify-center p-4">
                <div className="border-2 border-white/40 h-[74%] aspect-[3/4] max-w-[260px] rounded-[50%] relative">
                  <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap bg-black/70 text-white text-xs px-2.5 py-1 rounded-full">
                    Posicione su rostro aquí
                  </div>
                </div>
              </div>

              {/* Scanning Reticle & GPU-composited Beam */}
              {scanStatus === 'scanning' && (
                <div className="absolute inset-0 flex items-center justify-center p-4">
                  <div className="relative h-[74%] aspect-square max-w-[280px] overflow-hidden rounded-xl border-2 border-[var(--primary)]">
                    <div className="scanner-beam absolute inset-0 flex items-center">
                      <div className="w-full h-0.5 bg-[var(--primary)]" />
                    </div>
                  </div>
                </div>
              )}

              {/* Success */}
              {scanStatus === 'success' && scanResult && (
                <div className="absolute inset-0 bg-[var(--success)]/25 backdrop-blur-sm flex items-center justify-center">
                  <div className="text-center px-4">
                    <CheckCircle2 size={56} className="text-[var(--success)] mx-auto mb-3" />
                    <p className="text-white text-xl font-semibold">{scanResult.name}</p>
                    <p className="text-white/90 text-sm mt-1">{scanResult.detail}</p>
                    <p className="font-mono-num text-white/75 text-xs mt-1">{scanResult.time}</p>
                  </div>
                </div>
              )}

              {/* Error */}
              {scanStatus === 'error' && (
                <div className="absolute inset-0 bg-[var(--destructive)]/25 backdrop-blur-sm flex items-center justify-center">
                  <div className="text-center px-4">
                    <XCircle size={64} className="text-[var(--destructive)] mx-auto mb-4" />
                    <p className="text-white text-xl font-semibold">No Detectado</p>
                    <p className="text-white/80 text-sm mt-1">Intenta de nuevo</p>
                  </div>
                </div>
              )}

              {/* Manual Scan Button */}
              {scanStatus === 'idle' && !autoScan && (
                <div className="absolute inset-x-0 bottom-6 flex items-center justify-center">
                  <button
                    onClick={startScan}
                    className="btn-press px-6 py-3 bg-[var(--primary)] text-[var(--primary-foreground)] rounded-[12px] hover:bg-[var(--primary-hover)] flex items-center gap-2 font-semibold text-sm"
                  >
                    <Scan size={18} />
                    Escanear
                  </button>
                </div>
              )}
            </>
          ) : (
            <div className="w-full h-full flex items-center justify-center flex-col gap-4 bg-[var(--secondary)]">
              <Camera size={64} className="text-[var(--foreground-secondary)] opacity-50" />
              <p className="text-[var(--foreground-secondary)]">Cámara apagada</p>
            </div>
          )}
        </div>
      </div>

      {/* Activity Section */}
      <div className="grid lg:grid-cols-3 gap-6">
        {/* Current Status Card */}
        <div className="bg-[var(--card)] rounded-xl shadow-sm p-6 border border-[var(--border)]">
          <h3 className="text-lg font-semibold text-[var(--foreground)] mb-4">Estado Actual</h3>
          <div className="text-center py-6">
            {scanStatus === 'idle' && (
              <div>
                <Scan className="text-[var(--primary)] mx-auto mb-3" size={32} />
                <p className="text-[var(--foreground-secondary)]">Listo para escanear</p>
              </div>
            )}
            {scanStatus === 'scanning' && (
              <div>
                <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-[var(--primary)]"></div>
                <p className="text-[var(--primary)] mt-3 font-medium">Escaneando...</p>
              </div>
            )}
            {scanStatus === 'success' && scanResult && (
              <div>
                <CheckCircle2 className="text-[var(--success)] mx-auto mb-3" size={32} />
                <p className="text-[var(--success)] font-bold text-lg">{scanResult.name}</p>
                <p className="text-[var(--foreground-secondary)] text-sm mt-1">{scanResult.time}</p>
              </div>
            )}
            {scanStatus === 'error' && (
              <div>
                <XCircle className="text-[var(--destructive)] mx-auto mb-3" size={32} />
                <p className="text-[var(--destructive)] font-medium">No Detectado</p>
              </div>
            )}
          </div>
        </div>

        {/* Recent Detections */}
        <div className="lg:col-span-2 bg-[var(--card)] rounded-xl shadow-sm overflow-hidden border border-[var(--border)]">
          <div className="p-6 border-b border-[var(--border)]">
            <h3 className="text-lg font-semibold text-[var(--foreground)]">Detecciones Recientes</h3>
          </div>
          <div className="divide-y divide-[var(--border)]">
            {recentActivity.length === 0 ? (
              <div className="p-6 text-center text-[var(--foreground-secondary)]">
                <Clock size={24} className="mx-auto mb-2 opacity-50" />
                <p>Sin detecciones aún</p>
              </div>
            ) : (
              recentActivity.map((activity) => (
                <div key={activity.id} className="p-4 hover:bg-[var(--secondary)] transition-colors">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-[var(--secondary)] border border-[var(--border)] flex items-center justify-center text-[var(--foreground)] font-semibold text-sm">
                        {activity.name.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <p className="font-semibold text-[var(--foreground)]">{activity.name}</p>
                        <p className="text-xs text-[var(--foreground-secondary)]">
                          {activity.eventLabel} · {activity.detail}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="font-mono-num text-sm text-[var(--foreground)]">{activity.time}</p>
                      {activity.status === 'success' ? (
                        <CheckCircle2 size={18} className="text-[var(--success)] ml-auto" />
                      ) : (
                        <XCircle size={18} className="text-[var(--destructive)] ml-auto" />
                      )}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
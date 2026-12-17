import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { Calendar, Clock, FileCheck2, Loader2, X } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../services/api';

interface StaffOption {
  id: string;
  name: string;
  department_name?: string | null;
}

interface ManualAttendanceModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export function ManualAttendanceModal({ open, onClose, onSuccess }: ManualAttendanceModalProps) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [users, setUsers] = useState<StaffOption[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [userId, setUserId] = useState('');
  const [date, setDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [entryType, setEntryType] = useState<'CHECK_IN_OUT' | 'JUSTIFIED_ABSENCE'>('CHECK_IN_OUT');
  const [checkInTime, setCheckInTime] = useState('09:00');
  const [checkOutTime, setCheckOutTime] = useState('18:00');
  const [reason, setReason] = useState('');

  useEffect(() => {
    if (!open) return;
    setLoadingUsers(true);
    api
      .getUsers()
      .then((data) => {
        const list = Array.isArray(data) ? data : [];
        setUsers(list);
        if (list.length > 0 && !userId) {
          setUserId(list[0].id);
        }
      })
      .catch(() => toast.error('No se pudo cargar la lista de empleados'))
      .finally(() => setLoadingUsers(false));
  }, [open]);

  useEffect(() => {
    if (!open || !cardRef.current) return;
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;
    gsap.fromTo(
      cardRef.current,
      { opacity: 0, y: 12, scale: 0.98 },
      { opacity: 1, y: 0, scale: 1, duration: 0.22, ease: 'power2.out' }
    );
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, submitting, onClose]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userId) {
      toast.warning('Selecciona un empleado');
      return;
    }
    if (reason.trim().length < 3) {
      toast.warning('Ingresa un motivo de al menos 3 caracteres');
      return;
    }
    if (entryType === 'CHECK_IN_OUT') {
      if (!checkInTime && !checkOutTime) {
        toast.warning('Indica al menos la hora de entrada o de salida');
        return;
      }
      if (checkInTime && checkOutTime && checkOutTime <= checkInTime) {
        toast.warning('La hora de salida debe ser posterior a la entrada');
        return;
      }
    }

    try {
      setSubmitting(true);
      await api.recordManualAttendance({
        user_id: userId,
        date,
        entry_type: entryType,
        check_in_time: entryType === 'CHECK_IN_OUT' && checkInTime ? checkInTime : undefined,
        check_out_time: entryType === 'CHECK_IN_OUT' && checkOutTime ? checkOutTime : undefined,
        reason: reason.trim(),
      });
      toast.success(
        entryType === 'JUSTIFIED_ABSENCE'
          ? 'Ausencia justificada registrada'
          : 'Fichada manual guardada'
      );
      setReason('');
      onSuccess();
      onClose();
    } catch (err: any) {
      const detail = err?.response?.data?.detail || err?.message || 'Error al guardar la fichada';
      toast.error(typeof detail === 'string' ? detail : 'No se pudo guardar la fichada');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="manual-attendance-title"
    >
      <div
        ref={cardRef}
        className="w-full max-w-lg bg-[var(--card)] border border-[var(--border)] rounded-2xl shadow-xl overflow-hidden"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--border)]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[var(--primary)]/10 text-[var(--primary)] flex items-center justify-center">
              <FileCheck2 size={18} />
            </div>
            <div>
              <h3 id="manual-attendance-title" className="text-lg font-semibold text-[var(--foreground)]">
                Fichada Manual / Justificación
              </h3>
              <p className="text-xs text-[var(--foreground-secondary)]">
                Corrige horarios o justifica una ausencia con trazabilidad
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="btn-press min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-[var(--foreground-secondary)] hover:text-[var(--foreground)] hover:bg-[var(--secondary)]"
            aria-label="Cerrar modal"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-[var(--foreground)] mb-1.5">
              Empleado
            </label>
            <select
              value={userId}
              onChange={(e) => setUserId(e.target.value)}
              disabled={loadingUsers || submitting}
              className="w-full min-h-[44px] px-3 py-2 bg-[var(--secondary)] border border-[var(--border)] rounded-xl text-sm text-[var(--foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
            >
              {users.length === 0 ? (
                <option value="">Sin empleados activos</option>
              ) : (
                users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} {u.department_name ? `· ${u.department_name}` : ''}
                  </option>
                ))
              )}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-[var(--foreground)] mb-1.5">
                Tipo de registro
              </label>
              <div className="grid grid-cols-2 gap-1.5 p-1 bg-[var(--secondary)] rounded-xl border border-[var(--border)]">
                <button
                  type="button"
                  onClick={() => setEntryType('CHECK_IN_OUT')}
                  className={`min-h-[38px] px-2.5 rounded-lg text-xs font-semibold transition-colors ${
                    entryType === 'CHECK_IN_OUT'
                      ? 'bg-[var(--primary)] text-[var(--primary-foreground)]'
                      : 'text-[var(--foreground-secondary)] hover:text-[var(--foreground)]'
                  }`}
                >
                  Horario
                </button>
                <button
                  type="button"
                  onClick={() => setEntryType('JUSTIFIED_ABSENCE')}
                  className={`min-h-[38px] px-2.5 rounded-lg text-xs font-semibold transition-colors ${
                    entryType === 'JUSTIFIED_ABSENCE'
                      ? 'bg-[var(--primary)] text-[var(--primary-foreground)]'
                      : 'text-[var(--foreground-secondary)] hover:text-[var(--foreground)]'
                  }`}
                >
                  Justificar falta
                </button>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-[var(--foreground)] mb-1.5">
                <span className="inline-flex items-center gap-1.5">
                  <Calendar size={14} /> Fecha
                </span>
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
                className="w-full min-h-[44px] px-3 py-2 bg-[var(--secondary)] border border-[var(--border)] rounded-xl text-sm text-[var(--foreground)]"
              />
            </div>
          </div>

          {entryType === 'CHECK_IN_OUT' && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-[var(--foreground)] mb-1.5">
                  <span className="inline-flex items-center gap-1.5">
                    <Clock size={14} /> Entrada (opcional)
                  </span>
                </label>
                <input
                  type="time"
                  value={checkInTime}
                  onChange={(e) => setCheckInTime(e.target.value)}
                  className="font-mono-num w-full min-h-[44px] px-3 py-2 bg-[var(--secondary)] border border-[var(--border)] rounded-xl text-sm text-[var(--foreground)]"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[var(--foreground)] mb-1.5">
                  <span className="inline-flex items-center gap-1.5">
                    <Clock size={14} /> Salida (opcional)
                  </span>
                </label>
                <input
                  type="time"
                  value={checkOutTime}
                  onChange={(e) => setCheckOutTime(e.target.value)}
                  className="font-mono-num w-full min-h-[44px] px-3 py-2 bg-[var(--secondary)] border border-[var(--border)] rounded-xl text-sm text-[var(--foreground)]"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-[var(--foreground)] mb-1.5">
              Motivo / Observación (obligatorio)
            </label>
            <textarea
              rows={2}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={
                entryType === 'JUSTIFIED_ABSENCE'
                  ? 'Ej. Descanso médico, permiso por trámite personal...'
                  : 'Ej. Olvidó marcar salida al finalizar turno...'
              }
              required
              minLength={3}
              maxLength={300}
              className="w-full px-3 py-2.5 bg-[var(--secondary)] border border-[var(--border)] rounded-xl text-sm text-[var(--foreground)] placeholder:text-[var(--foreground-tertiary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="btn-press min-h-[44px] px-4 py-2 rounded-xl border border-[var(--border)] bg-[var(--card)] text-sm font-medium text-[var(--foreground)] hover:bg-[var(--secondary)]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting || users.length === 0}
              className="btn-press min-h-[44px] px-5 py-2 rounded-xl bg-[var(--primary)] text-[var(--primary-foreground)] hover:bg-[var(--primary-hover)] text-sm font-semibold inline-flex items-center gap-2 disabled:opacity-50"
            >
              {submitting && <Loader2 size={16} className="animate-spin" />}
              Guardar registro
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

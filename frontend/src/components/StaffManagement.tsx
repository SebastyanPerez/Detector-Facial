import { useState, useEffect, useRef } from 'react';
import { Search, Plus, CheckCircle2, XCircle, Clock, X, Camera, User, Power, Trash2, KeyRound } from 'lucide-react';
import { toast } from 'sonner';
import { Skeleton } from './ui/skeleton';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from './ui/alert-dialog';
import { api } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { useOrg } from '../contexts/OrgContext';

interface Staff {
  id: string | number;
  name: string;
  employee_id?: string;
  role: string;
  department: string;
  biometricStatus: 'enrolled' | 'pending' | 'failed';
  email: string;
  phone: string;
  hasPin?: boolean;
  enrolledDate?: string;
}

interface FormData {
  name: string;
  role: string;
  department_id: string;
  email: string;
  phone: string;
  employee_id: string;
  pin: string;
}

export function StaffManagement() {
  const { user } = useAuth();
  const { departments } = useOrg();
  const [searchQuery, setSearchQuery] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [pinModalStaff, setPinModalStaff] = useState<Staff | null>(null);
  const [pinDraft, setPinDraft] = useState('');
  const [savingPin, setSavingPin] = useState(false);
  const [showEnrollmentModal, setShowEnrollmentModal] = useState(false);
  const [enrollmentStep, setEnrollmentStep] = useState(1);
  const [cameraActive, setCameraActive] = useState(false);
  const [captureProgress, setCaptureProgress] = useState(0);
  const [isCapturing, setIsCapturing] = useState(false);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [formData, setFormData] = useState<FormData>({
    name: '',
    role: '',
    department_id: '',
    email: '',
    phone: '',
    employee_id: '',
    pin: '',
  });


  const [staffData, setStaffData] = useState<Staff[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [registering, setRegistering] = useState(false);
  const [staffToDelete, setStaffToDelete] = useState<Staff | null>(null);

  // Cerrar modal de registro con Escape
  useEffect(() => {
    if (!showEnrollmentModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !registering) {
        handleCloseModal();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showEnrollmentModal, registering]);

  // Cargar empleados al montar el componente
  useEffect(() => {
    loadStaff();
  }, [user]);

  const stopCameraStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current?.srcObject) {
      const attached = videoRef.current.srcObject as MediaStream;
      attached.getTracks().forEach((track) => track.stop());
      videoRef.current.srcObject = null;
    }
  };

  // Manejar cámara al cambiar modal/paso/cameraActive y evitar fugas de MediaStream
  useEffect(() => {
    let cancelled = false;

    const startStream = async () => {
      try {
        const mediaStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' } });
        if (cancelled) {
          mediaStream.getTracks().forEach((track) => track.stop());
          return;
        }
        streamRef.current = mediaStream;
        if (videoRef.current) {
          videoRef.current.srcObject = mediaStream;
        }
      } catch (err) {
        if (cancelled) return;
        console.error('Error accessing camera:', err);
        toast.error('No se pudo acceder a la cámara');
        setCameraActive(false);
      }
    };

    if (showEnrollmentModal && enrollmentStep === 2 && cameraActive) {
      startStream();
    } else {
      stopCameraStream();
    }

    return () => {
      cancelled = true;
      stopCameraStream();
    };
  }, [showEnrollmentModal, enrollmentStep, cameraActive]);

  const loadStaff = async () => {
    try {
      setLoading(true);
      const users = await api.getUsers();
      const formattedStaff: Staff[] = users.map((apiUser: any, idx: number) => ({
        id: apiUser.id || idx,
        name: apiUser.name || 'Sin Nombre',
        employee_id: apiUser.employee_id || '',
        role: apiUser.role || 'Staff',
        department: apiUser.department_name || apiUser.department || 'Sin asignar',
        biometricStatus: 'enrolled',
        email: apiUser.email || '',
        phone: apiUser.phone || '',
        hasPin: Boolean(apiUser.has_pin || apiUser.pin),
        enrolledDate: apiUser.created_at?.split('T')[0] || new Date().toISOString().split('T')[0],
      }));
      setStaffData(formattedStaff);
      setError(null);
    } catch (err) {
      console.error('Error loading staff:', err);
      toast.error('No se pudieron cargar los empleados');
      setError('No se pudieron cargar los empleados.');
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleNextStep = async () => {
    if (enrollmentStep === 1) {
      if (!formData.name.trim()) {
        toast.warning('Por favor ingresa un nombre');
        return;
      }
      setEnrollmentStep(2);
      setCameraActive(true);
    } else if (enrollmentStep === 2) {
      if (!cameraActive) {
        toast.warning('Por favor enciende la cámara');
        return;
      }
      await captureFaceImage();
    }
  };

  const captureFaceImage = async () => {
    if (!videoRef.current || !canvasRef.current) return;

    try {
      const context = canvasRef.current.getContext('2d');
      if (context && videoRef.current.videoWidth) {
        canvasRef.current.width = videoRef.current.videoWidth;
        canvasRef.current.height = videoRef.current.videoHeight;
        context.drawImage(videoRef.current, 0, 0);

        setIsCapturing(true);
        setCaptureProgress(0);

        // Store image immediately
        const imageData = canvasRef.current.toDataURL('image/jpeg');
        setCapturedImage(imageData);

        let progress = 0;
        const interval = setInterval(() => {
          progress += 25;
          setCaptureProgress(progress);
          if (progress >= 100) {
            clearInterval(interval);
            setIsCapturing(false);
            setCameraActive(false);
            stopCameraStream();
            setEnrollmentStep(3);
          }
        }, 300);
      }
    } catch (err) {
      console.error('Error capturing image:', err);
      toast.error('Error al capturar la imagen');
    }
  };

  const handleCloseModal = () => {
    setShowEnrollmentModal(false);
    setEnrollmentStep(1);
    setCameraActive(false);
    setCaptureProgress(0);
    setIsCapturing(false);
    setCapturedImage(null);
    setRegistering(false);
    setFormData({
      name: '',
      role: '',
      department_id: '',
      email: '',
      phone: '',
      employee_id: '',
      pin: '',
    });

    stopCameraStream();
  };

  const handleComplete = async () => {
    if (!capturedImage) {
      toast.error("No hay imagen capturada");
      return;
    }

    try {
      setRegistering(true);
      // Remove header if present
      const base64Image = capturedImage.includes(',') ? capturedImage.split(',')[1] : capturedImage;

      const result = await api.registerFace({
        name: formData.name,
        image: base64Image,
        employee_id: formData.employee_id || undefined,
        department_id: formData.department_id || undefined,
        role: formData.role || 'Staff',
        email: formData.email || undefined,
        phone: formData.phone || undefined,
        pin: formData.pin.trim() || undefined,
      });

      if (result.id) {
        const selectedDept = departments.find((d) => d.id === formData.department_id);
        const newStaff: Staff = {
          id: result.id,
          name: result.name || formData.name,
          employee_id: result.employee_id || formData.employee_id,
          role: result.role || formData.role || 'Staff',
          department: result.department_name || selectedDept?.name || 'Sin asignar',
          biometricStatus: 'enrolled',
          email: result.email || formData.email,
          phone: result.phone || formData.phone,
          enrolledDate: new Date().toISOString().split('T')[0],
        };
        setStaffData([newStaff, ...staffData]);
        handleCloseModal();
        toast.success('Empleado registrado exitosamente');
      }
    } catch (err: any) {
      console.error('Error registering employee:', err);
      toast.error(`Error al registrar: ${err.response?.data?.detail || 'Error de conexión'}`);
    } finally {
      setRegistering(false);
    }
  };

  const confirmDeleteStaff = async () => {
    if (!staffToDelete) return;
    const target = staffToDelete;
    setStaffToDelete(null);
    try {
      await api.deleteUser(target.id || target.name);
      setStaffData((prev) => prev.filter((item) => item.id !== target.id));
      toast.success(`Empleado ${target.name} eliminado`);
    } catch (err: any) {
      console.error('Error deleting employee:', err);
      toast.error(`No se pudo eliminar: ${err.response?.data?.detail || 'Error de conexión'}`);
    }
  };

  const handleSaveStaffPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pinModalStaff) return;
    const clean = pinDraft.trim();
    if (clean && !/^\d{4,6}$/.test(clean)) {
      toast.warning('El PIN debe tener entre 4 y 6 dígitos numéricos');
      return;
    }
    try {
      setSavingPin(true);
      await api.updateUserPin(String(pinModalStaff.id), clean || null);
      setStaffData((prev) =>
        prev.map((item) =>
          item.id === pinModalStaff.id ? { ...item, hasPin: Boolean(clean) } : item
        )
      );
      toast.success(clean ? `PIN actualizado para ${pinModalStaff.name}` : `PIN eliminado para ${pinModalStaff.name}`);
      setPinModalStaff(null);
      setPinDraft('');
    } catch (err: any) {
      const detail = err?.response?.data?.detail || err?.message || 'No se pudo actualizar el PIN';
      toast.error(typeof detail === 'string' ? detail : 'No se pudo actualizar el PIN');
    } finally {
      setSavingPin(false);
    }
  };

  const filteredStaff = staffData.filter(staff => {
    const matchesSearch =
      (staff.name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (staff.role || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (staff.department || '').toLowerCase().includes(searchQuery.toLowerCase());
    const matchesDept = !departmentFilter || staff.department === departmentFilter;
    return matchesSearch && matchesDept;
  });

  const getBiometricStatusBadge = (status: string) => {
    const configs: Record<string, { bg: string; border: string; icon: typeof CheckCircle2; color: string; label: string }> = {
      enrolled: {
        bg: 'bg-[var(--success-bg)]',
        border: 'border-[var(--success-border)]',
        icon: CheckCircle2,
        color: 'text-[var(--success)]',
        label: 'Inscrito',
      },
      pending: {
        bg: 'bg-[var(--warning-bg)]',
        border: 'border-[var(--warning-border)]',
        icon: Clock,
        color: 'text-[var(--warning)]',
        label: 'Pendiente',
      },
      failed: {
        bg: 'bg-[var(--destructive-bg)]',
        border: 'border-[var(--destructive-border)]',
        icon: XCircle,
        color: 'text-[var(--destructive)]',
        label: 'Fallido',
      },
    };

    const config = configs[status] || configs.pending;
    const Icon = config.icon;

    return (
      <div className={`inline-flex items-center gap-1.5 px-3 py-1.5 ${config.bg} border ${config.border} rounded-lg`}>
        <Icon size={14} className={config.color} />
        <span className={`text-xs font-medium ${config.color}`}>{config.label}</span>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header Section */}
      <div className="bg-[var(--card)] rounded-2xl border border-[var(--border)] shadow-sm p-4 sm:p-5">
        <div className="flex flex-col md:flex-row md:items-center gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--foreground-secondary)]" size={18} />
            <input
              type="text"
              placeholder="Buscar por nombre, puesto o departamento..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full min-h-[44px] pl-10 pr-4 py-2 bg-[var(--secondary)] border border-[var(--border)] rounded-[10px] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--primary)] text-[var(--foreground)]"
            />
          </div>
          <select
            value={departmentFilter}
            onChange={(e) => setDepartmentFilter(e.target.value)}
            aria-label="Filtrar por área"
            className="min-h-[44px] px-3 py-2 bg-[var(--secondary)] border border-[var(--border)] rounded-[10px] text-sm text-[var(--foreground)]"
          >
            <option value="">Todas las áreas</option>
            {departments.map((dept) => (
              <option key={dept.id} value={dept.name}>
                {dept.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setShowEnrollmentModal(true)}
            className="btn-press min-h-[44px] px-5 py-2.5 bg-[var(--primary)] text-[var(--primary-foreground)] rounded-[10px] hover:bg-[var(--primary-hover)] flex items-center justify-center gap-2 font-semibold text-sm shrink-0"
          >
            <Plus size={18} />
            Registrar Empleado
          </button>
        </div>
      </div>

      {/* Loading State (Skeleton) */}
      {loading && (
        <>
          <div className="hidden lg:block bg-[var(--card)] rounded-xl shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-[var(--border)] bg-[var(--secondary)]">
                    <th className="text-left px-6 py-4 text-sm font-semibold text-[var(--foreground)]">Nombre</th>
                    <th className="text-left px-6 py-4 text-sm font-semibold text-[var(--foreground)]">Puesto</th>
                    <th className="text-left px-6 py-4 text-sm font-semibold text-[var(--foreground)]">Departamento</th>
                    <th className="text-left px-6 py-4 text-sm font-semibold text-[var(--foreground)]">Contacto</th>
                    <th className="text-left px-6 py-4 text-sm font-semibold text-[var(--foreground)]">Estado</th>
                  </tr>
                </thead>
                <tbody>
                  {[1, 2, 3, 4, 5].map((i) => (
                    <tr key={i} className="border-b border-[var(--border)]">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <Skeleton className="w-10 h-10 rounded-full" />
                          <div className="space-y-2">
                            <Skeleton className="h-4 w-32" />
                            <Skeleton className="h-3 w-20" />
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4"><Skeleton className="h-4 w-24" /></td>
                      <td className="px-6 py-4"><Skeleton className="h-4 w-32" /></td>
                      <td className="px-6 py-4">
                        <div className="space-y-2">
                          <Skeleton className="h-4 w-40" />
                          <Skeleton className="h-3 w-24" />
                        </div>
                      </td>
                      <td className="px-6 py-4"><Skeleton className="h-6 w-20 rounded-lg" /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          {/* Mobile Skeleton */}
          <div className="lg:hidden space-y-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="bg-[var(--card)] rounded-xl shadow-sm p-4 border border-[var(--border)]">
                <div className="flex items-start gap-3 mb-4">
                  <Skeleton className="w-12 h-12 rounded-full" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-5 w-32" />
                    <Skeleton className="h-4 w-24" />
                  </div>
                </div>
                <div className="space-y-3">
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-2/3" />
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {/* Error State */}
      {error && (
        <div className="bg-[var(--destructive-bg)] border border-[var(--destructive-border)] rounded-2xl p-6 text-center space-y-3">
          <p className="text-[var(--destructive)] text-sm font-medium">{error}</p>
          <button
            type="button"
            onClick={loadStaff}
            className="btn-press min-h-[44px] px-4 py-2 rounded-[10px] bg-[var(--card)] border border-[var(--border)] text-sm font-semibold text-[var(--foreground)] hover:bg-[var(--secondary)]"
          >
            Reintentar
          </button>
        </div>
      )}

      {/* Staff List */}
      {!loading && !error && (
        <>
          {/* Desktop Table View */}
          <div className="hidden lg:block bg-[var(--card)] rounded-2xl border border-[var(--border)] shadow-sm overflow-hidden">
            {filteredStaff.length === 0 ? (
              <div className="text-center py-14 px-6 space-y-3">
                <User size={40} className="mx-auto text-[var(--foreground-secondary)] opacity-50" />
                <p className="text-sm text-[var(--foreground-secondary)]">
                  {searchQuery.trim()
                    ? `No se encontraron empleados para "${searchQuery.trim()}"`
                    : 'Aún no hay empleados registrados'}
                </p>
                {searchQuery.trim() ? (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="btn-press min-h-[44px] px-4 py-2 rounded-[10px] bg-[var(--secondary)] border border-[var(--border)] text-sm font-medium text-[var(--foreground)]"
                  >
                    Limpiar búsqueda
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowEnrollmentModal(true)}
                    className="btn-press min-h-[44px] px-4 py-2 rounded-[10px] bg-[var(--primary)] text-[var(--primary-foreground)] text-sm font-semibold"
                  >
                    Registrar primer empleado
                  </button>
                )}
              </div>
            ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-[var(--border)] bg-[var(--secondary)]">
                    <th className="text-left px-6 py-4 text-sm font-semibold text-[var(--foreground)]">Nombre</th>
                    <th className="text-left px-6 py-4 text-sm font-semibold text-[var(--foreground)]">Puesto</th>
                    <th className="text-left px-6 py-4 text-sm font-semibold text-[var(--foreground)]">Departamento</th>
                    <th className="text-left px-6 py-4 text-sm font-semibold text-[var(--foreground)]">Contacto</th>
                    <th className="text-left px-6 py-4 text-sm font-semibold text-[var(--foreground)]">Estado</th>
                    <th className="text-right px-6 py-4 text-sm font-semibold text-[var(--foreground)]">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredStaff.map((staff) => (
                    <tr key={staff.id} className="border-b border-[var(--border)] hover:bg-[var(--secondary)] transition-colors">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full bg-[var(--secondary)] border border-[var(--border)] flex items-center justify-center text-[var(--foreground)] font-semibold text-xs">
                            {staff.name.split(' ').map(n => n[0]).join('').toUpperCase().substring(0, 2)}
                          </div>
                          <div>
                            <p className="font-semibold text-[var(--foreground)]">{staff.name}</p>
                            <p className="text-xs text-[var(--foreground-secondary)]">
                              {staff.employee_id ? `${staff.employee_id} · ` : ''}
                              {staff.enrolledDate ? `Inscrito ${staff.enrolledDate}` : ''}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-[var(--foreground)]">{staff.role}</td>
                      <td className="px-6 py-4 text-[var(--foreground)]">{staff.department}</td>
                      <td className="px-6 py-4">
                        <div>
                          <p className="text-sm text-[var(--foreground)]">{staff.email || '—'}</p>
                          <p className="text-xs text-[var(--foreground-secondary)]">{staff.phone || ''}</p>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {getBiometricStatusBadge(staff.biometricStatus)}
                          {staff.hasPin && (
                            <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium bg-[var(--secondary)] border border-[var(--border)] text-[var(--foreground)]">
                              <KeyRound size={12} />
                              PIN
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setPinModalStaff(staff);
                              setPinDraft('');
                            }}
                            className="btn-press min-w-11 min-h-11 inline-flex items-center justify-center text-[var(--foreground-secondary)] hover:text-[var(--foreground)] hover:bg-[var(--secondary)] rounded-lg"
                            aria-label={`Configurar PIN de ${staff.name}`}
                            title="Configurar PIN de respaldo"
                          >
                            <KeyRound size={17} />
                          </button>
                          <button
                            onClick={() => setStaffToDelete(staff)}
                            className="btn-press min-w-11 min-h-11 inline-flex items-center justify-center text-[var(--destructive)] hover:bg-[var(--destructive-bg)] rounded-lg"
                            aria-label={`Eliminar empleado ${staff.name}`}
                            title="Eliminar empleado"
                          >
                            <Trash2 size={18} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            )}
          </div>

          {/* Mobile Card View */}
          <div className="lg:hidden space-y-4">
            {filteredStaff.length === 0 ? (
              <div className="text-center py-12 bg-[var(--card)] rounded-xl">
                <User size={48} className="mx-auto text-[var(--foreground-secondary)] mb-4 opacity-50" />
                <p className="text-[var(--foreground-secondary)]">No hay empleados registrados</p>
              </div>
            ) : (
              filteredStaff.map((staff) => (
                <div key={staff.id} className="bg-[var(--card)] rounded-xl shadow-sm p-4 border border-[var(--border)]">
                  <div className="flex items-start gap-3 mb-4">
                    <div className="w-12 h-12 rounded-full bg-[var(--secondary)] border border-[var(--border)] flex items-center justify-center text-[var(--foreground)] font-semibold flex-shrink-0 text-sm">
                      {staff.name.split(' ').map(n => n[0]).join('').toUpperCase().substring(0, 2)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="font-semibold text-[var(--foreground)] mb-1">{staff.name}</h3>
                      <p className="text-sm text-[var(--foreground-secondary)]">{staff.role}</p>
                    </div>
                  </div>
                  <div className="space-y-2 mb-4">
                    <div className="flex items-center gap-2 text-sm">
                      <span className="text-[var(--foreground-secondary)] min-w-[70px]">Depto:</span>
                      <span className="text-[var(--foreground)] font-medium">{staff.department}</span>
                    </div>
                    <div className="flex items-center gap-2 text-sm">
                      <span className="text-[var(--foreground-secondary)] min-w-[70px]">Email:</span>
                      <span className="text-[var(--foreground)] truncate">{staff.email}</span>
                    </div>
                  </div>
                  <div className="flex items-center justify-between pt-3 border-t border-[var(--border)]">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {getBiometricStatusBadge(staff.biometricStatus)}
                      {staff.hasPin && (
                        <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium bg-[var(--secondary)] border border-[var(--border)] text-[var(--foreground)]">
                          <KeyRound size={12} />
                          PIN
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setPinModalStaff(staff);
                          setPinDraft('');
                        }}
                        className="btn-press min-w-11 min-h-11 inline-flex items-center justify-center text-[var(--foreground-secondary)] hover:bg-[var(--secondary)] rounded-lg"
                        aria-label={`Configurar PIN de ${staff.name}`}
                      >
                        <KeyRound size={17} />
                      </button>
                      <button
                        onClick={() => setStaffToDelete(staff)}
                        className="btn-press min-w-11 min-h-11 inline-flex items-center justify-center text-[var(--destructive)] hover:bg-[var(--destructive-bg)] rounded-lg"
                        aria-label={`Eliminar empleado ${staff.name}`}
                        title="Eliminar empleado"
                      >
                        <Trash2 size={18} />
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </>
      )}

      {/* Quick PIN Update Modal */}
      {pinModalStaff && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Configurar PIN de respaldo"
          className="fixed inset-0 bg-black/50 backdrop-blur-[2px] z-50 flex items-center justify-center p-4"
        >
          <div className="bg-[var(--card)] border border-[var(--border)] rounded-2xl w-full max-w-sm p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-semibold text-[var(--foreground)]">PIN de respaldo</h3>
                <p className="text-xs text-[var(--foreground-secondary)] mt-0.5">{pinModalStaff.name}</p>
              </div>
              <button
                type="button"
                onClick={() => setPinModalStaff(null)}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-[var(--foreground-secondary)] hover:bg-[var(--secondary)]"
                aria-label="Cerrar"
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSaveStaffPin} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-[var(--foreground)] mb-1.5">
                  Nuevo PIN (4-6 dígitos, vacío para eliminar)
                </label>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  value={pinDraft}
                  onChange={(e) => setPinDraft(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="Ej. 4821"
                  className="font-mono-num w-full min-h-[44px] px-3.5 py-2 bg-[var(--secondary)] border border-[var(--border)] rounded-[10px] text-sm text-[var(--foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPinModalStaff(null)}
                  className="btn-press min-h-[44px] px-4 py-2 rounded-[10px] border border-[var(--border)] text-sm font-medium text-[var(--foreground)]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingPin}
                  className="btn-press min-h-[44px] px-4 py-2 rounded-[10px] bg-[var(--primary)] text-[var(--primary-foreground)] text-sm font-semibold disabled:opacity-50"
                >
                  {savingPin ? 'Guardando...' : 'Guardar PIN'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Enrollment Modal */}
      {showEnrollmentModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Registrar Empleado"
          className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4"
        >
          <div className="bg-[var(--card)] rounded-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl">
            {/* Header */}
            <div className="sticky top-0 bg-[var(--card)] border-b border-[var(--border)] px-6 py-4 flex items-center justify-between">
              <div>
                <h3 className="text-xl font-semibold text-[var(--foreground)]">Registrar Empleado</h3>
                <div className="flex items-center gap-2 mt-3">
                  {[1, 2, 3].map((step) => (
                    <div key={step} className="flex items-center gap-2">
                      <div
                        className={`font-mono-num w-8 h-8 rounded-full flex items-center justify-center text-xs font-semibold transition-colors duration-150 ${
                          enrollmentStep >= step
                            ? 'bg-[var(--primary)] text-white'
                            : 'bg-[var(--secondary)] text-[var(--foreground-secondary)] border border-[var(--border)]'
                        }`}
                      >
                        {step}
                      </div>
                      {step < 3 && (
                        <div
                          className={`w-10 h-0.5 transition-colors duration-150 ${
                            enrollmentStep > step ? 'bg-[var(--primary)]' : 'bg-[var(--border)]'
                          }`}
                        ></div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
              <button
                onClick={handleCloseModal}
                className="text-[var(--foreground-secondary)] hover:text-[var(--foreground)] p-2 rounded-lg hover:bg-[var(--secondary)]"
              >
                <X size={24} />
              </button>
            </div>

            {/* Body */}
            <div className="p-6">
              {/* Step 1 */}
              {enrollmentStep === 1 && (
                <div className="space-y-6">
                  <div>
                    <h4 className="text-lg font-semibold text-[var(--foreground)] mb-1">Información Personal</h4>
                    <p className="text-sm text-[var(--foreground-secondary)]">Ingresa los detalles del empleado</p>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-[var(--foreground)] mb-2">Nombre Completo *</label>
                    <input
                      type="text"
                      name="name"
                      value={formData.name}
                      onChange={handleInputChange}
                      className="w-full px-4 py-3 bg-[var(--secondary)] border border-[var(--border)] rounded-lg focus:outline-none focus:ring-2 focus:ring-[var(--primary)] text-[var(--foreground)]"
                      placeholder="Juan Pérez García"
                    />
                  </div>
                  <div className="grid md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-[var(--foreground)] mb-2">Puesto *</label>
                      <select
                        name="role"
                        value={formData.role}
                        onChange={handleInputChange}
                        className="w-full px-4 py-3 bg-[var(--secondary)] border border-[var(--border)] rounded-lg focus:outline-none focus:ring-2 focus:ring-[var(--primary)] text-[var(--foreground)] appearance-none"
                      >
                        <option value="">Seleccionar Puesto</option>
                        <option value="Gerente">Gerente</option>
                        <option value="Coordinador">Coordinador</option>
                        <option value="Analista">Analista</option>
                        <option value="Operador">Operador</option>
                        <option value="Administrativo">Administrativo</option>
                        <option value="Seguridad">Seguridad</option>
                        <option value="Otro">Otro</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-[var(--foreground)] mb-2">Departamento</label>
                      <select
                        name="department_id"
                        value={formData.department_id}
                        onChange={handleInputChange}
                        className="w-full px-4 py-3 bg-[var(--secondary)] border border-[var(--border)] rounded-lg focus:outline-none focus:ring-2 focus:ring-[var(--primary)] text-[var(--foreground)] appearance-none"
                      >
                        <option value="">Seleccionar Área</option>
                        {departments.map((dept) => (
                          <option key={dept.id} value={dept.id}>{dept.name}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="grid md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-[var(--foreground)] mb-2">ID de Empleado (Opcional)</label>
                      <input
                        type="text"
                        name="employee_id"
                        value={formData.employee_id}
                        onChange={handleInputChange}
                        className="w-full px-4 py-3 bg-[var(--secondary)] border border-[var(--border)] rounded-lg focus:outline-none focus:ring-2 focus:ring-[var(--primary)] text-[var(--foreground)]"
                        placeholder="EMP-001"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-[var(--foreground)] mb-2">PIN de respaldo (4-6 dígitos, opcional)</label>
                      <input
                        type="password"
                        name="pin"
                        inputMode="numeric"
                        maxLength={6}
                        value={formData.pin}
                        onChange={(e) =>
                          setFormData({ ...formData, pin: e.target.value.replace(/\D/g, '').slice(0, 6) })
                        }
                        className="font-mono-num w-full px-4 py-3 bg-[var(--secondary)] border border-[var(--border)] rounded-lg focus:outline-none focus:ring-2 focus:ring-[var(--primary)] text-[var(--foreground)]"
                        placeholder="Ej. 4821"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-[var(--foreground)] mb-2">Email</label>
                      <input
                        type="email"
                        name="email"
                        value={formData.email}
                        onChange={handleInputChange}
                        className="w-full px-4 py-3 bg-[var(--secondary)] border border-[var(--border)] rounded-lg focus:outline-none focus:ring-2 focus:ring-[var(--primary)] text-[var(--foreground)]"
                        placeholder="juan@empresa.com"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-[var(--foreground)] mb-2">Teléfono</label>
                      <input
                        type="tel"
                        name="phone"
                        value={formData.phone}
                        onChange={handleInputChange}
                        className="w-full px-4 py-3 bg-[var(--secondary)] border border-[var(--border)] rounded-lg focus:outline-none focus:ring-2 focus:ring-[var(--primary)] text-[var(--foreground)]"
                        placeholder="+56 912345678"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Step 2 */}
              {enrollmentStep === 2 && (
                <div className="space-y-6">
                  <div>
                    <h4 className="text-lg font-semibold text-[var(--foreground)] mb-1">Captura Facial</h4>
                    <p className="text-sm text-[var(--foreground-secondary)]">Enciende la cámara y posiciónate frente a ella</p>
                  </div>
                  <div className="relative bg-black rounded-lg overflow-hidden" style={{ aspectRatio: '4/3' }}>
                    {cameraActive ? (
                      <video
                        ref={videoRef}
                        autoPlay
                        playsInline
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center flex-col gap-4 bg-[var(--secondary)]">
                        <Camera size={48} className="text-[var(--foreground-secondary)] opacity-60" />
                        <p className="text-[var(--foreground-secondary)] text-sm">Cámara apagada</p>
                      </div>
                    )}
                  </div>
                  <button
                    onClick={() => setCameraActive(!cameraActive)}
                    className={`btn-press w-full flex items-center justify-center gap-2 px-4 py-3 rounded-[10px] font-semibold text-sm ${
                      cameraActive
                        ? 'bg-[var(--destructive)] hover:opacity-90 text-[var(--destructive-foreground)]'
                        : 'bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-[var(--primary-foreground)]'
                    }`}
                  >
                    <Power size={18} />
                    {cameraActive ? 'Apagar Cámara' : 'Encender Cámara'}
                  </button>
                  <canvas ref={canvasRef} className="hidden" />
                </div>
              )}

              {/* Step 3 */}
              {enrollmentStep === 3 && (
                <div className="text-center space-y-6">
                  <div className="w-16 h-16 bg-[var(--success-bg)] border border-[var(--success-border)] rounded-full flex items-center justify-center mx-auto">
                    <CheckCircle2 size={32} className="text-[var(--success)]" />
                  </div>
                  <div>
                    <h4 className="text-lg font-semibold text-[var(--foreground)] mb-2">¡Listo!</h4>
                    <p className="text-sm text-[var(--foreground-secondary)]">Se capturó la imagen facial correctamente</p>
                  </div>
                  <div className="bg-[var(--secondary)] rounded-lg p-4 space-y-3 text-left">
                    <div className="flex justify-between">
                      <span className="text-[var(--foreground-secondary)]">Nombre:</span>
                      <span className="font-medium text-[var(--foreground)]">{formData.name}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[var(--foreground-secondary)]">Puesto:</span>
                      <span className="font-medium text-[var(--foreground)]">{formData.role}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[var(--foreground-secondary)]">Departamento:</span>
                      <span className="font-medium text-[var(--foreground)]">
                        {departments.find((d) => d.id === formData.department_id)?.name || 'Sin asignar'}
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="sticky bottom-0 bg-[var(--card)] border-t border-[var(--border)] px-6 py-4 flex gap-3 justify-end">
              <button
                onClick={handleCloseModal}
                disabled={registering}
                className="px-6 py-2 text-[var(--foreground)] hover:bg-[var(--secondary)] rounded-lg transition-colors disabled:opacity-50"
              >
                Cancelar
              </button>
              {enrollmentStep < 3 && (
                <button
                  onClick={handleNextStep}
                  disabled={registering || (enrollmentStep === 1 && !formData.name.trim())}
                  className="btn-press px-6 py-2.5 bg-[var(--primary)] text-[var(--primary-foreground)] rounded-[10px] hover:bg-[var(--primary-hover)] disabled:opacity-50 font-semibold text-sm"
                >
                  Siguiente
                </button>
              )}
              {enrollmentStep === 3 && (
                <button
                  onClick={handleComplete}
                  disabled={registering}
                  className="btn-press px-6 py-2.5 bg-[var(--success)] text-[var(--success-foreground)] rounded-[10px] hover:opacity-90 disabled:opacity-50 font-semibold text-sm"
                >
                  {registering ? 'Registrando...' : 'Completar'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      <AlertDialog open={!!staffToDelete} onOpenChange={(open) => !open && setStaffToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Eliminar empleado</AlertDialogTitle>
            <AlertDialogDescription>
              ¿Estás seguro de eliminar a &ldquo;{staffToDelete?.name}&rdquo;? Se eliminará su perfil y su
              embedding biométrico registrado.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDeleteStaff}
              className="bg-[var(--destructive)] text-[var(--destructive-foreground)] hover:opacity-90"
            >
              Eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

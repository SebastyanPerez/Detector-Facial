import { useState } from 'react';
import { useOrg } from '../contexts/OrgContext';
import { api } from '../services/api';
import { Plus, Trash2, Building2, Search, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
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

export function DepartmentManagement() {
    const { departments, loading, refreshDepartments } = useOrg();
    const [isAdding, setIsAdding] = useState(false);
    const [newDeptName, setNewDeptName] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [deptToDelete, setDeptToDelete] = useState<{ id: string; name: string } | null>(null);

    const handleAddDepartment = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!newDeptName.trim()) return;

        setIsSubmitting(true);
        try {
            await api.post('/api/v1/departments/', { name: newDeptName });
            toast.success('Área creada correctamente');
            setNewDeptName('');
            setIsAdding(false);
            await refreshDepartments();
        } catch (error) {
            toast.error('Error al crear el área');
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleDeleteDepartment = async () => {
        if (!deptToDelete) return;
        const target = deptToDelete;
        setDeptToDelete(null);

        try {
            await api.delete(`/api/v1/departments/${target.id}`);
            toast.success(`Área "${target.name}" eliminada`);
            await refreshDepartments();
        } catch (error) {
            toast.error('Error al eliminar el área');
        }
    };

    const filteredDepartments = departments.filter(d =>
        d.name.toLowerCase().includes(searchQuery.toLowerCase())
    );

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-[var(--foreground)]">Gestión de Áreas</h1>
                    <p className="text-[var(--foreground-secondary)]">Administra los departamentos y áreas de tu empresa</p>
                </div>
                <button
                    onClick={() => setIsAdding(!isAdding)}
                    className="btn-press flex items-center gap-2 px-4 py-2.5 bg-[var(--primary)] text-[var(--primary-foreground)] rounded-[10px] hover:bg-[var(--primary-hover)] font-semibold text-sm"
                >
                    <Plus size={18} />
                    Nueva Área
                </button>
            </div>

            {isAdding && (
                <form
                    onSubmit={handleAddDepartment}
                    className="p-5 bg-[var(--card)] border border-[var(--border)] rounded-xl"
                >
                    <div className="flex flex-col sm:flex-row gap-3">
                        <input
                            type="text"
                            autoFocus
                            placeholder="Nombre del área (ej: Operaciones, Ventas, TI...)"
                            value={newDeptName}
                            onChange={(e) => setNewDeptName(e.target.value)}
                            className="flex-1 px-4 py-2.5 bg-[var(--secondary)] border border-[var(--border)] rounded-[10px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] text-sm text-[var(--foreground)]"
                        />
                        <div className="flex gap-2">
                            <button
                                type="submit"
                                disabled={isSubmitting || !newDeptName.trim()}
                                className="btn-press flex-1 sm:flex-none px-5 py-2.5 bg-[var(--primary)] text-[var(--primary-foreground)] rounded-[10px] hover:bg-[var(--primary-hover)] disabled:opacity-50 flex items-center justify-center gap-2 font-semibold text-sm"
                            >
                                {isSubmitting ? <Loader2 className="animate-spin" size={18} /> : 'Guardar'}
                            </button>
                            <button
                                type="button"
                                onClick={() => setIsAdding(false)}
                                className="btn-press px-5 py-2.5 bg-transparent border border-[var(--border)] text-[var(--foreground-secondary)] rounded-[10px] hover:bg-[var(--secondary)] text-sm font-medium"
                            >
                                Cancelar
                            </button>
                        </div>
                    </div>
                </form>
            )}

            <div className="relative">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--foreground-secondary)]" size={18} />
                <input
                    type="text"
                    placeholder="Buscar áreas..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 bg-[var(--card)] border border-[var(--border)] rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] text-sm text-[var(--foreground)]"
                />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {loading ? (
                    Array(3).fill(0).map((_, i) => (
                        <div key={i} className="h-28 bg-[var(--card)] border border-[var(--border)] rounded-xl animate-pulse" />
                    ))
                ) : filteredDepartments.length > 0 ? (
                    filteredDepartments.map((dept) => (
                        <div
                            key={dept.id}
                            className="group p-5 bg-[var(--card)] border border-[var(--border)] rounded-xl hover:border-[var(--foreground-secondary)]/40 transition-colors duration-150 relative"
                        >
                            <div className="absolute top-3 right-3 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity duration-150">
                                <button
                                    onClick={() => setDeptToDelete({ id: dept.id, name: dept.name })}
                                    className="btn-press min-w-11 min-h-11 flex items-center justify-center text-[var(--destructive)] hover:bg-[var(--destructive-bg)] rounded-lg"
                                    aria-label={`Eliminar área ${dept.name}`}
                                >
                                    <Trash2 size={18} />
                                </button>
                            </div>
                            <Building2 className="text-[var(--primary)] mb-4" size={28} />
                            <h3 className="text-lg font-semibold text-[var(--foreground)]">{dept.name}</h3>
                            <p className="font-mono-num text-xs text-[var(--foreground-secondary)] mt-1">ID: {dept.id.slice(0, 8)}</p>
                        </div>
                    ))
                ) : (
                    <div className="col-span-full py-20 text-center text-[var(--foreground-secondary)]">
                        <Building2 size={64} className="mx-auto mb-4 opacity-10" />
                        <p className="text-lg">No se encontraron áreas</p>
                    </div>
                )}
            </div>

            <AlertDialog open={!!deptToDelete} onOpenChange={(open) => !open && setDeptToDelete(null)}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Eliminar área</AlertDialogTitle>
                        <AlertDialogDescription>
                            ¿Estás seguro de eliminar el departamento &ldquo;{deptToDelete?.name}&rdquo;? Los empleados
                            asignados quedarán como &ldquo;Sin asignar&rdquo;.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Cancelar</AlertDialogCancel>
                        <AlertDialogAction
                            onClick={handleDeleteDepartment}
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

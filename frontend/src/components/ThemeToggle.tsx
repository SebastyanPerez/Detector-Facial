import { Moon, Sun } from 'lucide-react';
import { useTheme } from './ThemeProvider';

export function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();

  return (
    <button
      type="button"
      onClick={toggleTheme}
      className="btn-press relative w-11 h-11 rounded-full bg-[var(--secondary)] hover:bg-[var(--muted)] border border-[var(--border)] flex items-center justify-center group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
      aria-label="Cambiar tema claro u oscuro"
    >
      {theme === 'light' ? (
        <Moon size={18} className="text-[var(--foreground-secondary)] group-hover:text-[var(--foreground)] transition-colors" />
      ) : (
        <Sun size={18} className="text-[var(--foreground-secondary)] group-hover:text-[var(--foreground)] transition-colors" />
      )}
    </button>
  );
}

import { useState, useEffect, lazy, Suspense } from 'react';
import { ThemeProvider } from './components/ThemeProvider';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { EnhancedLandingPage } from './components/EnhancedLandingPage';
import { Toaster } from './components/ui/sonner';
import { OrgProvider } from './contexts/OrgContext';

const AuthView = lazy(() =>
  import('./components/AuthView').then((m) => ({ default: m.AuthView }))
);
const EnhancedDashboard = lazy(() =>
  import('./components/EnhancedDashboard').then((m) => ({ default: m.EnhancedDashboard }))
);

type AppView = 'landing' | 'auth' | 'dashboard';

function ViewLoader() {
  return (
    <div className="w-full h-screen flex items-center justify-center bg-[var(--background)]">
      <div className="text-center">
        <div className="inline-block animate-spin rounded-full h-10 w-10 border-2 border-[var(--border)] border-t-[var(--primary)]"></div>
        <p className="mt-4 text-sm text-[var(--foreground-secondary)]">Cargando Atempo...</p>
      </div>
    </div>
  );
}

function AppContent() {
  const { user, loading } = useAuth();
  const [currentView, setCurrentView] = useState<AppView>('landing');
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');

  useEffect(() => {
    if (!loading && user) {
      setCurrentView('dashboard');
    }
  }, [user, loading]);

  if (loading) {
    return <ViewLoader />;
  }

  return (
    <div className="w-full min-h-screen">
      {currentView === 'landing' && (
        <EnhancedLandingPage
          onNavigateToDashboard={() => setCurrentView('dashboard')}
          onNavigateToAuth={(mode = 'login') => {
            setAuthMode(mode);
            setCurrentView('auth');
          }}
        />
      )}
      {currentView === 'auth' && (
        <Suspense fallback={<ViewLoader />}>
          <AuthView
            initialMode={authMode}
            onBackToLanding={() => setCurrentView('landing')}
            onAuthSuccess={() => setCurrentView('dashboard')}
          />
        </Suspense>
      )}
      {currentView === 'dashboard' && (
        <Suspense fallback={<ViewLoader />}>
          <EnhancedDashboard onNavigateToLanding={() => setCurrentView('landing')} />
        </Suspense>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <OrgProvider>
          <AppContent />
          <Toaster />
        </OrgProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}

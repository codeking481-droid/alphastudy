import { Toaster } from "@/components/ui/toaster"
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClientInstance } from '@/lib/query-client'
import { BrowserRouter as Router, Route, Routes, Navigate, useLocation } from 'react-router-dom';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import PageNotFound from '@/pages/PageNotFound';
import { AuthProvider, useAuth } from '@/lib/AuthContext';
import ScrollToTop from '@/components/ScrollToTop';
import Home from '@/pages/Home';
import Landing from '@/pages/Landing';
import ShareReport from '@/pages/ShareReport';
import Notes from '@/pages/Notes';
import Login from '@/pages/Login';
import ForgotPassword from '@/pages/ForgotPassword';
import ResetPassword from '@/pages/ResetPassword';
import ErrorBoundary from '@/components/ErrorBoundary';
import Register from '@/pages/Register';
import ProtectedRoute from '@/components/ProtectedRoute';

const AuthenticatedApp = () => {
  const { isLoading, isAuthenticated } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="fixed inset-0 flex flex-col items-center justify-center gap-3 bg-background"><div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary text-xl font-extrabold text-white shadow-lift">α</div>
        <div className="w-8 h-8 border-4 border-indigo-100 border-t-primary rounded-full animate-spin"></div>
      </div>
    );
  }

  // Page fade-slide on route change. MotionConfig reducedMotion="user"
  // (below) turns transforms off for reduced-motion students everywhere,
  // including portal/question slides.
  return (
    <AnimatePresence mode="wait" initial={false}>
    <motion.div
      key={location.pathname}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.22, ease: 'easeOut' }}
    >
    <Routes location={location}>
      <Route path="/login" element={isAuthenticated ? <Navigate to="/" replace /> : <Login />} />
      <Route path="/register" element={isAuthenticated ? <Navigate to="/" replace /> : <Register />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      {/* Root is public: logged-out visitors (and Google) see the landing
          page; signed-in students go straight to their study home. */}
      <Route path="/" element={isAuthenticated ? <Home /> : <Landing />} />
      <Route path="/share" element={<ShareReport />} />
      <Route element={<ProtectedRoute />}>
        <Route path="/notes" element={<Notes />} />
      </Route>
      <Route path="*" element={<PageNotFound />} />
    </Routes>
    </motion.div>
    </AnimatePresence>
  );
};

function App() {
  return (
    <ErrorBoundary>
    <MotionConfig reducedMotion="user">
    <AuthProvider>
      <QueryClientProvider client={queryClientInstance}>
        <Router>
          <ScrollToTop />
          <AuthenticatedApp />
        </Router>
        <Toaster />
      </QueryClientProvider>
    </AuthProvider>
    </MotionConfig>
    </ErrorBoundary>
  )
}

export default App

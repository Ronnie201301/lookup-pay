import { useNavigate } from 'react-router-dom';
import LookUpLogo from '@/components/LookUpLogo';

export default function NotFound() {
  const navigate = useNavigate();
  return (
    <div className="min-h-screen bg-ink flex flex-col items-center justify-center text-center px-4">
      <LookUpLogo variant="light" size={36} className="mb-8" />
      <p className="text-gold font-bold text-sm tracking-widest uppercase mb-3">404 — Page Not Found</p>
      <h1 className="text-5xl font-display font-black text-white mb-4">Oops!</h1>
      <p className="text-ink-400 mb-8 max-w-sm">
        The page you're looking for doesn't exist or has been moved.
      </p>
      <button onClick={() => navigate('/')} className="btn-gold shadow-gold">
        Back to Directory
      </button>
    </div>
  );
}

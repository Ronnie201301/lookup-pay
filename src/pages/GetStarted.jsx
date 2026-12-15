import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Check } from 'lucide-react';
import logo from '@/assets/logo.png';

const GetStarted = () => {
  const navigate = useNavigate();
  const { user, loading } = useAuth();

  useEffect(() => {
    if (!loading && user) {
      navigate('/dashboard', { replace: true });
    }
  }, [user, loading, navigate]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto"></div>
          <p className="mt-4 text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  const features = [
    'Create receipts & invoices quickly and professionally',
    'Track sales, products, and customer trends in one place',
    'Manage inventory and avoid running out of stock',
    'Works offline – your business never stops',
    'Share receipts instantly via WhatsApp'
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary/5 via-background to-secondary/5 flex flex-col">
      {/* Hero Section */}
      <div className="flex-1 flex flex-col items-center justify-center px-6 py-12">
        {/* Logo */}
        <div className="mb-8 animate-in fade-in duration-500">
          <img 
            src={logo} 
            alt="LookUP Pay" 
            className="h-24 w-auto object-contain drop-shadow-lg"
          />
        </div>

        {/* App Name and Tagline */}
        <div className="text-center mb-12 space-y-3 animate-in fade-in duration-700">
          <h1 className="text-5xl md:text-6xl font-extrabold bg-gradient-to-r from-primary to-secondary bg-clip-text text-transparent">
            LookUP Pay
          </h1>
          <p className="text-2xl md:text-3xl text-muted-foreground italic font-medium">
            Your Business, Simplified
          </p>
        </div>

        {/* Features List */}
        <div className="w-full max-w-3xl space-y-3 mb-12 animate-in fade-in duration-1000">
          {features.map((feature, index) => (
            <div 
              key={index} 
              className="flex items-center gap-4 bg-card/80 backdrop-blur-sm border border-border/50 rounded-2xl p-4 shadow-sm hover:shadow-md transition-all duration-200 hover:scale-[1.02]"
            >
              <div className="flex-shrink-0">
                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-primary to-secondary flex items-center justify-center shadow-md">
                  <Check className="w-5 h-5 text-primary-foreground" strokeWidth={3} />
                </div>
              </div>
              <p className="text-base md:text-lg text-foreground font-medium leading-tight">
                {feature}
              </p>
            </div>
          ))}
        </div>

        {/* Get Started Button */}
        <Button
          onClick={() => navigate('/signup')}
          className="w-full max-w-md h-14 text-lg font-bold rounded-full"
          size="lg"
        >
          Get Started
        </Button>

        {/* Sign In Link */}
        <div className="mt-6 text-center">
          <p className="text-sm text-muted-foreground">
            Already have an account?{' '}
            <button
              onClick={() => navigate('/login')}
              className="text-primary font-semibold hover:underline"
            >
              Sign In
            </button>
          </p>
        </div>
      </div>

      {/* Footer */}
      <footer className="bg-primary text-primary-foreground py-4 text-center">
        <p className="text-sm">© 2025 LookUp Pay. All rights reserved.</p>
      </footer>
    </div>
  );
};

export default GetStarted;

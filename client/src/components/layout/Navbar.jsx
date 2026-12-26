import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Menu, X, ArrowRight, Search, ShieldCheck } from 'lucide-react';
import Logo from '../common/Logo';
import { useAuth } from '../../context/AuthContext';

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const { studentUser, adminUser } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const dashboardPath =
    studentUser?.role === 'staff' ? '/staff/dashboard' : '/student/dashboard';
  const adminTarget = adminUser?.role === 'admin' ? '/admin/dashboard' : '/admin/login';

  const scrollToSection = (id) => {
    setOpen(false);
    if (location.pathname !== '/') {
      navigate(`/#${id}`);
      return;
    }
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Logo />

        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
          <button
            onClick={() => scrollToSection('home')}
            className="hover:text-navy-900 transition-colors"
          >
            Home
          </button>
          <button
            onClick={() => scrollToSection('about')}
            className="hover:text-navy-900 transition-colors"
          >
            About
          </button>
          <button
            onClick={() => scrollToSection('features')}
            className="hover:text-navy-900 transition-colors"
          >
            Features
          </button>
          <button
            onClick={() => scrollToSection('contact')}
            className="hover:text-navy-900 transition-colors"
          >
            Contact
          </button>
          <Link
            to="/track"
            className="inline-flex items-center gap-1.5 text-teal-700 hover:text-teal-800 font-semibold transition-colors"
          >
            <Search className="h-3.5 w-3.5" />
            Track Complaint
          </Link>
          <Link
            to={adminTarget}
            className="inline-flex items-center gap-1.5 text-navy-800 hover:text-teal-700 font-semibold transition-colors"
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            {adminUser?.role === 'admin' ? 'Admin Dashboard' : 'Admin Login'}
          </Link>
        </nav>

        <div className="hidden md:flex items-center gap-3">
          {studentUser ? (
            <Link to={dashboardPath} className="btn-primary">
              Go to Dashboard <ArrowRight className="h-4 w-4" />
            </Link>
          ) : (
            <>
              <Link to="/login" className="btn-secondary">
                Login
              </Link>
              <Link to="/register" className="btn-primary">
                Register
              </Link>
            </>
          )}
        </div>

        <button
          onClick={() => setOpen((v) => !v)}
          className="md:hidden rounded-xl p-2 text-slate-600 hover:bg-slate-100"
          aria-label="Toggle navigation menu"
        >
          {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {open && (
        <div className="md:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-3">
          <div className="flex flex-col space-y-2 text-sm font-medium text-slate-700">
            <button
              onClick={() => scrollToSection('home')}
              className="text-left py-2 px-3 rounded-lg hover:bg-slate-50"
            >
              Home
            </button>
            <button
              onClick={() => scrollToSection('about')}
              className="text-left py-2 px-3 rounded-lg hover:bg-slate-50"
            >
              About
            </button>
            <button
              onClick={() => scrollToSection('features')}
              className="text-left py-2 px-3 rounded-lg hover:bg-slate-50"
            >
              Features
            </button>
            <button
              onClick={() => scrollToSection('contact')}
              className="text-left py-2 px-3 rounded-lg hover:bg-slate-50"
            >
              Contact
            </button>
            <Link
              to="/track"
              onClick={() => setOpen(false)}
              className="py-2 px-3 rounded-lg text-teal-700 font-semibold hover:bg-teal-50"
            >
              Track Complaint
            </Link>
            <Link
              to={adminTarget}
              onClick={() => setOpen(false)}
              className="py-2 px-3 rounded-lg text-navy-800 font-semibold hover:bg-navy-50"
            >
              {adminUser?.role === 'admin' ? 'Admin Dashboard' : 'Admin Login'}
            </Link>
          </div>
          <div className="pt-2 border-t border-slate-100 flex flex-col gap-2">
            {studentUser ? (
              <Link
                to={dashboardPath}
                onClick={() => setOpen(false)}
                className="btn-primary w-full"
              >
                Go to Dashboard
              </Link>
            ) : (
              <>
                <Link to="/login" onClick={() => setOpen(false)} className="btn-secondary w-full">
                  Login
                </Link>
                <Link to="/register" onClick={() => setOpen(false)} className="btn-primary w-full">
                  Student Registration
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}

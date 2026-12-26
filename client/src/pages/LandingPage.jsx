import { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import {
  FilePlus2,
  SearchCheck,
  ShieldCheck,
  Clock,
  Building2,
  BellRing,
  BarChart3,
  Star,
  CheckCircle2,
  ArrowRight,
  Mail,
  Phone,
  MapPin,
  Send,
  GraduationCap,
  Wrench,
  Users,
  Droplets,
  Sparkles,
} from 'lucide-react';
import Navbar from '../components/layout/Navbar';
import Logo from '../components/common/Logo';
import { publicApi } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function LandingPage() {
  const { studentUser, loading } = useAuth();
  const toast = useToast();

  const [stats, setStats] = useState({
    totalComplaints: 0,
    resolvedComplaints: 0,
    activeComplaints: 0,
    avgRating: 0,
  });
  const [contactForm, setContactForm] = useState({ name: '', email: '', message: '' });
  const [sendingContact, setSendingContact] = useState(false);

  // Redirect remembered student to Student Dashboard when reopening the website
  const shouldAutoRedirect =
    !loading &&
    studentUser?.role === 'student' &&
    !sessionStorage.getItem('campuscare_portal_visited');

  useEffect(() => {
    if (!loading && !studentUser) {
      sessionStorage.removeItem('campuscare_portal_visited');
    } else if (shouldAutoRedirect) {
      sessionStorage.setItem('campuscare_portal_visited', '1');
    }
  }, [loading, studentUser, shouldAutoRedirect]);

  useEffect(() => {
    if (shouldAutoRedirect) return;
    publicApi
      .getStats()
      .then((data) => setStats(data))
      .catch(() => {});
  }, [shouldAutoRedirect]);

  if (shouldAutoRedirect) {
    return <Navigate to="/student/dashboard" replace />;
  }

  const registerComplaintPath =
    studentUser?.role === 'student'
      ? '/student/submit'
      : studentUser?.role === 'staff'
        ? '/staff/dashboard'
        : '/register';

  const handleContactSubmit = async (e) => {
    e.preventDefault();
    setSendingContact(true);
    try {
      const res = await publicApi.sendContact(contactForm);
      toast.success(res.message || 'Thank you! Your inquiry has been received.');
      setContactForm({ name: '', email: '', message: '' });
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSendingContact(false);
    }
  };

  const features = [
    {
      icon: Droplets,
      title: 'Water-Focused Issue Categorization',
      desc: 'Structured reporting across Water Availability, Water Quality, Tap & Dispenser Problems, Purification Issues, and Cleanliness & Hygiene.',
    },
    {
      icon: Sparkles,
      title: 'AI Issue & Urgency Classification',
      desc: 'Machine learning analyses complaint descriptions to suggest the exact drinking water category, subcategory, and urgency level.',
    },
    {
      icon: SearchCheck,
      title: 'Duplicate Station Detection',
      desc: 'Identifies matching reports at the same campus building, floor, or water station so maintenance teams resolve root causes faster.',
    },
    {
      icon: ShieldCheck,
      title: 'Contamination Safety Escalation',
      desc: 'Suspected contamination and water-quality hazards are automatically flagged Urgent for immediate human inspection and testing.',
    },
    {
      icon: Building2,
      title: 'Registered Water Station Tracking',
      desc: 'Link complaints directly to campus coolers, RO purifiers, and dispensers to spot stations with recurring leaks or maintenance needs.',
    },
    {
      icon: BarChart3,
      title: 'Real-Time AI Insights & Analytics',
      desc: 'Live dashboards surface buildings with peak complaints, recurring leakage spots, purification faults, and resolution metrics.',
    },
  ];

  const steps = [
    {
      num: '01',
      title: 'Report the water issue.',
      desc: 'Describe the problem, pick the campus building, floor, or water station, review AI category & priority suggestions, and submit.',
      icon: FilePlus2,
    },
    {
      num: '02',
      title: 'Administration & staff inspect it.',
      desc: 'Maintenance teams receive prioritized water tickets—with urgent safety escalations highlighted immediately for human review.',
      icon: Users,
    },
    {
      num: '03',
      title: 'Track clean water restoration.',
      desc: 'Follow live timestamps across Submitted, Under Review, In Progress, and Resolved, then rate the resolution.',
      icon: CheckCircle2,
    },
  ];

  return (
    <div id="home" className="min-h-screen flex flex-col bg-slate-50">
      <Navbar />

      {/* Hero Section */}
      <section className="relative overflow-hidden bg-white border-b border-slate-200/80">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16 lg:py-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-teal-200 bg-teal-50 px-3.5 py-1.5 text-xs font-semibold text-teal-800">
                <Droplets className="h-4 w-4 text-teal-600" />
                AI-Powered Campus Drinking Water Portal
              </div>

              <h1 className="text-4xl sm:text-5xl lg:text-[3.1rem] font-display font-extrabold tracking-tight text-navy-900 leading-[1.12]">
                Smart Drinking Water Complaint Management for a{' '}
                <span className="text-teal-600">Better Campus.</span>
              </h1>

              <p className="max-w-2xl text-base sm:text-lg text-slate-600 leading-relaxed">
                Report drinking water problems, track complaints and help maintain clean and
                accessible drinking water across your college campus.
              </p>

              <div className="flex flex-wrap items-center gap-3.5 pt-2">
                <Link to={registerComplaintPath} className="btn-primary px-6 py-3 text-base">
                  <FilePlus2 className="h-5 w-5" />
                  Register a Complaint
                </Link>
                <Link to="/track" className="btn-secondary px-6 py-3 text-base">
                  <SearchCheck className="h-5 w-5 text-navy-800" />
                  Track Complaint
                </Link>
              </div>

              <div className="pt-4 flex flex-wrap items-center gap-6 text-xs font-medium text-slate-500">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-teal-600" /> Role-based Access Control
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="h-4 w-4 text-teal-600" /> Timestamped Audit Trail
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4 text-teal-600" /> Optional Anonymous Mode
                </span>
              </div>
            </div>

            {/* Campus Illustration & Live Workflow Card */}
            <div className="lg:col-span-5">
              <div className="relative rounded-3xl border border-slate-200 bg-slate-50 p-6 shadow-card-hover">
                {/* Architectural Campus SVG Illustration */}
                <div className="rounded-2xl bg-navy-900 p-5 text-white mb-4 overflow-hidden relative">
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <p className="text-[11px] uppercase tracking-wider text-teal-300 font-semibold">
                        Campus Water Station Network
                      </p>
                      <p className="text-base font-display font-bold">
                        Clean Water Monitoring Snapshot
                      </p>
                    </div>
                    <Droplets className="h-7 w-7 text-teal-400" />
                  </div>

                  {/* Clean Drinking Water Station & Campus Vector Illustration */}
                  <svg
                    viewBox="0 0 360 112"
                    className="w-full h-24 text-navy-700"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                    aria-hidden="true"
                  >
                    {/* Pipeline Network */}
                    <path d="M24 88 H336" stroke="#0D9488" strokeWidth="3" strokeOpacity="0.6" />
                    <path d="M80 88 V58 H145" stroke="#2DD4BF" strokeWidth="2" strokeOpacity="0.5" strokeDasharray="4 4" />
                    <path d="M280 88 V58 H215" stroke="#2DD4BF" strokeWidth="2" strokeOpacity="0.5" strokeDasharray="4 4" />

                    {/* Campus Water Cooler Left */}
                    <rect x="28" y="34" width="44" height="54" rx="5" fill="#163557" stroke="#2DD4BF" strokeOpacity="0.35" />
                    <rect x="37" y="42" width="26" height="14" rx="2" fill="#0F2942" />
                    <circle cx="50" cy="70" r="5" fill="#2DD4BF" fillOpacity="0.85" />

                    {/* Central Purification & Monitoring Unit */}
                    <rect x="136" y="18" width="88" height="70" rx="8" fill="#1D426C" stroke="#2DD4BF" strokeOpacity="0.5" />
                    <path
                      d="M180 28 C180 28 168 43 168 51 C168 57.6 173.4 63 180 63 C186.6 63 192 57.6 192 51 C192 43 180 28 180 28 Z"
                      fill="#2DD4BF"
                    />
                    <rect x="154" y="70" width="52" height="8" rx="4" fill="#0D9488" />

                    {/* Campus Dispenser Right */}
                    <rect x="288" y="34" width="44" height="54" rx="5" fill="#163557" stroke="#2DD4BF" strokeOpacity="0.35" />
                    <rect x="299" y="18" width="22" height="16" rx="3" fill="#2DD4BF" fillOpacity="0.7" />
                    <rect x="297" y="46" width="26" height="18" rx="2" fill="#0F2942" />
                  </svg>
                </div>

                {/* Live Database Status Summary Pills */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between rounded-xl bg-white border border-slate-200 p-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="h-2.5 w-2.5 rounded-full bg-teal-500 shrink-0" />
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-navy-900 truncate">
                          Resolved Campus Complaints
                        </p>
                        <p className="text-[11px] text-slate-500">Completed &amp; closed</p>
                      </div>
                    </div>
                    <span className="rounded-full bg-teal-50 border border-teal-200 px-2.5 py-0.5 text-[11px] font-semibold text-teal-800 shrink-0 tabular-nums">
                      {stats.resolvedComplaints}
                    </span>
                  </div>

                  <div className="flex items-center justify-between rounded-xl bg-white border border-slate-200 p-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="h-2.5 w-2.5 rounded-full bg-sky-500 shrink-0" />
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-navy-900 truncate">
                          Active Complaints Under Review
                        </p>
                        <p className="text-[11px] text-slate-500">Live database count</p>
                      </div>
                    </div>
                    <span className="rounded-full bg-sky-50 border border-sky-200 px-2.5 py-0.5 text-[11px] font-semibold text-sky-800 shrink-0 tabular-nums">
                      {stats.activeComplaints}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Statistics Section */}
      <section className="bg-navy-900 text-white py-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 text-center">
            <div className="rounded-2xl bg-navy-800/60 border border-navy-700/80 p-6">
              <p className="text-3xl sm:text-4xl font-display font-extrabold text-white tabular-nums">
                {stats.totalComplaints}
              </p>
              <p className="mt-1.5 text-xs sm:text-sm font-medium text-slate-300">
                Total Complaints Logged
              </p>
            </div>
            <div className="rounded-2xl bg-navy-800/60 border border-navy-700/80 p-6">
              <p className="text-3xl sm:text-4xl font-display font-extrabold text-teal-400 tabular-nums">
                {stats.resolvedComplaints}
              </p>
              <p className="mt-1.5 text-xs sm:text-sm font-medium text-slate-300">
                Resolved Complaints
              </p>
            </div>
            <div className="rounded-2xl bg-navy-800/60 border border-navy-700/80 p-6">
              <p className="text-3xl sm:text-4xl font-display font-extrabold text-amber-300 tabular-nums">
                {stats.activeComplaints}
              </p>
              <p className="mt-1.5 text-xs sm:text-sm font-medium text-slate-300">
                Active Complaints
              </p>
            </div>
            <div className="rounded-2xl bg-navy-800/60 border border-navy-700/80 p-6">
              <p className="text-3xl sm:text-4xl font-display font-extrabold text-white tabular-nums">
                {stats.avgRating > 0 ? `${stats.avgRating}/5` : '—'}
              </p>
              <p className="mt-1.5 text-xs sm:text-sm font-medium text-slate-300">
                Student Satisfaction
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* About Section */}
      <section id="about" className="py-16 lg:py-20 bg-slate-50">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 items-center">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-teal-600">
                About CampusCare Water Care
              </p>
              <h2 className="mt-2 text-3xl font-display font-bold text-navy-900">
                Clean, safe, and uninterrupted drinking water across every campus block.
              </h2>
              <p className="mt-4 text-slate-600 leading-relaxed">
                Safe drinking water is essential for student health. CampusCare focuses exclusively
                on campus drinking water stations—from empty dispensers and broken taps to RO
                purifier servicing and suspected water contamination—using AI to prioritize urgent
                safety hazards for rapid administrative action.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="card p-5">
                <GraduationCap className="h-7 w-7 text-teal-600 mb-3" />
                <h3 className="font-display font-bold text-navy-900 text-sm">Students</h3>
                <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                  Submit issues with evidence, track live progress, and rate resolutions.
                </p>
              </div>
              <div className="card p-5">
                <Wrench className="h-7 w-7 text-navy-800 mb-3" />
                <h3 className="font-display font-bold text-navy-900 text-sm">Dept. Staff</h3>
                <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                  Manage assigned department tickets, add field remarks, and close tasks.
                </p>
              </div>
              <div className="card p-5">
                <ShieldCheck className="h-7 w-7 text-teal-600 mb-3" />
                <h3 className="font-display font-bold text-navy-900 text-sm">Administrators</h3>
                <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                  Monitor campus analytics, assign departments, and enforce SLAs.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="py-16 lg:py-20 bg-white border-y border-slate-200/80">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <p className="text-xs font-bold uppercase tracking-widest text-teal-600">
              Platform Capabilities
            </p>
            <h2 className="mt-2 text-3xl font-display font-bold text-navy-900">
              Everything required to resolve campus issues faster
            </h2>
            <p className="mt-3 text-slate-600 text-sm sm:text-base">
              Designed with modern SaaS usability for effortless reporting, routing, and oversight.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {features.map((f) => {
              const Icon = f.icon;
              return (
                <div key={f.title} className="card card-hover p-6">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-50 border border-teal-100 text-teal-700 mb-4">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="text-base font-display font-bold text-navy-900">{f.title}</h3>
                  <p className="mt-2 text-sm text-slate-600 leading-relaxed">{f.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* How It Works Section */}
      <section className="py-16 lg:py-20 bg-slate-50">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <p className="text-xs font-bold uppercase tracking-widest text-teal-600">
              How It Works
            </p>
            <h2 className="mt-2 text-3xl font-display font-bold text-navy-900">
              Three simple steps to resolution
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {steps.map((s) => {
              const Icon = s.icon;
              return (
                <div key={s.num} className="card p-6 relative">
                  <div className="flex items-center justify-between mb-5">
                    <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-navy-900 text-white">
                      <Icon className="h-5 w-5 text-teal-400" />
                    </span>
                    <span className="text-3xl font-display font-extrabold text-slate-200">
                      {s.num}
                    </span>
                  </div>
                  <h3 className="text-lg font-display font-bold text-navy-900">{s.title}</h3>
                  <p className="mt-2 text-sm text-slate-600 leading-relaxed">{s.desc}</p>
                </div>
              );
            })}
          </div>

          <div className="mt-10 text-center">
            <Link to={registerComplaintPath} className="btn-navy px-6 py-3">
              Get Started Now <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* Contact Section & Footer */}
      <footer id="contact" className="bg-navy-950 text-slate-300 border-t border-navy-900">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
            <div className="lg:col-span-5 space-y-4">
              <Logo dark />
              <p className="text-sm text-slate-400 leading-relaxed max-w-sm">
                CampusCare — AI-Powered Drinking Water Complaint Management System ensuring safe,
                clean, and reliable drinking water across every campus building.
              </p>
              <div className="space-y-2.5 pt-2 text-sm">
                <p className="flex items-center gap-2.5 text-slate-300">
                  <MapPin className="h-4 w-4 text-teal-400 shrink-0" />
                  Administrative Block, Ground Floor, Campus Care Cell
                </p>
                <p className="flex items-center gap-2.5 text-slate-300">
                  <Mail className="h-4 w-4 text-teal-400 shrink-0" />
                  support@campuscare.edu
                </p>
                <p className="flex items-center gap-2.5 text-slate-300">
                  <Phone className="h-4 w-4 text-teal-400 shrink-0" />
                  +91 80 2345 6789 (Mon–Sat, 9 AM – 5 PM)
                </p>
              </div>
            </div>

            <div className="lg:col-span-3 space-y-3">
              <h4 className="text-sm font-display font-bold text-white uppercase tracking-wider">
                Quick Links
              </h4>
              <ul className="space-y-2 text-sm">
                <li>
                  <Link to="/login" className="hover:text-teal-400 transition-colors">
                    Portal Login
                  </Link>
                </li>
                <li>
                  <Link to="/register" className="hover:text-teal-400 transition-colors">
                    Student Registration
                  </Link>
                </li>
                <li>
                  <Link to="/track" className="hover:text-teal-400 transition-colors">
                    Track Complaint Status
                  </Link>
                </li>
                <li>
                  <a href="#features" className="hover:text-teal-400 transition-colors">
                    System Features
                  </a>
                </li>
              </ul>
            </div>

            <div className="lg:col-span-4">
              <h4 className="text-sm font-display font-bold text-white uppercase tracking-wider mb-3">
                Campus Helpdesk Inquiry
              </h4>
              <form onSubmit={handleContactSubmit} className="space-y-3">
                <input
                  type="text"
                  required
                  placeholder="Your Name"
                  value={contactForm.name}
                  onChange={(e) => setContactForm({ ...contactForm, name: e.target.value })}
                  className="w-full rounded-xl border border-navy-800 bg-navy-900 px-3.5 py-2 text-sm text-white placeholder-slate-400 focus:border-teal-500 focus:outline-none"
                />
                <input
                  type="email"
                  required
                  placeholder="College Email"
                  value={contactForm.email}
                  onChange={(e) => setContactForm({ ...contactForm, email: e.target.value })}
                  className="w-full rounded-xl border border-navy-800 bg-navy-900 px-3.5 py-2 text-sm text-white placeholder-slate-400 focus:border-teal-500 focus:outline-none"
                />
                <textarea
                  rows={2}
                  required
                  placeholder="How can the campus helpdesk assist you?"
                  value={contactForm.message}
                  onChange={(e) => setContactForm({ ...contactForm, message: e.target.value })}
                  className="w-full rounded-xl border border-navy-800 bg-navy-900 px-3.5 py-2 text-sm text-white placeholder-slate-400 focus:border-teal-500 focus:outline-none resize-none"
                />
                <button type="submit" disabled={sendingContact} className="btn-primary w-full py-2">
                  <Send className="h-4 w-4" />
                  {sendingContact ? 'Sending...' : 'Send Message'}
                </button>
              </form>
            </div>
          </div>

          <div className="mt-12 pt-6 border-t border-navy-900 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
            <p>© {new Date().getFullYear()} CampusCare — AI Drinking Water Complaint Management System.</p>
            <p>Built with React, Tailwind CSS, Node.js, Express &amp; MongoDB</p>
          </div>
        </div>
      </footer>
    </div>
  );
}

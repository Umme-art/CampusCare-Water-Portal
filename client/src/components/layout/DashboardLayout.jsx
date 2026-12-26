import { useEffect, useRef, useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  FilePlus2,
  ClipboardList,
  SearchCheck,
  Bell,
  UserCircle,
  LogOut,
  Building2,
  Users,
  UserCheck,
  BarChart3,
  Settings,
  Menu,
  X,
  CheckCheck,
  CopyCheck,
  Sparkles,
  FolderKanban,
  Layers,
  Droplets,
  Bot,
} from 'lucide-react';
import Logo from '../common/Logo';
import AquaAIChatWidget from '../ai/AquaAIChatWidget';
import { useAuth } from '../../context/AuthContext';
import { notificationApi } from '../../services/api';
import { timeAgo } from '../../utils/formatters';

const NAV_BY_ROLE = {
  student: [
    { label: 'Dashboard', to: '/student/dashboard', icon: LayoutDashboard },
    { label: 'Submit Complaint', to: '/student/submit', icon: FilePlus2 },
    { label: 'My Complaints', to: '/student/complaints', icon: ClipboardList },
    { label: 'Track Complaint', to: '/student/track', icon: SearchCheck },
    { label: 'Notifications', to: '/student/notifications', icon: Bell, showBadge: true },
    { label: 'Profile', to: '/student/profile', icon: UserCircle },
  ],
  admin: [
    { label: 'Dashboard', to: '/admin/dashboard', icon: LayoutDashboard },
    { label: 'All Water Complaints', to: '/admin/complaints', icon: ClipboardList },
    { label: 'Manage Categories', to: '/admin/categories', icon: FolderKanban },
    { label: 'Manage Subcategories', to: '/admin/subcategories', icon: Layers },
    { label: 'Duplicate Complaints', to: '/admin/duplicates', icon: CopyCheck },
    { label: 'AI Insights', to: '/admin/ai-insights', icon: Sparkles },
    { label: 'AquaAI Assistant', to: '/admin/aqua-ai', icon: Bot },
    { label: 'Manage Water Stations', to: '/admin/water-stations', icon: Droplets },
    { label: 'Assign Complaints', to: '/admin/assign', icon: UserCheck },
    { label: 'Manage Departments', to: '/admin/departments', icon: Building2 },
    { label: 'Manage Students', to: '/admin/students', icon: Users },
    { label: 'Reports & Analytics', to: '/admin/analytics', icon: BarChart3 },
    { label: 'Settings', to: '/admin/settings', icon: Settings },
    { label: 'Admin Profile', to: '/admin/profile', icon: UserCircle },
  ],
  staff: [
    { label: 'Dashboard', to: '/staff/dashboard', icon: LayoutDashboard },
    { label: 'Assigned Complaints', to: '/staff/complaints', icon: ClipboardList },
    { label: 'Notifications', to: '/staff/notifications', icon: Bell, showBadge: true },
    { label: 'Profile', to: '/staff/profile', icon: UserCircle },
  ],
};

export default function DashboardLayout({ title, subtitle, actions, children }) {
  const { user, logout, unreadCount, setUnreadCount, refreshUnreadCount } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const [recentNotifications, setRecentNotifications] = useState([]);
  const bellRef = useRef(null);

  const navItems = NAV_BY_ROLE[user?.role] || NAV_BY_ROLE.student;
  const notificationsPath =
    user?.role === 'admin'
      ? '/admin/notifications'
      : user?.role === 'staff'
        ? '/staff/notifications'
        : '/student/notifications';

  useEffect(() => {
    refreshUnreadCount();
    if (user?.role === 'student') {
      sessionStorage.setItem('campuscare_portal_visited', '1');
    }
  }, [refreshUnreadCount, user?.role]);

  useEffect(() => {
    const handleOutside = (e) => {
      if (bellRef.current && !bellRef.current.contains(e.target)) {
        setBellOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const handleOpenBell = async () => {
    const next = !bellOpen;
    setBellOpen(next);
    if (next) {
      try {
        const data = await notificationApi.getAll();
        setRecentNotifications((data.notifications || []).slice(0, 6));
        setUnreadCount(data.unreadCount || 0);
      } catch {
        // ignore
      }
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await notificationApi.markAllRead();
      setRecentNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch {
      // ignore
    }
  };

  const handleLogout = async () => {
    const wasAdmin = user?.role === 'admin';
    await logout(wasAdmin ? 'admin' : 'student');
    navigate(wasAdmin ? '/admin/login' : '/login', { replace: true });
  };

  const roleLabel =
    user?.role === 'admin'
      ? 'Administrator'
      : user?.role === 'staff'
        ? 'Department Staff'
        : 'Student';

  const SidebarContent = () => (
    <div className="flex h-full flex-col bg-navy-900 text-slate-200">
      <div className="flex h-16 items-center justify-between px-5 border-b border-navy-800">
        <Logo dark size="sm" to="/" />
        <button
          onClick={() => setSidebarOpen(false)}
          className="lg:hidden rounded-lg p-1.5 text-slate-400 hover:bg-navy-800 hover:text-white"
          aria-label="Close sidebar"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="px-4 py-4 border-b border-navy-800/80">
        <div className="rounded-xl bg-navy-800/70 p-3 flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-600 text-sm font-bold text-white">
            {(user?.fullName || 'U').charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-white">{user?.fullName}</p>
            <p className="truncate text-[11px] font-medium text-teal-300">{roleLabel}</p>
          </div>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all ${
                  isActive
                    ? 'bg-teal-600 text-white shadow-sm'
                    : 'text-slate-300 hover:bg-navy-800 hover:text-white'
                }`
              }
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </span>
              {item.showBadge && unreadCount > 0 && (
                <span className="rounded-full bg-teal-400 px-2 py-0.5 text-[11px] font-bold text-navy-950">
                  {unreadCount}
                </span>
              )}
            </NavLink>
          );
        })}
      </nav>

      <div className="p-3 border-t border-navy-800">
        <button
          onClick={handleLogout}
          className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-slate-300 hover:bg-red-500/15 hover:text-red-300 transition-colors"
        >
          <LogOut className="h-4 w-4" />
          <span>Logout</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 border-r border-navy-900">
        <div className="sticky top-0 h-screen">
          <SidebarContent />
        </div>
      </aside>

      {/* Mobile Sidebar */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-navy-950/60"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[85vw] h-full shadow-2xl">
            <SidebarContent />
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Topbar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200/80 bg-white/95 backdrop-blur-md px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden rounded-xl p-2 text-slate-600 hover:bg-slate-100"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-lg sm:text-xl font-display font-bold text-navy-900">
                {title}
              </h1>
              {subtitle && (
                <p className="hidden sm:block truncate text-xs text-slate-500">{subtitle}</p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3">
            {actions}

            {/* Notification Bell */}
            <div className="relative" ref={bellRef}>
              <button
                onClick={handleOpenBell}
                className="relative rounded-xl border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50 hover:text-navy-900 transition-colors"
                aria-label="Notifications"
              >
                <Bell className="h-5 w-5" />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-teal-600 px-1 text-[10px] font-bold text-white ring-2 ring-white">
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                )}
              </button>

              {bellOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl border border-slate-200 bg-white shadow-xl overflow-hidden z-50">
                  <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 bg-slate-50/70">
                    <span className="text-sm font-bold text-navy-900">Notifications</span>
                    {unreadCount > 0 && (
                      <button
                        onClick={handleMarkAllRead}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-800"
                      >
                        <CheckCheck className="h-3.5 w-3.5" /> Mark all read
                      </button>
                    )}
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                    {recentNotifications.length === 0 ? (
                      <div className="px-4 py-8 text-center text-sm text-slate-500">
                        You&apos;re all caught up!
                      </div>
                    ) : (
                      recentNotifications.map((n) => (
                        <div
                          key={n._id}
                          onClick={() => {
                            setBellOpen(false);
                            navigate(notificationsPath);
                          }}
                          className={`cursor-pointer px-4 py-3 hover:bg-slate-50 transition-colors ${
                            !n.isRead ? 'bg-teal-50/40' : ''
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-xs font-bold text-navy-900">{n.title}</p>
                            <span className="text-[11px] text-slate-400 shrink-0">
                              {timeAgo(n.createdAt)}
                            </span>
                          </div>
                          <p className="mt-0.5 text-xs text-slate-600 line-clamp-2">{n.message}</p>
                        </div>
                      ))
                    )}
                  </div>
                  <div className="border-t border-slate-100 bg-slate-50/70 p-2.5 text-center">
                    <button
                      onClick={() => {
                        setBellOpen(false);
                        navigate(notificationsPath);
                      }}
                      className="text-xs font-semibold text-teal-700 hover:text-teal-800"
                    >
                      View all notifications →
                    </button>
                  </div>
                </div>
              )}
            </div>

            <button
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-red-50 hover:border-red-200 hover:text-red-700 transition-colors"
              title="Logout"
              aria-label="Logout"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">{children}</main>
      </div>

      {/* Floating AquaAI Campus Water Assistant on all Student Dashboard Pages */}
      {user?.role === 'student' && <AquaAIChatWidget mode="floating" role="student" />}
    </div>
  );
}

import { Link, useLocation } from "react-router-dom";
import { BookOpen, LayoutDashboard, Library, Users, User, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";

function Layout({ children, user, onLogout }) {
  const location = useLocation();

  const adminLinks = [
    { path: "/", label: "Dashboard", icon: LayoutDashboard },
    { path: "/books", label: "Books", icon: Library },
    { path: "/issues", label: "Issues", icon: BookOpen },
    { path: "/members", label: "Members", icon: Users },
    { path: "/profile", label: "Profile", icon: User }
  ];

  const memberLinks = [
    { path: "/", label: "Dashboard", icon: LayoutDashboard },
    { path: "/profile", label: "Profile", icon: User }
  ];

  const links = user?.role === "admin" ? adminLinks : memberLinks;

  return (
    <div className="min-h-screen" style={{ background: 'linear-gradient(135deg, #fef7e9 0%, #e8f5f0 50%, #d8ede5 100%)' }}>
      {/* Sidebar */}
      <aside className="fixed left-0 top-0 h-full w-64 bg-white shadow-xl border-r border-gray-200 z-50" data-testid="sidebar">
        <div className="p-6 border-b border-gray-200">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-teal-100 rounded-lg">
              <BookOpen className="w-6 h-6 text-teal-600" />
            </div>
            <h1 className="text-2xl font-bold text-teal-800" style={{ fontFamily: 'Playfair Display' }}>SmartLib</h1>
          </div>
          <div className="mt-4 text-sm text-gray-600">
            <p className="font-medium">{user?.name}</p>
            <p className="text-xs capitalize text-teal-600">{user?.role}</p>
          </div>
        </div>
        <nav className="p-4 space-y-2">
          {links.map((link) => {
            const Icon = link.icon;
            const isActive = location.pathname === link.path;
            return (
              <Link
                key={link.path}
                to={link.path}
                data-testid={`nav-${link.label.toLowerCase()}`}
                className={`flex items-center gap-3 px-4 py-3 rounded-lg font-medium transition-colors ${
                  isActive
                    ? "bg-teal-100 text-teal-700"
                    : "text-gray-600 hover:bg-gray-100"
                }`}
              >
                <Icon className="w-5 h-5" />
                {link.label}
              </Link>
            );
          })}
        </nav>
        <div className="absolute bottom-0 left-0 right-0 p-4 border-t border-gray-200">
          <Button
            onClick={onLogout}
            data-testid="logout-button"
            variant="outline"
            className="w-full justify-start gap-3 text-red-600 border-red-200 hover:bg-red-50 hover:text-red-700"
          >
            <LogOut className="w-5 h-5" />
            Logout
          </Button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="ml-64 min-h-screen">
        <div className="p-8">
          {children}
        </div>
      </main>
    </div>
  );
}

export default Layout;

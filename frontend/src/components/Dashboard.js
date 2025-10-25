import { useState, useEffect } from "react";
import axios from "axios";
import { API } from "../App";
import Layout from "./Layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BookOpen, Users, AlertCircle, DollarSign } from "lucide-react";
import { toast } from "sonner";

function Dashboard({ user, onLogout }) {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchStats();
  }, []);

  const fetchStats = async () => {
    try {
      const token = localStorage.getItem("token");
      const response = await axios.get(`${API}/dashboard/stats`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setStats(response.data);
    } catch (error) {
      toast.error("Failed to load dashboard stats");
    } finally {
      setLoading(false);
    }
  };

  const statCards = [
    {
      title: "Total Books",
      value: stats?.total_books || 0,
      icon: BookOpen,
      color: "bg-blue-100 text-blue-600",
      testId: "total-books"
    },
    {
      title: "Total Members",
      value: stats?.total_members || 0,
      icon: Users,
      color: "bg-green-100 text-green-600",
      testId: "total-members"
    },
    {
      title: "Issued Books",
      value: stats?.issued_books || 0,
      icon: BookOpen,
      color: "bg-amber-100 text-amber-600",
      testId: "issued-books"
    },
    {
      title: "Overdue Books",
      value: stats?.overdue_books || 0,
      icon: AlertCircle,
      color: "bg-red-100 text-red-600",
      testId: "overdue-books"
    },
    {
      title: "Total Fines",
      value: `$${stats?.total_fines?.toFixed(2) || '0.00'}`,
      icon: DollarSign,
      color: "bg-purple-100 text-purple-600",
      testId: "total-fines"
    }
  ];

  if (loading) {
    return (
      <Layout user={user} onLogout={onLogout}>
        <div className="flex items-center justify-center h-64">
          <div className="text-xl text-gray-600">Loading...</div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout user={user} onLogout={onLogout}>
      <div className="space-y-8 fade-in">
        <div>
          <h1 className="text-4xl font-bold text-gray-800 mb-2" style={{ fontFamily: 'Playfair Display' }} data-testid="dashboard-title">
            Admin Dashboard
          </h1>
          <p className="text-gray-600">Welcome back, {user?.name}! Here's your library overview.</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {statCards.map((stat) => {
            const Icon = stat.icon;
            return (
              <Card key={stat.title} className="card-hover border-0 shadow-lg" data-testid={stat.testId}>
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-sm font-medium text-gray-600">
                    {stat.title}
                  </CardTitle>
                  <div className={`p-2 rounded-lg ${stat.color}`}>
                    <Icon className="w-5 h-5" />
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="text-3xl font-bold text-gray-800" data-testid={`${stat.testId}-value`}>
                    {stat.value}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>

        <Card className="border-0 shadow-lg">
          <CardHeader>
            <CardTitle className="text-xl" style={{ fontFamily: 'Playfair Display' }}>Quick Actions</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <button
              onClick={() => window.location.href = '/books'}
              data-testid="quick-action-books"
              className="p-6 bg-teal-50 hover:bg-teal-100 rounded-lg text-left transition-colors"
            >
              <BookOpen className="w-8 h-8 text-teal-600 mb-3" />
              <h3 className="font-semibold text-gray-800">Manage Books</h3>
              <p className="text-sm text-gray-600 mt-1">Add, edit, or remove books</p>
            </button>
            <button
              onClick={() => window.location.href = '/issues'}
              data-testid="quick-action-issues"
              className="p-6 bg-blue-50 hover:bg-blue-100 rounded-lg text-left transition-colors"
            >
              <BookOpen className="w-8 h-8 text-blue-600 mb-3" />
              <h3 className="font-semibold text-gray-800">Manage Issues</h3>
              <p className="text-sm text-gray-600 mt-1">Issue and return books</p>
            </button>
            <button
              onClick={() => window.location.href = '/members'}
              data-testid="quick-action-members"
              className="p-6 bg-green-50 hover:bg-green-100 rounded-lg text-left transition-colors"
            >
              <Users className="w-8 h-8 text-green-600 mb-3" />
              <h3 className="font-semibold text-gray-800">View Members</h3>
              <p className="text-sm text-gray-600 mt-1">Manage library members</p>
            </button>
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
}

export default Dashboard;

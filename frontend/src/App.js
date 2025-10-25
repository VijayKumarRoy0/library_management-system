import { useState, useEffect } from "react";
import "@/App.css";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import axios from "axios";
import { Toaster } from "@/components/ui/sonner";
import { toast } from "sonner";
import Login from "./components/Login";
import Dashboard from "./components/Dashboard";
import Books from "./components/Books";
import Issues from "./components/Issues";
import Members from "./components/Members";
import Profile from "./components/Profile";
import MemberDashboard from "./components/MemberDashboard";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

export { API };

function App() {
  const [token, setToken] = useState(localStorage.getItem("token"));
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (token) {
      fetchUser();
    } else {
      setLoading(false);
    }
  }, [token]);

  const fetchUser = async () => {
    try {
      const response = await axios.get(`${API}/auth/me`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setUser(response.data);
    } catch (error) {
      console.error("Failed to fetch user", error);
      logout();
    } finally {
      setLoading(false);
    }
  };

  const login = (newToken, userData) => {
    localStorage.setItem("token", newToken);
    setToken(newToken);
    setUser(userData);
    toast.success("Welcome to SmartLib!");
  };

  const logout = () => {
    localStorage.removeItem("token");
    setToken(null);
    setUser(null);
    toast.info("Logged out successfully");
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-amber-50 via-teal-50 to-emerald-50">
        <div className="text-2xl font-light text-teal-800">Loading...</div>
      </div>
    );
  }

  return (
    <div className="App">
      <Toaster position="top-right" richColors />
      <BrowserRouter>
        <Routes>
          {!token ? (
            <>
              <Route path="/login" element={<Login onLogin={login} />} />
              <Route path="*" element={<Navigate to="/login" replace />} />
            </>
          ) : (
            <>
              {user?.role === "admin" ? (
                <>
                  <Route path="/" element={<Dashboard user={user} onLogout={logout} />} />
                  <Route path="/books" element={<Books user={user} onLogout={logout} />} />
                  <Route path="/issues" element={<Issues user={user} onLogout={logout} />} />
                  <Route path="/members" element={<Members user={user} onLogout={logout} />} />
                  <Route path="/profile" element={<Profile user={user} onLogout={logout} />} />
                </>
              ) : (
                <>
                  <Route path="/" element={<MemberDashboard user={user} onLogout={logout} />} />
                  <Route path="/profile" element={<Profile user={user} onLogout={logout} />} />
                </>
              )}
              <Route path="*" element={<Navigate to="/" replace />} />
            </>
          )}
        </Routes>
      </BrowserRouter>
    </div>
  );
}

export default App;

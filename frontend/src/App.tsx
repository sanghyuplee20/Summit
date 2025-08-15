import React from "react";
import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { NotificationsProvider } from "./context/NotificationsContext";
import Home from "./pages/Home";
import Profile from "./pages/Profile";
import Updates from "./pages/Updates";
import Jobs from "./pages/Jobs";
import Dashboard from "./pages/Dashboard";
import { Toaster } from "react-hot-toast";
import NotFound from "./pages/NotFound";
import Testing from "./pages/Testing";

const App: React.FC = () => {
  return (
    <AuthProvider>
      <NotificationsProvider>
        <Toaster position="bottom-center" />
        <Router>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="/update-applications" element={<Updates />} />
            <Route path="/jobs" element={<Jobs />} />
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="*" element={<NotFound />} />
            <Route path="/testing" element={<Testing />} />
          </Routes>
        </Router>
      </NotificationsProvider>
    </AuthProvider>
  );
};

export default App;

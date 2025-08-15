import React, { useEffect, useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import supabase from "../lib/supabaseClient";
import { Session } from "@supabase/supabase-js";
import LoginDialog from "./LoginDialog";
import NotificationBell from "./NotificationBell";

const Navbar: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [session, setSession] = useState<Session | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  const signOut = async () => {
    await supabase.auth.signOut();
    setSession(null);
    navigate("/");
  };

  const isActive = (path: string) => {
    return location.pathname === path;
  };

  return (
    <nav className="relative w-full bg-opacity-90 bg-gray-900 md:bg-transparent text-white">
      <div className="flex items-center justify-between px-8 py-2">
        <Link to="/" className="text-2xl font-bold">
          Summit
        </Link>

        <div className="md:hidden">
          <button
            onClick={() => setMenuOpen(!menuOpen)}
            className="focus:outline-none"
          >
            <svg
              className="w-6 h-6"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              xmlns="http://www.w3.org/2000/svg"
            >
              {menuOpen ? (
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M6 18L18 6M6 6l12 12"
                />
              ) : (
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M4 6h16M4 12h16M4 18h16"
                />
              )}
            </svg>
          </button>
        </div>

        <div className="hidden md:flex md:items-center md:space-x-6">
          {!session ? (
            <>
              <Link
                to="/jobs"
                className={`hover:text-gray-300 ${isActive("/jobs") ? "underline underline-offset-4 decoration-2 decoration-gray-400" : ""}`}
              >
                Jobs
              </Link>
              <LoginDialog />
            </>
          ) : (
            <>
              <Link
                to="/dashboard"
                className={`hover:text-gray-300 ${isActive("/dashboard") ? "underline underline-offset-4 decoration-2 decoration-gray-400" : ""}`}
              >
                Dashboard
              </Link>
              <Link
                to="/update-applications"
                className={`hover:text-gray-300 ${isActive("/update-applications") ? "underline underline-offset-4 decoration-2 decoration-gray-400" : ""}`}
              >
                Review
              </Link>
              <Link
                to="/jobs"
                className={`hover:text-gray-300 ${isActive("/jobs") ? "underline underline-offset-4 decoration-2 decoration-gray-400" : ""}`}
              >
                Jobs
              </Link>
              <Link
                to="/profile"
                className={`hover:text-gray-300 ${isActive("/profile") ? "underline underline-offset-4 decoration-2 decoration-gray-400" : ""}`}
              >
                Profile
              </Link>
              <NotificationBell />
              <button
                onClick={signOut}
                className="px-4 py-2 bg-gray-700 hover:bg-gray-600 rounded-full transition-colors"
              >
                Logout
              </button>
            </>
          )}
        </div>
      </div>

      {menuOpen && (
        <div className="flex flex-col items-start space-y-4 px-8 py-4 bg-gray-800 md:hidden">
          {!session ? (
            <>
              <Link
                to="/jobs"
                className={`text-lg ${isActive("/jobs") ? "underline underline-offset-4 decoration-2 decoration-gray-400" : ""}`}
                onClick={() => setMenuOpen(false)}
              >
                Jobs
              </Link>
              <LoginDialog />
            </>
          ) : (
            <>
              <Link
                to="/dashboard"
                className={`text-lg ${isActive("/dashboard") ? "underline underline-offset-4 decoration-2 decoration-gray-400" : ""}`}
                onClick={() => setMenuOpen(false)}
              >
                Dashboard
              </Link>
              <Link
                to="/update-applications"
                className={`text-lg ${isActive("/update-applications") ? "underline underline-offset-4 decoration-2 decoration-gray-400" : ""}`}
                onClick={() => setMenuOpen(false)}
              >
                Review
              </Link>
              <Link
                to="/jobs"
                className={`text-lg ${isActive("/jobs") ? "underline underline-offset-4 decoration-2 decoration-gray-400" : ""}`}
                onClick={() => setMenuOpen(false)}
              >
                Jobs
              </Link>
              <Link
                to="/profile"
                className={`text-lg ${isActive("/profile") ? "underline underline-offset-4 decoration-2 decoration-gray-400" : ""}`}
                onClick={() => setMenuOpen(false)}
              >
                Profile
              </Link>
              <button
                onClick={() => {
                  signOut();
                  setMenuOpen(false);
                }}
                className="w-full text-left px-4 py-2 bg-gray-700 hover:bg-gray-600 rounded transition-colors"
              >
                Logout
              </button>
            </>
          )}
        </div>
      )}
    </nav>
  );
};

export default Navbar;

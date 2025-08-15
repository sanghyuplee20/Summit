import React from "react";
import { useNavigate } from "react-router-dom";
import Navbar from "@/components/Navbar";

const NotFound: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#684313] to-[#EAD898]">
      <Navbar />

      <div
        className="max-w-3xl mx-auto pb-8 px-4 flex flex-col items-center justify-center"
        style={{ minHeight: "calc(100vh - 64px)" }}
      >
        <div className="bg-white rounded shadow p-8 w-full max-w-md text-center">
          <h1 className="text-6xl font-bold mb-2 text-gray-800">404</h1>
          <h2 className="text-2xl font-medium mb-6 text-gray-700">
            Page Not Found
          </h2>
          <p className="text-gray-600 mb-8">
            The page you are looking for doesn't exist or has been moved.
          </p>
          <div className="flex justify-center space-x-4">
            <button
              onClick={() => navigate("/")}
              className="py-2 px-4 bg-black text-white rounded transition-colors hover:bg-gray-800"
            >
              Go Home
            </button>
            <button
              onClick={() => navigate(-1)}
              className="py-2 px-4 bg-gray-300 text-black rounded hover:bg-gray-400 transition-colors"
            >
              Go Back
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default NotFound;

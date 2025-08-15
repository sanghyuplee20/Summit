import React from "react";
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogClose,
} from "@/components/ui/dialog";
import { useAuthContext } from "../hooks/useAuthContext";

const LoginDialog: React.FC = () => {
  const { loading, signInWithGoogle } = useAuthContext();

  return (
    <Dialog>
      <DialogTrigger asChild>
        <button
          className="py-2 px-4 bg-gray-800 text-white rounded-full hover:bg-gray-900 transition-colors"
          data-cy="log-in-button"
        >
          Log In
        </button>
      </DialogTrigger>

      <DialogContent className="bg-white text-black p-8 rounded shadow-lg max-w-md mx-auto">
        <DialogDescription className="hidden">Signin Dialog</DialogDescription>
        <DialogTitle className="text-3xl font-bold text-center">
          Welcome back
        </DialogTitle>
        <p className="text-center text-gray-600 mb-8">
          Sign in to your account
        </p>
        <button
          onClick={signInWithGoogle}
          disabled={loading}
          data-cy="google-auth"
          className="w-full flex items-center justify-center bg-black text-white py-2 px-4 rounded hover:bg-gray-900 transition-colors disabled:opacity-60"
        >
          {loading ? "Signing in..." : "Sign in with Google"}
        </button>
        <DialogClose asChild>
          <button className="mt-4 w-full text-center text-sm text-gray-500 hover:underline">
            Cancel
          </button>
        </DialogClose>
      </DialogContent>
    </Dialog>
  );
};

export default LoginDialog;

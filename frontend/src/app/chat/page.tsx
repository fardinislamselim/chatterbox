'use client';

import { LogOut, MessageSquare } from 'lucide-react';
import ProtectedRoute from '@/components/ProtectedRoute';
import { useAuth } from '@/context/AuthContext';

export default function ChatPage() {
  const { user, logout } = useAuth();

  return (
    <ProtectedRoute>
      <div className="flex min-h-screen flex-col bg-slate-950 text-slate-100">
        <header className="flex items-center justify-between border-b border-slate-800 bg-slate-900/70 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-500/15 ring-1 ring-indigo-400/30">
              <MessageSquare className="h-5 w-5 text-indigo-400" />
            </div>
            <div>
              <h1 className="text-base font-semibold text-white">Chatterbox</h1>
              <p className="text-xs text-slate-400">
                Signed in as {user?.name} ({user?.email})
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={logout}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2 text-sm font-medium text-slate-200 transition hover:bg-slate-700"
          >
            <LogOut className="h-4 w-4" />
            Sign out
          </button>
        </header>

        <main className="flex flex-1 items-center justify-center p-6 text-center">
          <div className="max-w-md rounded-2xl border border-slate-800 bg-slate-900/60 p-8">
            <h2 className="text-lg font-semibold text-white">Welcome to your workspace</h2>
            <p className="mt-2 text-sm text-slate-400">
              Your authenticated session and Socket.io connection are active.
            </p>
          </div>
        </main>
      </div>
    </ProtectedRoute>
  );
}

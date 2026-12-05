'use client';

import { useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  Crown,
  Hash,
  Loader2,
  Menu,
  MessageSquare,
  Users,
} from 'lucide-react';
import UserAvatar from '@/components/chat/UserAvatar';
import { cn } from '@/lib/utils';
import type { Group } from '@/types';

interface ConversationAreaProps {
  group: Group | null;
  currentUserId?: string;
  isLoadingGroup: boolean;
  groupError: string | null;
  onOpenMobileSidebar: () => void;
  onOpenCreateModal: () => void;
  onOpenJoinModal: () => void;
}

export default function ConversationArea({
  group,
  currentUserId,
  isLoadingGroup,
  groupError,
  onOpenMobileSidebar,
  onOpenCreateModal,
  onOpenJoinModal,
}: ConversationAreaProps) {
  const [showMembers, setShowMembers] = useState(true);
  const [copiedCode, setCopiedCode] = useState(false);

  const handleCopyInviteCode = async () => {
    if (!group?.inviteCode) return;
    try {
      await navigator.clipboard.writeText(group.inviteCode);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // Clipboard API may be unavailable in insecure contexts
    }
  };

  if (!group && !isLoadingGroup && !groupError) {
    return (
      <section className="flex flex-1 flex-col bg-slate-950">
        <header className="flex items-center border-b border-slate-800 px-4 py-3.5 lg:hidden">
          <button
            type="button"
            onClick={onOpenMobileSidebar}
            aria-label="Open sidebar"
            className="rounded-lg p-2 text-slate-300 transition hover:bg-slate-800"
          >
            <Menu className="h-5 w-5" />
          </button>
          <span className="ml-3 text-sm font-semibold text-white">Chatterbox</span>
        </header>

        <div className="flex flex-1 items-center justify-center p-6">
          <div className="max-w-md text-center">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-500/15 ring-1 ring-indigo-400/30">
              <MessageSquare className="h-7 w-7 text-indigo-400" />
            </div>
            <h2 className="text-xl font-semibold text-white">Select a group to start chatting</h2>
            <p className="mt-2 text-sm text-slate-400">
              Choose an existing group from the sidebar, create a new room, or join one using an
              invite code.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={onOpenCreateModal}
                className="rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500"
              >
                Create Group
              </button>
              <button
                type="button"
                onClick={onOpenJoinModal}
                className="rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-sm font-semibold text-slate-200 transition hover:bg-slate-800"
              >
                Join Group
              </button>
            </div>
          </div>
        </div>
      </section>
    );
  }

  if (isLoadingGroup) {
    return (
      <section className="flex flex-1 flex-col bg-slate-950">
        <header className="flex items-center border-b border-slate-800 px-4 py-3.5 lg:hidden">
          <button
            type="button"
            onClick={onOpenMobileSidebar}
            aria-label="Open sidebar"
            className="rounded-lg p-2 text-slate-300 transition hover:bg-slate-800"
          >
            <Menu className="h-5 w-5" />
          </button>
          <span className="ml-3 text-sm font-semibold text-white">Loading group...</span>
        </header>

        <div className="flex flex-1 items-center justify-center">
          <div className="flex flex-col items-center gap-3 text-slate-400">
            <Loader2 className="h-7 w-7 animate-spin text-indigo-400" />
            <p className="text-sm">Loading group details...</p>
          </div>
        </div>
      </section>
    );
  }

  if (groupError || !group) {
    return (
      <section className="flex flex-1 flex-col bg-slate-950">
        <header className="flex items-center border-b border-slate-800 px-4 py-3.5 lg:hidden">
          <button
            type="button"
            onClick={onOpenMobileSidebar}
            aria-label="Open sidebar"
            className="rounded-lg p-2 text-slate-300 transition hover:bg-slate-800"
          >
            <Menu className="h-5 w-5" />
          </button>
        </header>

        <div className="flex flex-1 items-center justify-center p-6">
          <div className="flex max-w-sm items-start gap-3 rounded-2xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-400" />
            <span>{groupError ?? 'Group could not be loaded.'}</span>
          </div>
        </div>
      </section>
    );
  }

  const members = group.members ?? [];
  const memberCount = group._count?.members ?? members.length;

  return (
    <section className="flex min-w-0 flex-1 flex-col bg-slate-950">
      {/* Group Header */}
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-slate-900/50 px-4 py-3.5 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onOpenMobileSidebar}
            aria-label="Open sidebar"
            className="rounded-lg p-2 text-slate-300 transition hover:bg-slate-800 lg:hidden"
          >
            <Menu className="h-5 w-5" />
          </button>

          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-400 ring-1 ring-indigo-400/30">
            <Hash className="h-5 w-5" />
          </div>

          <div className="min-w-0">
            <h2 className="truncate text-base font-semibold text-white">{group.name}</h2>
            <p className="truncate text-xs text-slate-400">
              {group.description || `${memberCount} ${memberCount === 1 ? 'member' : 'members'}`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleCopyInviteCode}
            title="Copy invite code"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-300 transition hover:bg-slate-800"
          >
            <span className="text-slate-400">Invite:</span>
            <code className="font-mono font-semibold text-indigo-300">{group.inviteCode}</code>
            {copiedCode ? (
              <Check className="h-3.5 w-3.5 text-emerald-400" />
            ) : (
              <Copy className="h-3.5 w-3.5 text-slate-400" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setShowMembers((prev) => !prev)}
            aria-expanded={showMembers}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition',
              showMembers
                ? 'border-indigo-500/40 bg-indigo-500/15 text-indigo-200'
                : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800',
            )}
          >
            <Users className="h-4 w-4" />
            <span>{memberCount}</span>
          </button>
        </div>
      </header>

      {/* Main Content + Members Drawer */}
      <div className="flex min-h-0 flex-1">
        <div className="flex min-w-0 flex-1 flex-col justify-between p-6">
          <div className="flex flex-1 items-center justify-center">
            <div className="max-w-md rounded-2xl border border-slate-800 bg-slate-900/50 p-6 text-center">
              <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-400">
                <Hash className="h-5 w-5" />
              </div>
              <h3 className="text-base font-semibold text-white">Welcome to #{group.name}</h3>
              <p className="mt-1.5 text-sm text-slate-400">
                {group.description
                  ? group.description
                  : 'Group details and member list are loaded. Conversation messages will appear here.'}
              </p>
            </div>
          </div>
        </div>

        {showMembers && (
          <aside className="w-72 shrink-0 overflow-y-auto border-l border-slate-800 bg-slate-900/40 p-4">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Members ({memberCount})
              </h3>
            </div>

            <ul className="space-y-2">
              {members.map((member) => {
                const memberUser = member.user;
                const isSelf = (member.userId ?? memberUser?.id) === currentUserId;
                const isAdmin = member.role === 'ADMIN';

                return (
                  <li
                    key={member.id ?? member.userId ?? memberUser?.id}
                    className="flex items-center gap-3 rounded-xl px-2.5 py-2 transition hover:bg-slate-800/50"
                  >
                    <UserAvatar
                      name={memberUser?.name}
                      avatarUrl={memberUser?.avatarUrl}
                      size="sm"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-sm font-medium text-slate-100">
                          {memberUser?.name ?? 'Unknown User'}
                        </span>
                        {isSelf && (
                          <span className="text-[11px] text-slate-400">(you)</span>
                        )}
                      </div>
                      {memberUser?.email && (
                        <p className="truncate text-xs text-slate-500">{memberUser.email}</p>
                      )}
                    </div>
                    {isAdmin && (
                      <span
                        title="Group Admin"
                        className="inline-flex shrink-0 items-center gap-1 rounded-md bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-amber-300"
                      >
                        <Crown className="h-3 w-3" />
                        Admin
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          </aside>
        )}
      </div>
    </section>
  );
}

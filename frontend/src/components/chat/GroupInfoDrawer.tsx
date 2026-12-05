'use client';

import { useState, type FormEvent } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  Crown,
  Loader2,
  LogOut,
  Pencil,
  ShieldCheck,
  Trash2,
  UserMinus,
  X,
} from 'lucide-react';
import UserAvatar from '@/components/chat/UserAvatar';
import api, { ApiError } from '@/lib/api';
import { cn } from '@/lib/utils';
import type { Group } from '@/types';

export type UserPresence = {
  isOnline: boolean;
  lastSeen: string | null;
};

interface GroupInfoDrawerProps {
  group: Group;
  currentUserId?: string;
  presenceByUserId: Record<string, UserPresence>;
  isOpen: boolean;
  onClose: () => void;
  onGroupUpdated: (updatedGroup: Group) => void;
  onGroupLeftOrDeleted: (groupId: string) => void;
}

const formatLastSeen = (iso: string): string => {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Offline';
  const now = new Date();
  const isToday = date.toDateString() === now.toDateString();
  const timeStr = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  if (isToday) {
    return `Last seen ${timeStr}`;
  }
  return `Last seen ${date.toLocaleDateString([], { month: 'short', day: 'numeric' })} ${timeStr}`;
};

export default function GroupInfoDrawer({
  group,
  currentUserId,
  presenceByUserId,
  isOpen,
  onClose,
  onGroupUpdated,
  onGroupLeftOrDeleted,
}: GroupInfoDrawerProps) {
  const [copiedCode, setCopiedCode] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const [isRenaming, setIsRenaming] = useState(false);
  const [renameValue, setRenameValue] = useState(group.name);
  const [descriptionValue, setDescriptionValue] = useState(group.description ?? '');
  const [isSavingRename, setIsSavingRename] = useState(false);

  const [busyMemberId, setBusyMemberId] = useState<string | null>(null);
  const [isLeaving, setIsLeaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  if (!isOpen) return null;

  const members = group.members ?? [];
  const memberCount = group._count?.members ?? members.length;
  const currentMembership = members.find(
    (m) => (m.userId ?? m.user?.id) === currentUserId,
  );
  const isCurrentUserAdmin = currentMembership?.role === 'ADMIN';

  const handleCopyInviteCode = async () => {
    try {
      await navigator.clipboard.writeText(group.inviteCode);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // Clipboard API may be unavailable in insecure contexts
    }
  };

  const handleRenameSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setActionError(null);

    const trimmedName = renameValue.trim();
    const trimmedDesc = descriptionValue.trim();
    if (trimmedName.length < 2) {
      setActionError('Group name must be at least 2 characters long.');
      return;
    }

    setIsSavingRename(true);
    try {
      const updated = await api.patch<Group>(`/groups/${group.id}`, {
        name: trimmedName,
        ...(trimmedDesc ? { description: trimmedDesc } : {}),
      });
      onGroupUpdated(updated);
      setIsRenaming(false);
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : 'Failed to update group.');
    } finally {
      setIsSavingRename(false);
    }
  };

  const handleTransferAdmin = async (targetUserId: string) => {
    setActionError(null);
    setBusyMemberId(targetUserId);
    try {
      const updated = await api.patch<Group>(`/groups/${group.id}/admin`, {
        userId: targetUserId,
      });
      onGroupUpdated(updated);
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : 'Failed to transfer admin role.');
    } finally {
      setBusyMemberId(null);
    }
  };

  const handleRemoveMember = async (targetUserId: string) => {
    setActionError(null);
    setBusyMemberId(targetUserId);
    try {
      await api.delete(`/groups/${group.id}/members/${targetUserId}`);
      const refreshed = await api.get<Group>(`/groups/${group.id}`);
      onGroupUpdated(refreshed);
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : 'Failed to remove member.');
    } finally {
      setBusyMemberId(null);
    }
  };

  const handleLeaveGroup = async () => {
    setActionError(null);
    setIsLeaving(true);
    try {
      await api.post(`/groups/${group.id}/leave`);
      onGroupLeftOrDeleted(group.id);
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : 'Failed to leave group.');
    } finally {
      setIsLeaving(false);
    }
  };

  const handleDeleteGroup = async () => {
    setActionError(null);
    setIsDeleting(true);
    try {
      await api.delete(`/groups/${group.id}`);
      onGroupLeftOrDeleted(group.id);
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : 'Failed to delete group.');
      setIsDeleting(false);
    }
  };

  return (
    <aside className="fixed inset-y-0 right-0 z-30 flex w-80 shrink-0 flex-col border-l border-slate-800 bg-slate-900/95 shadow-2xl backdrop-blur-sm md:static md:bg-slate-900/50 md:shadow-none">
      {/* Drawer Header */}
      <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3.5">
        <h3 className="text-sm font-semibold text-white">Group Info & Members</h3>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close group info drawer"
          className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 space-y-5 overflow-y-auto p-4">
        {actionError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
            <span>{actionError}</span>
          </div>
        )}

        {/* Group Details / Rename */}
        <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3.5">
          {isRenaming ? (
            <form onSubmit={handleRenameSubmit} className="space-y-2.5">
              <div>
                <label
                  htmlFor="rename-group-input"
                  className="mb-1 block text-xs font-medium text-slate-400"
                >
                  Group name
                </label>
                <input
                  id="rename-group-input"
                  type="text"
                  required
                  maxLength={100}
                  value={renameValue}
                  onChange={(e) => setRenameValue(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-sm text-white outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label
                  htmlFor="rename-desc-input"
                  className="mb-1 block text-xs font-medium text-slate-400"
                >
                  Description
                </label>
                <textarea
                  id="rename-desc-input"
                  rows={2}
                  maxLength={500}
                  value={descriptionValue}
                  onChange={(e) => setDescriptionValue(e.target.value)}
                  className="w-full resize-none rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white outline-none focus:border-indigo-500"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsRenaming(false);
                    setRenameValue(group.name);
                    setDescriptionValue(group.description ?? '');
                  }}
                  className="rounded-lg border border-slate-700 px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingRename}
                  className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-60"
                >
                  {isSavingRename && <Loader2 className="h-3 w-3 animate-spin" />}
                  Save
                </button>
              </div>
            </form>
          ) : (
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-white">{group.name}</p>
                <p className="mt-1 text-xs text-slate-400">
                  {group.description || 'No description provided.'}
                </p>
              </div>
              {isCurrentUserAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    setRenameValue(group.name);
                    setDescriptionValue(group.description ?? '');
                    setActionError(null);
                    setIsRenaming(true);
                  }}
                  title="Rename group"
                  aria-label="Rename group"
                  className="shrink-0 rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-indigo-300"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          )}

          {/* Copyable Invite Code */}
          <div className="mt-3 flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900 px-3 py-2">
            <div>
              <span className="block text-[10px] font-medium uppercase tracking-wider text-slate-500">
                Invite Code
              </span>
              <code className="font-mono text-xs font-semibold text-indigo-300">
                {group.inviteCode}
              </code>
            </div>
            <button
              type="button"
              onClick={handleCopyInviteCode}
              className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800 px-2 py-1 text-xs text-slate-200 transition hover:bg-slate-700"
            >
              {copiedCode ? (
                <>
                  <Check className="h-3 w-3 text-emerald-400" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3" />
                  Copy
                </>
              )}
            </button>
          </div>
        </div>

        {/* Members List */}
        <div>
          <h4 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
            Members ({memberCount})
          </h4>

          <ul className="space-y-2">
            {members.map((member) => {
              const memberUser = member.user;
              const memberUserId = member.userId ?? memberUser?.id ?? '';
              const isSelf = Boolean(currentUserId && memberUserId === currentUserId);
              const isAdmin = member.role === 'ADMIN';
              const presence = memberUserId ? presenceByUserId[memberUserId] : undefined;
              const isOnline = presence?.isOnline ?? isSelf;
              const isBusy = busyMemberId === memberUserId;

              return (
                <li
                  key={member.id ?? memberUserId}
                  className="flex items-center gap-2.5 rounded-xl border border-transparent px-2 py-2 transition hover:border-slate-800 hover:bg-slate-800/40"
                >
                  <div className="relative shrink-0">
                    <UserAvatar
                      name={memberUser?.name}
                      avatarUrl={memberUser?.avatarUrl}
                      size="sm"
                    />
                    <span
                      title={isOnline ? 'Online' : 'Offline'}
                      className={cn(
                        'absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-slate-900',
                        isOnline ? 'bg-emerald-500' : 'bg-slate-600',
                      )}
                    />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-sm font-medium text-slate-100">
                        {memberUser?.name ?? 'Unknown User'}
                      </span>
                      {isSelf && <span className="text-[11px] text-slate-400">(you)</span>}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <span
                        className={cn(
                          'truncate text-[11px]',
                          isOnline ? 'text-emerald-400' : 'text-slate-500',
                        )}
                      >
                        {isOnline
                          ? 'Online'
                          : presence?.lastSeen
                            ? formatLastSeen(presence.lastSeen)
                            : 'Offline'}
                      </span>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <span
                      className={cn(
                        'inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-semibold uppercase',
                        isAdmin
                          ? 'bg-amber-500/15 text-amber-300'
                          : 'bg-slate-800 text-slate-400',
                      )}
                    >
                      {isAdmin && <Crown className="h-3 w-3" />}
                      {member.role}
                    </span>

                    {isCurrentUserAdmin && !isSelf && !isAdmin && memberUserId && (
                      <div className="flex items-center gap-0.5">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleTransferAdmin(memberUserId)}
                          title="Transfer admin role"
                          aria-label={`Transfer admin role to ${memberUser?.name ?? 'member'}`}
                          className="rounded-md p-1 text-slate-400 transition hover:bg-slate-800 hover:text-amber-300 disabled:opacity-50"
                        >
                          {isBusy ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <ShieldCheck className="h-3.5 w-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleRemoveMember(memberUserId)}
                          title="Remove member"
                          aria-label={`Remove ${memberUser?.name ?? 'member'}`}
                          className="rounded-md p-1 text-slate-400 transition hover:bg-slate-800 hover:text-red-400 disabled:opacity-50"
                        >
                          <UserMinus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      {/* Footer Group Actions */}
      <div className="space-y-2 border-t border-slate-800 p-4">
        <button
          type="button"
          disabled={isLeaving || isDeleting}
          onClick={() => void handleLeaveGroup()}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800/80 px-3.5 py-2 text-xs font-semibold text-slate-200 transition hover:bg-slate-800 disabled:opacity-60"
        >
          {isLeaving ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <LogOut className="h-3.5 w-3.5" />
          )}
          Leave Group
        </button>

        {isCurrentUserAdmin &&
          (confirmDelete ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setConfirmDelete(false)}
                className="flex-1 rounded-xl border border-slate-700 px-3 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => void handleDeleteGroup()}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-red-600 px-3 py-2 text-xs font-semibold text-white hover:bg-red-500 disabled:opacity-60"
              >
                {isDeleting ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Trash2 className="h-3.5 w-3.5" />
                )}
                Confirm Delete
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={isLeaving}
              onClick={() => setConfirmDelete(true)}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2 text-xs font-semibold text-red-300 transition hover:bg-red-500/20 disabled:opacity-60"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete Group
            </button>
          ))}
      </div>
    </aside>
  );
}

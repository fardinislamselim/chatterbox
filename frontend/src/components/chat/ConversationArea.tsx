'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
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
import MessageInput from '@/components/chat/MessageInput';
import MessageList from '@/components/chat/MessageList';
import UserAvatar from '@/components/chat/UserAvatar';
import api, { ApiError } from '@/lib/api';
import { connectSocket } from '@/lib/socket';
import { cn } from '@/lib/utils';
import type {
  Group,
  Message,
  PaginatedMessages,
  SocketAckResponse,
  TypingUpdatePayload,
} from '@/types';

const MESSAGES_PAGE_LIMIT = 20;

export type UserPresence = {
  isOnline: boolean;
  lastSeen: string | null;
};

interface ConversationAreaProps {
  group: Group | null;
  currentUserId?: string;
  presenceByUserId: Record<string, UserPresence>;
  isLoadingGroup: boolean;
  groupError: string | null;
  onOpenMobileSidebar: () => void;
  onOpenCreateModal: () => void;
  onOpenJoinModal: () => void;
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

const formatTypingText = (names: string[]): string => {
  if (names.length === 0) return '';
  if (names.length === 1) return `${names[0]} is typing...`;
  if (names.length === 2) return `${names[0]} and ${names[1]} are typing...`;
  return `${names[0]}, ${names[1]}, and ${names.length - 2} ${
    names.length - 2 === 1 ? 'other' : 'others'
  } are typing...`;
};

export default function ConversationArea({
  group,
  currentUserId,
  presenceByUserId,
  isLoadingGroup,
  groupError,
  onOpenMobileSidebar,
  onOpenCreateModal,
  onOpenJoinModal,
}: ConversationAreaProps) {
  const [showMembers, setShowMembers] = useState(true);
  const [copiedCode, setCopiedCode] = useState(false);

  const [messages, setMessages] = useState<Message[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [isLoadingMessages, setIsLoadingMessages] = useState(() => Boolean(group));
  const [isLoadingOlder, setIsLoadingOlder] = useState(false);
  const [messagesError, setMessagesError] = useState<string | null>(null);
  const [socketError, setSocketError] = useState<string | null>(null);
  const [typingUserIds, setTypingUserIds] = useState<string[]>([]);

  const groupId = group?.id ?? null;

  // Fetch initial 20 messages for the active group
  useEffect(() => {
    if (!groupId) return;

    let active = true;

    const loadInitialMessages = async () => {
      try {
        const data = await api.get<PaginatedMessages>(
          `/groups/${groupId}/messages?limit=${MESSAGES_PAGE_LIMIT}`,
        );
        if (active) {
          setMessages(data.messages);
          setNextCursor(data.nextCursor);
          setHasMore(data.hasMore);
          setMessagesError(null);
        }
      } catch (err) {
        if (active) {
          setMessagesError(err instanceof ApiError ? err.message : 'Failed to load messages.');
        }
      } finally {
        if (active) {
          setIsLoadingMessages(false);
        }
      }
    };

    void loadInitialMessages();

    return () => {
      active = false;
    };
  }, [groupId]);

  // Connect Socket.io, join/rejoin room on connect/reconnect, and listen to message:new & typing:update
  useEffect(() => {
    if (!groupId) return;

    const socket = connectSocket();

    const joinRoom = () => {
      socket.emit(
        'group:join',
        { groupId },
        (ack: SocketAckResponse<{ groupId: string; room: string; role: string }>) => {
          if (!ack?.success) {
            setSocketError(ack?.message ?? 'Failed to join real-time group room.');
          } else {
            setSocketError(null);
          }
        },
      );
    };

    const handleNewMessage = (incoming: Message) => {
      if (incoming.groupId !== groupId) return;

      setMessages((prev) => {
        if (prev.some((msg) => msg.id === incoming.id)) {
          return prev;
        }
        return [...prev, incoming];
      });
    };

    const handleTypingUpdate = (payload: TypingUpdatePayload) => {
      if (payload.groupId !== groupId || payload.userId === currentUserId) {
        return;
      }

      setTypingUserIds((prev) => {
        if (payload.isTyping) {
          return prev.includes(payload.userId) ? prev : [...prev, payload.userId];
        }
        return prev.filter((id) => id !== payload.userId);
      });
    };

    socket.on('connect', joinRoom);
    socket.on('message:new', handleNewMessage);
    socket.on('typing:update', handleTypingUpdate);

    if (socket.connected) {
      joinRoom();
    }

    return () => {
      socket.off('connect', joinRoom);
      socket.off('message:new', handleNewMessage);
      socket.off('typing:update', handleTypingUpdate);
      if (socket.connected) {
        socket.emit('group:leave', { groupId });
      }
    };
  }, [groupId, currentUserId]);

  const handleLoadOlder = useCallback(async () => {
    if (!groupId || !nextCursor || isLoadingOlder) return;

    setIsLoadingOlder(true);
    setMessagesError(null);

    try {
      const data = await api.get<PaginatedMessages>(
        `/groups/${groupId}/messages?limit=${MESSAGES_PAGE_LIMIT}&cursor=${encodeURIComponent(
          nextCursor,
        )}`,
      );
      setMessages((prev) => {
        const existingIds = new Set(prev.map((m) => m.id));
        const olderUnique = data.messages.filter((m) => !existingIds.has(m.id));
        return [...olderUnique, ...prev];
      });
      setNextCursor(data.nextCursor);
      setHasMore(data.hasMore);
    } catch (err) {
      setMessagesError(
        err instanceof ApiError ? err.message : 'Failed to load older messages.',
      );
    } finally {
      setIsLoadingOlder(false);
    }
  }, [groupId, nextCursor, isLoadingOlder]);

  const handleSendMessage = useCallback(
    (content: string): Promise<{ success: boolean; message?: string }> => {
      if (!groupId) {
        return Promise.resolve({ success: false, message: 'No group selected.' });
      }

      const socket = connectSocket();
      if (!socket.connected) {
        return Promise.resolve({
          success: false,
          message: 'Socket is disconnected. Reconnecting...',
        });
      }

      return new Promise((resolve) => {
        socket.emit(
          'message:send',
          { groupId, content },
          (ack: SocketAckResponse<Message>) => {
            if (!ack) {
              resolve({ success: false, message: 'No acknowledgement from server.' });
              return;
            }
            if (ack.success) {
              setMessages((prev) => {
                if (prev.some((msg) => msg.id === ack.data.id)) {
                  return prev;
                }
                return [...prev, ack.data];
              });
              resolve({ success: true });
            } else {
              resolve({ success: false, message: ack.message });
            }
          },
        );
      });
    },
    [groupId],
  );

  const handleTypingStart = useCallback(() => {
    if (!groupId) return;
    const socket = connectSocket();
    if (socket.connected) {
      socket.emit('typing:start', { groupId });
    }
  }, [groupId]);

  const handleTypingStop = useCallback(() => {
    if (!groupId) return;
    const socket = connectSocket();
    if (socket.connected) {
      socket.emit('typing:stop', { groupId });
    }
  }, [groupId]);

  const typingNames = useMemo(() => {
    const membersList = group?.members ?? [];
    return typingUserIds.map((uid) => {
      const match = membersList.find((m) => (m.userId ?? m.user?.id) === uid);
      return match?.user?.name ?? 'Someone';
    });
  }, [group?.members, typingUserIds]);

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

      {socketError && (
        <div className="flex items-center gap-2 border-b border-amber-500/30 bg-amber-500/10 px-4 py-2 text-xs text-amber-200 sm:px-6">
          <AlertCircle className="h-3.5 w-3.5 shrink-0 text-amber-400" />
          <span>{socketError}</span>
        </div>
      )}

      {/* Main Content + Members Drawer */}
      <div className="flex min-h-0 flex-1">
        <div className="flex min-w-0 flex-1 flex-col">
          <MessageList
            messages={messages}
            currentUserId={currentUserId}
            isLoadingInitial={isLoadingMessages}
            isLoadingOlder={isLoadingOlder}
            hasMore={hasMore}
            error={messagesError}
            onLoadOlder={() => void handleLoadOlder()}
          />

          {/* Live Typing Indicator Bar */}
          {typingNames.length > 0 && (
            <div className="flex items-center gap-2 px-4 py-1.5 text-xs text-slate-400 sm:px-6">
              <span className="inline-flex items-center gap-1">
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-indigo-400 [animation-delay:-0.3s]" />
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-indigo-400 [animation-delay:-0.15s]" />
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-indigo-400" />
              </span>
              <span>{formatTypingText(typingNames)}</span>
            </div>
          )}

          <MessageInput
            onSendMessage={handleSendMessage}
            onTypingStart={handleTypingStart}
            onTypingStop={handleTypingStop}
          />
        </div>

        {showMembers && (
          <aside className="hidden w-72 shrink-0 overflow-y-auto border-l border-slate-800 bg-slate-900/40 p-4 md:block">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Members ({memberCount})
              </h3>
            </div>

            <ul className="space-y-2">
              {members.map((member) => {
                const memberUser = member.user;
                const memberUserId = member.userId ?? memberUser?.id;
                const isSelf = Boolean(currentUserId && memberUserId === currentUserId);
                const isAdmin = member.role === 'ADMIN';
                const presence = memberUserId ? presenceByUserId[memberUserId] : undefined;
                const isOnline = presence?.isOnline ?? isSelf;

                return (
                  <li
                    key={member.id ?? memberUserId}
                    className="flex items-center gap-3 rounded-xl px-2.5 py-2 transition hover:bg-slate-800/50"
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

                      <p
                        className={cn(
                          'truncate text-xs',
                          isOnline ? 'text-emerald-400' : 'text-slate-500',
                        )}
                      >
                        {isOnline
                          ? 'Online'
                          : presence?.lastSeen
                            ? formatLastSeen(presence.lastSeen)
                            : memberUser?.email ?? 'Offline'}
                      </p>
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

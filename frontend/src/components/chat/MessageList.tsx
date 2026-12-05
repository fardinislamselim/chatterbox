'use client';

import { useEffect, useLayoutEffect, useRef } from 'react';
import { AlertCircle, ChevronUp, Loader2, MessageSquare } from 'lucide-react';
import UserAvatar from '@/components/chat/UserAvatar';
import { cn } from '@/lib/utils';
import type { Message } from '@/types';

interface MessageListProps {
  messages: Message[];
  currentUserId?: string;
  isLoadingInitial: boolean;
  isLoadingOlder: boolean;
  hasMore: boolean;
  error: string | null;
  onLoadOlder: () => void;
}

const formatTimestamp = (iso: string): string => {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
};

export default function MessageList({
  messages,
  currentUserId,
  isLoadingInitial,
  isLoadingOlder,
  hasMore,
  error,
  onLoadOlder,
}: MessageListProps) {
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const previousScrollHeightRef = useRef<number | null>(null);
  const previousLastMessageIdRef = useRef<string | null>(null);

  // Preserve scroll position when older messages are prepended
  useLayoutEffect(() => {
    const container = scrollContainerRef.current;
    if (!container || previousScrollHeightRef.current === null) return;

    const delta = container.scrollHeight - previousScrollHeightRef.current;
    container.scrollTop += delta;
    previousScrollHeightRef.current = null;
  }, [messages.length]);

  // Scroll to bottom on initial load or when a new message is appended at the end
  useEffect(() => {
    const lastId = messages[messages.length - 1]?.id ?? null;
    if (lastId && lastId !== previousLastMessageIdRef.current) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
    previousLastMessageIdRef.current = lastId;
  }, [messages]);

  const handleLoadOlderClick = () => {
    if (scrollContainerRef.current) {
      previousScrollHeightRef.current = scrollContainerRef.current.scrollHeight;
    }
    onLoadOlder();
  };

  if (isLoadingInitial) {
    return (
      <div className="flex flex-1 items-center justify-center p-6">
        <div className="flex flex-col items-center gap-2.5 text-slate-400">
          <Loader2 className="h-6 w-6 animate-spin text-indigo-400" />
          <p className="text-sm">Loading messages...</p>
        </div>
      </div>
    );
  }

  if (error && messages.length === 0) {
    return (
      <div className="flex flex-1 items-center justify-center p-6">
        <div className="flex max-w-sm items-start gap-2.5 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
          <span>{error}</span>
        </div>
      </div>
    );
  }

  return (
    <div ref={scrollContainerRef} className="flex-1 overflow-y-auto px-4 py-4 sm:px-6">
      {hasMore && (
        <div className="mb-4 flex justify-center">
          <button
            type="button"
            onClick={handleLoadOlderClick}
            disabled={isLoadingOlder}
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-700 bg-slate-900 px-3.5 py-1.5 text-xs font-medium text-slate-300 transition hover:bg-slate-800 hover:text-white disabled:opacity-60"
          >
            {isLoadingOlder ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Loading older messages...
              </>
            ) : (
              <>
                <ChevronUp className="h-3.5 w-3.5" />
                Load older messages
              </>
            )}
          </button>
        </div>
      )}

      {error && messages.length > 0 && (
        <div className="mb-4 flex items-center justify-center">
          <span className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-1.5 text-xs text-red-300">
            {error}
          </span>
        </div>
      )}

      {messages.length === 0 ? (
        <div className="flex h-full min-h-[200px] flex-col items-center justify-center text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-900 text-slate-500 ring-1 ring-slate-800">
            <MessageSquare className="h-6 w-6" />
          </div>
          <p className="text-sm font-medium text-slate-300">No messages yet</p>
          <p className="mt-1 text-xs text-slate-500">
            Send the first message to start the conversation.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {messages.map((message) => {
            if (message.type === 'SYSTEM') {
              return (
                <div key={message.id} className="flex justify-center py-1">
                  <span className="rounded-full border border-slate-800 bg-slate-900/80 px-3.5 py-1 text-center text-xs text-slate-400">
                    {message.content}
                  </span>
                </div>
              );
            }

            const isOwn = Boolean(currentUserId && message.senderId === currentUserId);
            const senderName = message.sender?.name ?? 'Deleted User';

            return (
              <div
                key={message.id}
                className={cn('flex items-end gap-2.5', isOwn ? 'flex-row-reverse' : 'flex-row')}
              >
                {!isOwn && (
                  <UserAvatar
                    name={senderName}
                    avatarUrl={message.sender?.avatarUrl}
                    size="sm"
                  />
                )}

                <div
                  className={cn(
                    'flex max-w-[78%] flex-col sm:max-w-[68%]',
                    isOwn ? 'items-end' : 'items-start',
                  )}
                >
                  <div className="mb-1 flex items-center gap-2 px-1">
                    {!isOwn && (
                      <span className="text-xs font-medium text-slate-300">{senderName}</span>
                    )}
                    <span className="text-[11px] text-slate-500">
                      {formatTimestamp(message.createdAt)}
                    </span>
                  </div>

                  <div
                    className={cn(
                      'rounded-2xl px-4 py-2.5 text-sm leading-relaxed break-words whitespace-pre-wrap',
                      isOwn
                        ? 'rounded-br-sm bg-indigo-600 text-white'
                        : 'rounded-bl-sm border border-slate-800 bg-slate-900 text-slate-100',
                    )}
                  >
                    {message.content}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div ref={bottomRef} />
    </div>
  );
}

'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, X } from 'lucide-react';
import ProtectedRoute from '@/components/ProtectedRoute';
import ChatSidebar from '@/components/chat/ChatSidebar';
import ConversationArea from '@/components/chat/ConversationArea';
import type { UserPresence } from '@/components/chat/GroupInfoDrawer';
import { CreateGroupModal, JoinGroupModal } from '@/components/chat/GroupModals';
import { useAuth } from '@/context/AuthContext';
import api, { ApiError } from '@/lib/api';
import { connectSocket } from '@/lib/socket';
import type { Group, MemberRemovedPayload, PresenceUpdatePayload } from '@/types';

function ChatWorkspace() {
  const { user, logout } = useAuth();

  const [groups, setGroups] = useState<Group[]>([]);
  const [isLoadingGroups, setIsLoadingGroups] = useState(true);
  const [groupsError, setGroupsError] = useState<string | null>(null);

  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  const [selectedGroup, setSelectedGroup] = useState<Group | null>(null);
  const [isLoadingGroup, setIsLoadingGroup] = useState(false);
  const [groupError, setGroupError] = useState<string | null>(null);
  const [removedNotice, setRemovedNotice] = useState<string | null>(null);

  const [presenceByUserId, setPresenceByUserId] = useState<Record<string, UserPresence>>({});

  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isJoinModalOpen, setIsJoinModalOpen] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  const activeRequestIdRef = useRef(0);
  const selectedGroupIdRef = useRef<string | null>(null);

  useEffect(() => {
    selectedGroupIdRef.current = selectedGroupId;
  }, [selectedGroupId]);

  const fetchGroups = useCallback(async () => {
    setIsLoadingGroups(true);
    setGroupsError(null);
    try {
      const data = await api.get<Group[]>('/groups');
      setGroups(data);
    } catch (err) {
      setGroupsError(err instanceof ApiError ? err.message : 'Failed to load groups.');
    } finally {
      setIsLoadingGroups(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    const loadInitialGroups = async () => {
      try {
        const data = await api.get<Group[]>('/groups');
        if (active) {
          setGroups(data);
          setGroupsError(null);
        }
      } catch (err) {
        if (active) {
          setGroupsError(err instanceof ApiError ? err.message : 'Failed to load groups.');
        }
      } finally {
        if (active) {
          setIsLoadingGroups(false);
        }
      }
    };

    void loadInitialGroups();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const socket = connectSocket();

    const handlePresenceUpdate = (payload: PresenceUpdatePayload) => {
      setPresenceByUserId((prev) => ({
        ...prev,
        [payload.userId]: {
          isOnline: payload.isOnline,
          lastSeen: payload.lastSeen,
        },
      }));
    };

    const handleMemberRemoved = (payload: MemberRemovedPayload) => {
      if (payload.userId === user?.id) {
        setGroups((prev) => prev.filter((item) => item.id !== payload.groupId));
        if (selectedGroupIdRef.current === payload.groupId) {
          activeRequestIdRef.current += 1;
          setSelectedGroupId(null);
          setSelectedGroup(null);
          setGroupError(null);
          setIsLoadingGroup(false);
          setRemovedNotice('You were removed from the group by an admin.');
        }
        void fetchGroups();
        return;
      }

      if (selectedGroupIdRef.current === payload.groupId) {
        void api
          .get<Group>(`/groups/${payload.groupId}`)
          .then((updated) => {
            if (selectedGroupIdRef.current === payload.groupId) {
              setSelectedGroup(updated);
            }
          })
          .catch(() => undefined);
      }
    };

    socket.on('presence:update', handlePresenceUpdate);
    socket.on('member:removed', handleMemberRemoved);

    return () => {
      socket.off('presence:update', handlePresenceUpdate);
      socket.off('member:removed', handleMemberRemoved);
    };
  }, [fetchGroups, user?.id]);

  const handleSelectGroup = useCallback(async (groupId: string) => {
    const requestId = ++activeRequestIdRef.current;
    setRemovedNotice(null);
    setSelectedGroupId(groupId);
    setIsLoadingGroup(true);
    setGroupError(null);

    try {
      const data = await api.get<Group>(`/groups/${groupId}`);
      if (activeRequestIdRef.current === requestId) {
        setSelectedGroup(data);
      }
    } catch (err) {
      if (activeRequestIdRef.current === requestId) {
        setSelectedGroup(null);
        setGroupError(err instanceof ApiError ? err.message : 'Failed to load group details.');
      }
    } finally {
      if (activeRequestIdRef.current === requestId) {
        setIsLoadingGroup(false);
      }
    }
  }, []);

  const handleGroupAdded = (group: Group) => {
    activeRequestIdRef.current += 1;
    setRemovedNotice(null);
    setGroups((prev) => {
      const exists = prev.some((item) => item.id === group.id);
      if (exists) {
        return prev.map((item) => (item.id === group.id ? group : item));
      }
      return [group, ...prev];
    });
    setSelectedGroupId(group.id);
    setSelectedGroup(group);
    setGroupError(null);
    setIsLoadingGroup(false);
  };

  const handleGroupUpdated = useCallback((updatedGroup: Group) => {
    setSelectedGroup(updatedGroup);
    setGroups((prev) =>
      prev.map((item) =>
        item.id === updatedGroup.id
          ? {
              ...item,
              name: updatedGroup.name,
              description: updatedGroup.description,
              _count: updatedGroup._count,
            }
          : item,
      ),
    );
  }, []);

  const handleGroupLeftOrDeleted = useCallback(
    (groupId: string) => {
      activeRequestIdRef.current += 1;
      setGroups((prev) => prev.filter((item) => item.id !== groupId));
      if (selectedGroupIdRef.current === groupId) {
        setSelectedGroupId(null);
        setSelectedGroup(null);
        setGroupError(null);
        setIsLoadingGroup(false);
      }
      void fetchGroups();
    },
    [fetchGroups],
  );

  return (
    <div className="flex h-screen overflow-hidden bg-slate-950 text-slate-100">
      <ChatSidebar
        user={user}
        groups={groups}
        selectedGroupId={selectedGroupId}
        isLoadingGroups={isLoadingGroups}
        groupsError={groupsError}
        isMobileOpen={isMobileSidebarOpen}
        onCloseMobile={() => setIsMobileSidebarOpen(false)}
        onSelectGroup={(groupId) => void handleSelectGroup(groupId)}
        onOpenCreateModal={() => setIsCreateModalOpen(true)}
        onOpenJoinModal={() => setIsJoinModalOpen(true)}
        onRetryGroups={() => void fetchGroups()}
        onLogout={logout}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        {removedNotice && (
          <div className="flex items-center justify-between gap-3 border-b border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200 sm:px-6">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 text-amber-400" />
              <span>{removedNotice}</span>
            </div>
            <button
              type="button"
              onClick={() => setRemovedNotice(null)}
              aria-label="Dismiss notice"
              className="rounded p-1 text-amber-300 hover:bg-amber-500/20"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        <ConversationArea
          key={selectedGroup?.id ?? 'empty'}
          group={selectedGroup}
          currentUserId={user?.id}
          presenceByUserId={presenceByUserId}
          isLoadingGroup={isLoadingGroup}
          groupError={groupError}
          onOpenMobileSidebar={() => setIsMobileSidebarOpen(true)}
          onOpenCreateModal={() => setIsCreateModalOpen(true)}
          onOpenJoinModal={() => setIsJoinModalOpen(true)}
          onGroupUpdated={handleGroupUpdated}
          onGroupLeftOrDeleted={handleGroupLeftOrDeleted}
        />
      </div>

      <CreateGroupModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onSuccess={handleGroupAdded}
      />

      <JoinGroupModal
        isOpen={isJoinModalOpen}
        onClose={() => setIsJoinModalOpen(false)}
        onSuccess={handleGroupAdded}
      />
    </div>
  );
}

export default function ChatPage() {
  return (
    <ProtectedRoute>
      <ChatWorkspace />
    </ProtectedRoute>
  );
}

'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import ProtectedRoute from '@/components/ProtectedRoute';
import ChatSidebar from '@/components/chat/ChatSidebar';
import ConversationArea, { type UserPresence } from '@/components/chat/ConversationArea';
import { CreateGroupModal, JoinGroupModal } from '@/components/chat/GroupModals';
import { useAuth } from '@/context/AuthContext';
import api, { ApiError } from '@/lib/api';
import { connectSocket } from '@/lib/socket';
import type { Group, PresenceUpdatePayload } from '@/types';

function ChatWorkspace() {
  const { user, logout } = useAuth();

  const [groups, setGroups] = useState<Group[]>([]);
  const [isLoadingGroups, setIsLoadingGroups] = useState(true);
  const [groupsError, setGroupsError] = useState<string | null>(null);

  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  const [selectedGroup, setSelectedGroup] = useState<Group | null>(null);
  const [isLoadingGroup, setIsLoadingGroup] = useState(false);
  const [groupError, setGroupError] = useState<string | null>(null);

  const [presenceByUserId, setPresenceByUserId] = useState<Record<string, UserPresence>>({});

  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isJoinModalOpen, setIsJoinModalOpen] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  const activeRequestIdRef = useRef(0);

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

    socket.on('presence:update', handlePresenceUpdate);

    return () => {
      socket.off('presence:update', handlePresenceUpdate);
    };
  }, []);

  const handleSelectGroup = useCallback(async (groupId: string) => {
    const requestId = ++activeRequestIdRef.current;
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
      />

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

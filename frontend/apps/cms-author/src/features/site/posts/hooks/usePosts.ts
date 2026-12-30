import { useCallback, useState } from 'react';

import { isValidPostGroupCode } from '@/features/site/posts/lib/post-group-code';
import {
  createPost,
  createPostGroup,
  deletePost,
  deletePostGroup,
  fetchPostGroups,
  fetchPosts,
  incrementPostViewCount,
  updatePost,
  updatePostGroup,
} from '@/features/site/posts/services/posts';
import type {
  PostGroupItem,
  PostGroupWriteRequest,
  PostItem,
  PostWriteRequest,
} from '@/features/site/posts/types';

import type { ApiResponse } from '@sunset/api-common';

export function usePosts() {
  const [groups, setGroups] = useState<readonly PostGroupItem[]>([]);
  const [posts, setPosts] = useState<readonly PostItem[]>([]);

  const [groupForm, setGroupForm] = useState({
    groupCode: '',
    groupName: '',
    description: '',
    active: 'true',
  });
  const [postForm, setPostForm] = useState({
    groupId: '',
    title: '',
    bodyHtml: '',
    status: 'DRAFT',
    active: 'true',
  });

  const [editingGroupId, setEditingGroupId] = useState<number | null>(null);
  const [editingPostId, setEditingPostId] = useState<number | null>(null);

  const load = useCallback(
    async (
      postFilters?: Readonly<{
        groupCode?: string;
        title?: string;
        status?: string;
        sortBy?: string;
        sortDir?: string;
      }>,
    ) => {
      const [groupRes, postRes] = await Promise.all([fetchPostGroups(), fetchPosts(postFilters)]);
      if (groupRes.success && groupRes.data != null) {
        setGroups(groupRes.data);
      }
      if (postRes.success && postRes.data != null) {
        setPosts(postRes.data);
      }
      return { groupRes, postRes };
    },
    [],
  );

  const saveGroup = async (): Promise<ApiResponse<boolean>> => {
    if (!isValidPostGroupCode(groupForm.groupCode)) {
      return {
        success: false,
        code: 'VALIDATION',
        message: '그룹 코드는 영문 대문자(A–Z)만 입력할 수 있습니다.',
        data: null,
        timestamp: new Date().toISOString(),
      };
    }
    const body: PostGroupWriteRequest = {
      groupCode: groupForm.groupCode.trim(),
      groupName: groupForm.groupName,
      description: groupForm.description,
      active: groupForm.active === 'true',
    };
    const res =
      editingGroupId == null ? await createPostGroup(body) : await updatePostGroup(String(editingGroupId), body);
    if (res.success) {
      setEditingGroupId(null);
      setGroupForm({ groupCode: '', groupName: '', description: '', active: 'true' });
    }
    return res;
  };

  const savePost = async () => {
    const body: PostWriteRequest = {
      groupId: Number(postForm.groupId),
      title: postForm.title,
      bodyHtml: postForm.bodyHtml,
      status: postForm.status,
      active: postForm.active === 'true',
    };
    const res = editingPostId == null ? await createPost(body) : await updatePost(String(editingPostId), body);
    if (res.success) {
      setEditingPostId(null);
      setPostForm({ groupId: '', title: '', bodyHtml: '', status: 'DRAFT', active: 'true' });
    }
    return res;
  };

  const removePost = async (postId: number) => {
    return deletePost(String(postId));
  };

  const removeGroup = async (groupId: number) => {
    return deletePostGroup(String(groupId));
  };

  const fillPostForEdit = (post: PostItem) => {
    setEditingPostId(post.id);
    setPostForm({
      groupId: String(post.groupId),
      title: post.title,
      bodyHtml: post.bodyHtml,
      status: post.status,
      active: String(post.active),
    });
  };

  const fillGroupForEdit = (group: PostGroupItem) => {
    setEditingGroupId(group.id);
    setGroupForm({
      groupCode: group.groupCode,
      groupName: group.groupName,
      description: group.description ?? '',
      active: String(group.active),
    });
  };

  const increaseViewCount = async (postId: number) => {
    return incrementPostViewCount(String(postId));
  };

  return {
    groups,
    posts,
    groupForm,
    postForm,
    setGroupForm,
    setPostForm,
    editingGroupId,
    setEditingGroupId,
    editingPostId,
    setEditingPostId,
    load,
    saveGroup,
    savePost,
    removePost,
    removeGroup,
    fillPostForEdit,
    fillGroupForEdit,
    increaseViewCount,
  };
}

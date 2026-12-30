'use client';

import { FC, useCallback, useEffect, useMemo, useState } from 'react';
import useSWR from 'swr';
import clsx from 'clsx';
import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';
import { useFetch } from '@gitroom/helpers/utils/custom.fetch';
import { useT } from '@gitroom/react/translation/get.transation.service.client';
import { useToaster } from '@gitroom/react/toaster/toaster';
import { Button } from '@gitroom/react/form/button';
import { useIntegrationList } from '@gitroom/frontend/components/launches/helpers/use.integration.list';
import { PlatformIcon } from '@gitroom/frontend/components/ui/platform.icon.component';

dayjs.extend(relativeTime);

interface InboxChannel {
  id: string;
  name: string;
  picture: string;
  identifier: string;
  disabled: boolean;
  inbox: boolean;
}

interface InboxPost {
  id: string;
  content: string;
  image: string;
  publishDate: string;
  releaseURL: string;
}

interface PlatformComment {
  id: string;
  author: string;
  picture?: string;
  text: string;
  date: string;
  likes?: number;
  fromChannel?: boolean;
  canReply: boolean;
  replies: PlatformComment[];
}

const useInboxPosts = (integrationId?: string) => {
  const fetch = useFetch();
  const load = useCallback(async (path: string) => {
    return (await fetch(path)).json();
  }, []);
  return useSWR<InboxPost[]>(
    integrationId ? `/posts/inbox/${integrationId}` : null,
    load
  );
};

const usePlatformComments = (postId?: string) => {
  const fetch = useFetch();
  const load = useCallback(async (path: string) => {
    return (await fetch(path)).json();
  }, []);
  return useSWR<{ comments: PlatformComment[]; error?: string }>(
    postId ? `/posts/${postId}/platform-comments` : null,
    load,
    { revalidateOnFocus: false }
  );
};

const Column: FC<{
  title: string;
  className?: string;
  children: React.ReactNode;
}> = ({ title, className, children }) => (
  <div
    className={clsx(
      'bg-newBgColorInner p-[20px] mobile:p-[12px] flex flex-col gap-[12px] min-h-0',
      className
    )}
  >
    <h2 className="text-[18px] font-[600]">{title}</h2>
    <div className="flex flex-col gap-[8px] flex-1 min-h-0 overflow-y-auto scrollbar scrollbar-thumb-fifth scrollbar-track-newBgColor">
      {children}
    </div>
  </div>
);

const Empty: FC<{ text: string }> = ({ text }) => (
  <p className="text-[13px] text-textItemBlur bg-newBgLineColor rounded-[10px] p-[14px]">
    {text}
  </p>
);

const Loading = () => (
  <div className="flex flex-col gap-[8px]">
    {[0, 1, 2].map((p) => (
      <div
        key={p}
        className="h-[56px] rounded-[10px] bg-newBgLineColor animate-pulse"
      />
    ))}
  </div>
);

const ReplyBox: FC<{
  postId: string;
  commentId: string;
  onDone: (reply?: PlatformComment) => void;
}> = ({ postId, commentId, onDone }) => {
  const t = useT();
  const fetch = useFetch();
  const toaster = useToaster();
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);

  const send = useCallback(async () => {
    if (!message.trim()) {
      return;
    }
    setLoading(true);
    try {
      const { reply, error } = await (
        await fetch(`/posts/${postId}/platform-comments/${commentId}/reply`, {
          method: 'POST',
          body: JSON.stringify({ message: message.trim() }),
        })
      ).json();
      if (!reply) {
        toaster.show(
          error || t('inbox_reply_failed', 'The reply could not be posted'),
          'warning'
        );
        return;
      }
      toaster.show(t('inbox_reply_sent', 'Reply posted'), 'success');
      onDone(reply);
    } catch (err) {
      toaster.show(
        t('inbox_reply_failed', 'The reply could not be posted'),
        'warning'
      );
    } finally {
      setLoading(false);
    }
  }, [message, postId, commentId, onDone]);

  return (
    <div className="flex flex-col gap-[8px] mt-[8px]">
      <textarea
        autoFocus={true}
        value={message}
        maxLength={2000}
        onChange={(e) => setMessage(e.target.value)}
        placeholder={t('write_a_reply', 'Write a reply...')}
        className="min-h-[80px] resize-none bg-newBgLineColor border border-newTableBorder rounded-[8px] p-[10px] text-[14px] outline-none"
      />
      <div className="flex gap-[8px] justify-end">
        <Button type="button" secondary={true} onClick={() => onDone()}>
          {t('cancel', 'Cancel')}
        </Button>
        <Button
          type="button"
          loading={loading}
          disabled={!message.trim()}
          onClick={send}
        >
          {t('reply', 'Reply')}
        </Button>
      </div>
    </div>
  );
};

const CommentItem: FC<{
  comment: PlatformComment;
  channelName: string;
  postId?: string;
  onReplied?: (reply: PlatformComment) => void;
}> = ({ comment, channelName, postId, onReplied }) => {
  const t = useT();
  const [replying, setReplying] = useState(false);
  const author = comment.fromChannel
    ? comment.author || channelName
    : comment.author || t('inbox_unknown_author', 'Someone');

  return (
    <div className="flex gap-[10px]">
      {comment.picture ? (
        <img
          className="w-[32px] h-[32px] rounded-full shrink-0"
          src={comment.picture}
          alt={author}
        />
      ) : (
        <div className="w-[32px] h-[32px] rounded-full shrink-0 bg-newBgColorInner flex items-center justify-center text-[13px] font-[600] uppercase">
          {author.replace(/^@/, '').slice(0, 1)}
        </div>
      )}
      <div className="flex flex-col flex-1 min-w-0">
        <div className="flex items-center gap-[8px] text-[13px] flex-wrap">
          <span className="font-[600]">{author}</span>
          {comment.fromChannel && (
            <span className="rounded-full bg-btnPrimary/20 px-[8px] py-[1px] text-[11px]">
              {t('inbox_channel', 'Channel')}
            </span>
          )}
          {!!comment.date && (
            <span className="text-textItemBlur">
              {dayjs(comment.date).fromNow()}
            </span>
          )}
        </div>
        <p className="text-[14px] whitespace-pre-wrap break-words">
          {comment.text}
        </p>
        <div className="flex items-center gap-[14px] text-[12px] text-textItemBlur mt-[2px]">
          {!!comment.likes && (
            <span>
              {comment.likes}{' '}
              {comment.likes === 1
                ? t('inbox_like', 'like')
                : t('inbox_likes', 'likes')}
            </span>
          )}
          {comment.canReply && postId && !replying && (
            <button
              type="button"
              className="hover:text-newTextColor"
              onClick={() => setReplying(true)}
            >
              {t('reply', 'Reply')}
            </button>
          )}
        </div>
        {replying && postId && (
          <ReplyBox
            postId={postId}
            commentId={comment.id}
            onDone={(reply) => {
              setReplying(false);
              if (reply) {
                onReplied?.(reply);
              }
            }}
          />
        )}
        {!!comment.replies.length && (
          <div className="flex flex-col gap-[12px] mt-[12px] ps-[12px] border-s border-newTableBorder">
            {comment.replies.map((reply) => (
              <CommentItem
                key={reply.id}
                comment={reply}
                channelName={channelName}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

const Comments: FC<{ post: InboxPost; channel: InboxChannel }> = ({
  post,
  channel,
}) => {
  const t = useT();
  const { data, isLoading, isValidating, mutate } = usePlatformComments(
    post.id
  );

  // the new reply shows under its comment right away, without reloading
  const addReply = useCallback(
    (commentId: string) => (reply: PlatformComment) => {
      mutate(
        (current) =>
          current && {
            ...current,
            comments: current.comments.map((comment) =>
              comment.id === commentId
                ? {
                    ...comment,
                    replies: [
                      ...comment.replies,
                      { ...reply, author: reply.author || channel.name },
                    ],
                  }
                : comment
            ),
          },
        { revalidate: false }
      );
    },
    [channel.name]
  );

  return (
    <>
      <div className="flex items-center gap-[12px] flex-wrap">
        <p className="text-[13px] text-textItemBlur flex-1 min-w-0 truncate">
          {post.content}
        </p>
        {!!post.releaseURL && (
          <a
            href={post.releaseURL}
            target="_blank"
            rel="noreferrer"
            className="text-[13px] text-btnPrimary hover:underline"
          >
            {t('inbox_open_post', 'Open post')}
          </a>
        )}
        <button
          type="button"
          disabled={isValidating}
          onClick={() => mutate()}
          className="text-[13px] text-textItemBlur hover:text-newTextColor disabled:opacity-50"
        >
          {t('refresh', 'Refresh')}
        </button>
      </div>
      {isLoading ? (
        <Loading />
      ) : data?.error ? (
        <Empty text={data.error} />
      ) : !data?.comments?.length ? (
        <Empty text={t('inbox_no_comments', 'No comments on this post yet')} />
      ) : (
        <div className="flex flex-col gap-[16px]">
          {data.comments.map((comment) => (
            <div
              key={comment.id}
              className="bg-newBgLineColor rounded-[10px] p-[14px]"
            >
              <CommentItem
                comment={comment}
                channelName={channel.name}
                postId={post.id}
                onReplied={addReply(comment.id)}
              />
            </div>
          ))}
        </div>
      )}
    </>
  );
};

export const InboxPage: FC = () => {
  const t = useT();
  const { data: integrations, isLoading: loadingChannels } =
    useIntegrationList();
  const channels = useMemo(
    () =>
      ((integrations || []) as InboxChannel[]).filter(
        (p) => p.inbox && !p.disabled
      ),
    [integrations]
  );
  const [channelId, setChannelId] = useState<string>();
  const [postId, setPostId] = useState<string>();

  // the first channel opens by itself
  useEffect(() => {
    if (!channelId && channels.length) {
      setChannelId(channels[0].id);
    }
  }, [channels, channelId]);

  const channel = channels.find((p) => p.id === channelId);
  const { data: posts, isLoading: loadingPosts } = useInboxPosts(channelId);
  const post = posts?.find((p) => p.id === postId);

  return (
    <div className="flex flex-1 min-w-0 min-h-0 gap-[1px] mobile:flex-col">
      <Column
        title={t('channels', 'Channels')}
        className="w-[260px] mobile:w-full shrink-0"
      >
        {loadingChannels && !channels.length ? (
          <Loading />
        ) : !channels.length ? (
          <Empty
            text={t(
              'inbox_no_channels',
              'Connect a YouTube, Facebook or Instagram channel to read its comments here'
            )}
          />
        ) : (
          channels.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                setChannelId(p.id);
                setPostId(undefined);
              }}
              className={clsx(
                'flex items-center gap-[10px] p-[8px] rounded-[8px] text-start',
                channelId === p.id
                  ? 'bg-boxFocused text-textItemFocused'
                  : 'text-textItemBlur hover:bg-newBgLineColor'
              )}
            >
              <div className="relative w-[32px] h-[32px] shrink-0">
                <img
                  className="w-[32px] h-[32px] rounded-full"
                  src={p.picture || '/no-picture.jpg'}
                  alt={p.name}
                />
                <PlatformIcon
                  identifier={p.identifier}
                  size={14}
                  className="absolute -bottom-[2px] -end-[2px]"
                  iconClassName="w-[14px] h-[14px] rounded-[4px] border border-fifth"
                  markClassName="bg-newBgColorInner"
                />
              </div>
              <span className="truncate text-[14px]">{p.name}</span>
            </button>
          ))
        )}
      </Column>

      <Column
        title={t('inbox_posts', 'Posts')}
        className="w-[320px] mobile:w-full shrink-0"
      >
        {!channelId ? null : loadingPosts ? (
          <Loading />
        ) : !posts?.length ? (
          <Empty
            text={t(
              'inbox_no_posts',
              'No posts published from Allika on this channel in the last 90 days'
            )}
          />
        ) : (
          posts.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setPostId(p.id)}
              className={clsx(
                'flex gap-[10px] p-[8px] rounded-[8px] text-start',
                postId === p.id
                  ? 'bg-boxFocused text-textItemFocused'
                  : 'hover:bg-newBgLineColor'
              )}
            >
              {p.image ? (
                <img
                  className="w-[48px] h-[48px] rounded-[8px] object-cover shrink-0"
                  src={p.image}
                  alt=""
                />
              ) : (
                <div className="w-[48px] h-[48px] rounded-[8px] bg-newBgLineColor shrink-0" />
              )}
              <div className="flex flex-col min-w-0">
                <span className="text-[13px] line-clamp-2 break-words">
                  {p.content || t('inbox_no_text', 'No text')}
                </span>
                <span className="text-[12px] opacity-70">
                  {dayjs(p.publishDate).format('MMM D, YYYY')}
                </span>
              </div>
            </button>
          ))
        )}
      </Column>

      <Column
        title={t('inbox_comments', 'Comments')}
        className="flex-1 min-w-0"
      >
        {post && channel ? (
          <Comments key={post.id} post={post} channel={channel} />
        ) : (
          <Empty
            text={t(
              'inbox_pick_post',
              "Pick a post to read its audience's comments and reply to them"
            )}
          />
        )}
      </Column>
    </div>
  );
};

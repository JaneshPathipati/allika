import { FeedPreview } from '@gitroom/frontend/components/new-launch/providers/feed-preview/feed.preview.types';
import { instagramFeedPreview } from '@gitroom/frontend/components/new-launch/providers/instagram/instagram.feed.preview';
import { youtubeFeedPreview } from '@gitroom/frontend/components/new-launch/providers/youtube/youtube.feed.preview';
import { linkedinFeedPreview } from '@gitroom/frontend/components/new-launch/providers/linkedin/linkedin.feed.preview';
import { facebookFeedPreview } from '@gitroom/frontend/components/new-launch/providers/facebook/facebook.feed.preview';
import { xFeedPreview } from '@gitroom/frontend/components/new-launch/providers/x/x.feed.preview';
import { threadsFeedPreview } from '@gitroom/frontend/components/new-launch/providers/threads/threads.feed.preview';
import { pinterestFeedPreview } from '@gitroom/frontend/components/new-launch/providers/pinterest/pinterest.feed.preview';
import { gmbFeedPreview } from '@gitroom/frontend/components/new-launch/providers/gmb/gmb.feed.preview';

// Every channel's feed preview, by provider identifier (like show.all.providers)
const FeedPreviews: Record<string, FeedPreview> = {
  instagram: instagramFeedPreview,
  'instagram-standalone': instagramFeedPreview,
  'instagram-unified': instagramFeedPreview,
  facebook: facebookFeedPreview,
  threads: threadsFeedPreview,
  youtube: youtubeFeedPreview,
  linkedin: linkedinFeedPreview,
  'linkedin-page': linkedinFeedPreview,
  x: xFeedPreview,
  gmb: gmbFeedPreview,
  pinterest: pinterestFeedPreview,
};

export const feedPreviewFor = (identifier: string): FeedPreview =>
  FeedPreviews[identifier] || facebookFeedPreview;

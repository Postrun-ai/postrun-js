/**
 * @postrun/react — React provider + hooks for the Postrun API.
 *
 * Wrap once with <PostrunProvider> (+ usePostrun()); the hooks do the data
 * fetching, caching, and orchestration:
 *   profiles     useProfiles · useProfilesInfinite · useProfile · useCreate/Update/DeleteProfile
 *   connections  useConnect · useReconnect · useConnections · useConnection · useDiscoverableAccounts · useSelectAccount · useDisconnect
 *   media        useMediaUpload · useMedia · useMediaList · useMediaInfinite · useUpdateMedia · useDeleteMedia
 *   posts        usePosts · usePostsInfinite · useCalendar · usePost · useCreate/Update/DeletePost ·
 *                useEditPostVariant · useUnpublishPostVariant
 *   comments     useComments · useCreate/Update/DeleteComment ·
 *                useCommentWrites · useCommentWrite · useWithdrawCommentWrite
 *   approvals    useApprovalItems · useCreateApprovalLink · useAskChannelOwner
 *
 * `*Infinite` hooks paginate (load-more); calendar/post hooks poll live while a
 * post is publishing. Composite UI (composer, calendar grid) is yours to build.
 */
export { PostrunProvider, usePostrun } from './context';
export type {
  PostrunProviderProps,
  PostrunContextValue,
} from './context';

export {
  useProfiles,
  useProfilesInfinite,
  useProfile,
  useCreateProfile,
  useUpdateProfile,
  useDeleteProfile,
} from './profiles';
export {
  useConnect,
  useReconnect,
  useConnections,
  useConnection,
  useDiscoverableAccounts,
  useSelectAccount,
  useDisconnect,
} from './connections';
export type {
  UseConnectParams,
  UseConnectResult,
  UseReconnectParams,
  ConnectState,
  ConnectionsFilter,
} from './connections';
export type { ConnectErrorReason, ConnectOutcome } from './connect-machine';
export { Connect } from './Connect';
export type { ConnectProps, ConnectRenderApi } from './Connect';
export {
  useMediaUpload,
  useMedia,
  useMediaList,
  useMediaInfinite,
  useUpdateMedia,
  useDeleteMedia,
} from './media';
export type {
  MediaUploadStatus,
  MediaUploadOptions,
  MediaUploadItem,
  UseMediaUploadResult,
  UseMediaUploadOptions,
} from './media';
export { UploadError } from '@postrun/js';
export {
  usePosts,
  usePostsInfinite,
  useCalendar,
  usePost,
  useCreatePost,
  useValidatePost,
  useUpdatePost,
  useEditPostVariant,
  useUnpublishPostVariant,
  useDeletePost,
} from './posts';
export type { CalendarFilters, CheckedValidation, LiveOptions } from './posts';
export {
  useComments,
  useCreateComment,
  useUpdateComment,
  useDeleteComment,
  useCommentWrites,
  useCommentWrite,
  useWithdrawCommentWrite,
  isOwnComment,
} from './comments';
export {
  useApprovalItems,
  useCreateApprovalLink,
  useAskChannelOwner,
} from './approvals';
export type { ApprovalItemsQuery, AskChannelOwnerInput } from './approvals';
export type { ApprovalPopupResult } from '@postrun/js';
export type { CommentsTarget } from './keys';
export { useTikTokCreatorInfo } from './tiktok';
export type { TikTokCreatorInfo } from './tiktok';
export type {
  DiscoverableAccount,
  MediaResource,
  PostValidation,
  PostValidationVariant,
  UsageCounter,
  TikTokPostUsage,
  ValidationIssue,
  PostVariant,
  PostVariantError,
} from '@postrun/js';
export { useInfiniteList } from './infinite-list';
export type { InfiniteList } from './infinite-list';

// The generated TanStack Query layer (`*Options`/`*Mutation`/`*QueryKey` for every
// operation) + the `usePostrunQuery`/`usePostrunMutation`
// sugar that injects the provider's client (Bearer via getToken) + QueryClient.
export * from './query';
// The generated options + query keys, re-exported so a customer imports them and
// the hooks from one place. It must stay in this entry file: esbuild keeps an
// entry's `export * from '<external>'` as real ESM, but turns one inside a bundled
// module into a runtime copy that Turbopack/webpack can't see ("export doesn't exist").
export * from '@postrun/js/query';
export {
  mediaKeys,
  postKeys,
  commentKeys,
} from './keys';

export {
  XPostPreview,
  XPreviewRoot,
  XPreviewHeader,
  XPreviewBody,
  XPreviewContent,
  XPreviewActions,
  useXPreview,
  XPoll,
  LinkedInPostPreview,
  LinkedInPreviewRoot,
  LinkedInPreviewHeader,
  LinkedInPreviewBody,
  LinkedInPreviewContent,
  LinkedInPreviewActions,
  useLinkedInPreview,
  ArticleCard,
  Poll,
  DocumentCard,
  InstagramPostPreview,
  InstagramPreviewRoot,
  InstagramPreviewHeader,
  InstagramPreviewContent,
  InstagramPreviewActions,
  InstagramPreviewBody,
  useInstagramPreview,
  ReelPreview,
  TikTokPostPreview,
  TikTokPreviewRoot,
  TikTokPreviewContent,
  TikTokPreviewBody,
  TikTokPreviewActions,
  useTikTokPreview,
  TikTokPublishPanel,
  TikTokCaptionField,
  AudienceSelect,
  InteractionToggles,
  CommercialDisclosure,
  Declaration,
  resolveVariantMedia,
  isReadyMedia,
  MediaOverlayBox,
  coverBox,
  FacebookPostPreview,
  FacebookPreviewRoot,
  FacebookPreviewHeader,
  FacebookPreviewBody,
  FacebookPreviewContent,
  FacebookPreviewActions,
  useFacebookPreview,
  YouTubePostPreview,
  YouTubePreviewRoot,
  YouTubePreviewContent,
  YouTubePreviewHeader,
  YouTubePreviewActions,
  YouTubePreviewBody,
  useYouTubePreview,
  YouTubeUploadNotice,
  XLinkCard,
  tokenizeCaption,
} from './preview';
export type {
  MediaOverlay,
  MediaClick,
  FrameBox,
  XPostPreviewProps,
  XPreviewRootProps,
  XPreviewData,
  XPollProps,
  LinkedInPostPreviewProps,
  LinkedInPreviewRootProps,
  LinkedInPreviewData,
  LinkedInAuthor,
  LinkedInVisibility,
  LinkedInTheme,
  ArticleCardProps,
  PollProps,
  DocumentCardProps,
  InstagramPostPreviewProps,
  InstagramPreviewRootProps,
  InstagramPreviewData,
  InstagramAuthor,
  ReelPreviewProps,
  InstagramTheme,
  TikTokPostPreviewProps,
  TikTokPreviewRootProps,
  TikTokPreviewData,
  TikTokPublishPanelProps,
  TikTokCaptionFieldProps,
  TikTokTheme,
  PreviewConnection,
  ResolvedMedia,
  ReadyMedia,
  PreviewMediaKind,
  ReadPostVariant,
  XPreviewVariant,
  LinkedInPreviewVariant,
  TikTokPreviewVariant,
  InstagramPreviewVariant,
  FacebookPreviewVariant,
  FacebookPostPreviewProps,
  FacebookPreviewRootProps,
  FacebookPreviewData,
  FacebookLinkPreview,
  FacebookTheme,
  YouTubePreviewVariant,
  YouTubePostPreviewProps,
  YouTubePreviewRootProps,
  YouTubePreviewData,
  YouTubeUploadNoticeProps,
  YouTubeTheme,
  XLinkCardProps,
  CaptionNetwork,
  CaptionToken,
  TokenizeCaptionOptions,
} from './preview';

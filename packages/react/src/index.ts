/**
 * @postrun/react — React provider + hooks for the Postrun API.
 *
 * Wrap once with <PostrunProvider> (+ usePostrun()). Read and write any endpoint
 * with the generated `*Options` / `*InfiniteOptions` / `*Mutation` / `*QueryKey`
 * builders through `usePostrunQuery` / `usePostrunMutation` / `useInfiniteList`.
 * The hooks below add what a generator cannot:
 *   profiles     useProfilesInfinite · useCreate/Update/DeleteProfile
 *   connections  useConnect · useReconnect · useSelectAccount · useDisconnect
 *   media        useMediaUpload · useMedia · useMediaInfinite · useUpdateMedia · useDeleteMedia
 *   posts        usePostsInfinite · useCalendar · usePost · useCreate/Validate/Update/DeletePost ·
 *                useEditPostVariant · useUnpublishPostVariant
 *   comments     useComments · useCreate/Update/DeleteComment · useWithdrawCommentWrite
 *   approvals    useCreateApprovalLink
 *
 * Composite UI (composer, calendar grid) is yours to build.
 */
export { PostrunProvider, usePostrun } from './context';
export type {
  PostrunProviderProps,
  PostrunContextValue,
} from './context';

export {
  useProfilesInfinite,
  useCreateProfile,
  useUpdateProfile,
  useDeleteProfile,
} from './profiles';
export {
  useConnect,
  useReconnect,
  useSelectAccount,
  useDisconnect,
} from './connections';
export type {
  UseConnectParams,
  UseConnectResult,
  UseReconnectParams,
  ConnectState,
} from './connections';
export type { ConnectErrorReason, ConnectOutcome } from './connect-machine';
export { Connect } from './Connect';
export type { ConnectProps, ConnectRenderApi } from './Connect';
export {
  useMediaUpload,
  useMedia,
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
  useWithdrawCommentWrite,
  isOwnComment,
} from './comments';
export type { CommentsTarget } from './comments';
export { useCreateApprovalLink } from './approvals';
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
  TikTokCreatorInfo,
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

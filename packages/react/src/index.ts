/**
 * @postrun/react — React provider + hooks for the Postrun API.
 *
 * Wrap once with <PostrunProvider>. Read and write any endpoint with the
 * generated `*Options` / `*InfiniteOptions` / `*Mutation` / `*QueryKey` builders
 * through `usePostrunQuery` / `usePostrunMutation` / `useInfiniteList`.
 * The hooks below add what a generator cannot:
 *   connections  useConnect · useReconnect
 *   media        useMediaUpload · useMedia
 *   posts        usePostsInfinite · useCalendar · usePost
 *   comments     useComments · useCreate/Update/DeleteComment
 *
 * Composite UI (composer, calendar grid) is yours to build.
 */
export { PostrunProvider, usePostrun } from './context';
export type {
  PostrunProviderProps,
  PostrunContextValue,
} from './context';

export { useConnect, useReconnect } from './connections';
export type {
  UseConnectParams,
  UseConnectResult,
  UseReconnectParams,
  ConnectState,
} from './connections';
export type { ConnectErrorReason, ConnectOutcome } from './connect-machine';
export { Connect } from './Connect';
export type { ConnectProps, ConnectRenderApi } from './Connect';
export { useMediaUpload, useMedia } from './media';
export type {
  MediaUploadStatus,
  MediaUploadOptions,
  MediaUploadItem,
  UseMediaUploadResult,
  UseMediaUploadOptions,
} from './media';
export { UploadError } from '@postrun/js';
export { usePostsInfinite, useCalendar, usePost } from './posts';
export type { LiveOptions } from './posts';
export {
  useComments,
  useCreateComment,
  useUpdateComment,
  useDeleteComment,
  isOwnComment,
} from './comments';
export { useInfiniteList } from './infinite-list';
export type { InfiniteList } from './infinite-list';

// The generated TanStack Query layer (`*Options`/`*Mutation`/`*QueryKey` for every
// operation) + the `usePostrunQuery`/`usePostrunMutation`
// sugar that injects the provider's client (Bearer via getToken) + QueryClient.
export { usePostrunQuery, usePostrunMutation } from './query';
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
  ExpandableText,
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
  ExpandableTextProps,
  XLinkCardProps,
  CaptionNetwork,
  CaptionToken,
  TokenizeCaptionOptions,
} from './preview';

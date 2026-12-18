// Placeholder UI package entry point
export const version = "0.15.0";
export { Header, type MenuItem, type SocialLink, type HeaderProps, type HeaderVariant } from './components/Header/Header';
export * from './components/HeroWithSideText/HeroWithSideText';
export * from './components/Footer/Footer';
export * from './components/TrueFooter/TrueFooter';
export * from './components/FeatureSection/FeatureSection';
export * from './components/CustomIcons/CustomIcons';
export * from './components/TwoColumnSplitLayout/TwoColumnSplitLayout';
export * from './components/TestimonialGrid/TestimonialGrid'
export * from './components/MiniFAQs/MiniFAQs'
export * from './components/ContactFormWithImageBg/ContactFormWithImageBg'
export * from './components/MasonryGallery/MasonryGallery'
export { NewsletterSection, type NewsletterSectionProps } from './components/NewsletterSection/NewsletterSection'
export * from './components/Seo/Seo'
export * from './components/HeroBoldBottomText/HeroBoldBottomText'
export * from './components/FullMassonryGallery/FullMassonryGallery'
export * from './components/TextWithContactForm/TextWithContactForm'
export * from './components/OptimizedImage/OptimizedImage'
export { ProductRangeGrid, type ProductCard, type ProductRangeGridProps } from './components/ProductRangeGrid/ProductRangeGrid';
export { QuickViewModal, type QuickViewProduct, type QuickViewModalProps } from './components/QuickViewModal/QuickViewModal';
export { AccordionFAQ, type AccordionFAQItem, type AccordionFAQProps } from './components/AccordionFAQ/AccordionFAQ';
export { ProductShowcase, type ProductShowcaseProps, type ProductShowcaseProduct, type ProductShowcaseFeature, type ProductShowcaseWarranty } from './components/ProductShowcase/ProductShowcase';
export { InfiniteMasonryGallery, type InfiniteMasonryGalleryProps, type InfiniteGalleryImage } from './components/InfiniteMasonryGallery/InfiniteMasonryGallery';
export { ComparisonSection, type ComparisonSectionProps, type ComparisonCategory, type MaterialScore, type MaterialMeta } from './components/ComparisonSection/ComparisonSection';
export { InfoBanner, type InfoBannerProps, type InfoBannerStatusItem, type InfoBannerLink, type StatusType } from './components/InfoBanner/InfoBanner';
export { InfoButton, type InfoButtonProps } from './components/InfoButton/InfoButton';
export { GoBespokeBanner, type GoBespokeBannerProps } from './components/GoBespokeBanner/GoBespokeBanner';
export { EnquiryFormModal, type EnquiryFormData, type EnquiryFormModalProps } from './components/EnquiryFormModal/EnquiryFormModal';
export { HoverButton, type HoverButtonProps, type HoverButtonPlacement } from './components/HoverButton/HoverButton';
export { ContentWithImage, type ContentWithImageProps, type ContentWithImageAspectRatio, type ContentWithImageBackground } from './components/ContentWithImage/ContentWithImage';
export { ValueCardGrid, type ValueCardGridProps, type ValueCardItem, type ValueCardGridBackground } from './components/ValueCardGrid/ValueCardGrid';
export { FeatureChecklist, type FeatureChecklistProps, type ChecklistItem, type FeatureChecklistBackground } from './components/FeatureChecklist/FeatureChecklist';
export { StatsBar, type StatsBarProps, type StatItem, type StatsBarBackground } from './components/StatsBar/StatsBar';
export { TeamGrid, type TeamGridProps, type TeamMember } from './components/TeamGrid/TeamGrid';
export { GradientCTA, type GradientCTAProps } from './components/GradientCTA/GradientCTA';
export { TextIntroSection, type TextIntroSectionProps } from './components/TextIntroSection/TextIntroSection';
export { FeatureShowcase, type FeatureShowcaseProps, type FeatureShowcaseItem, type FeatureShowcaseBadge, type FeatureShowcaseBg } from './components/FeatureShowcase/FeatureShowcase';
export { FooterCTA, type FooterCTAProps, type FooterCTAAction } from './components/FooterCTA/FooterCTA';
export { PromoBanner, type PromoBannerProps, type PromoBannerVariant } from './components/PromoBanner/PromoBanner';
export { EventNewsBanner, type EventNewsBannerProps } from './components/EventNewsBanner/EventNewsBanner';
export { LocationMap, type LocationMapProps, type LocationMapTravelMode } from './components/LocationMap/LocationMap';
export { type KnownBuildPartId, type BuildPartId, type LayerIllustration, type LayerOptionGroup, type BuildLayer, type BuildPart } from './components/LayerExplorer/layer-explorer.types';
export { getMarkerNumber, getProgressSegments, getSegmentIndex, formatPartLabel } from './components/LayerExplorer/layer-explorer.utils';
export { LayerTabs, type LayerTabsProps, type LayerTabItem } from './components/LayerTabs/LayerTabs';
export { LayerCard, DEFAULT_LAYER_CARD_LABELS, type LayerCardProps, type LayerCardLabels } from './components/LayerCard/LayerCard';
export { useDwell, type UseDwellCallback } from './components/LayerExplorer/useDwell';
export {
  useHashSelection,
  resolveHashTarget,
  type UseHashSelectionOptions,
  type UseHashSelectionResult,
  type HashTarget,
} from './components/LayerExplorer/useHashSelection';
export {
  useCurrentLayer,
  createIntersectionObserver,
  type UseCurrentLayerOptions,
  type UseCurrentLayerResult,
  type CreateLayerObserver,
  type LayerObserver,
  type LayerObserverCallback,
  type LayerObserverEntry,
  type LayerObserverOptions,
} from './components/LayerExplorer/useCurrentLayer';
export {
  LayerPanel,
  renderLayerIllustration,
  getLayerIllustrationPreload,
  type LayerIllustrationPreload,
  DEFAULT_LAYER_PANEL_LABELS,
  type LayerPanelProps,
  type LayerPanelLabels,
} from './components/LayerPanel/LayerPanel';
export {
  LayerExplorer,
  type LayerExplorerProps,
  type LayerViewEvent,
  type StickyTopOffset,
} from './components/LayerExplorer/LayerExplorer';
export {
  BuilderChecklist,
  DEFAULT_BUILDER_CHECKLIST_LABELS,
  BUILDER_CHECKLIST_CONFIRMATION_MS,
  type BuilderChecklistProps,
  type BuilderChecklistLabels,
  type ChecklistRow,
  type ChecklistColumnLabels,
  type ChecklistCopyResult,
} from './components/BuilderChecklist/BuilderChecklist';
export {
  formatChecklistText,
  copyPlainText,
  type ChecklistCopyOutcome,
  type CopyEnvironment,
  type PlainTextClipboard,
} from './components/BuilderChecklist/builder-checklist.utils';
export {
  SizeQuotePicker,
  DEFAULT_SIZE_QUOTE_PICKER_LABELS,
  formatDefaultSizeMeta,
  formatDefaultQuoteSummary,
  type SizeQuotePickerProps,
  type SizeQuotePickerLabels,
  type QuoteSizeOption,
  type QuotePhoneLink,
  type QuoteSizeFormatter,
} from './components/SizeQuotePicker/SizeQuotePicker';
export * from './types';
// Add your shared UI components here
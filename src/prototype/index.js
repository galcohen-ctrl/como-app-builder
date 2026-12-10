import { initSystem } from './system.js';
import { initCoreNavigation } from './coreNavigation.js';
import { initBindings } from './bindings.js';
import { initBranding } from './branding.js';
import { initPromoWidgets } from './promoWidgets.js';
import { initRewards } from './rewards.js';
import { initReordering } from './reordering.js';
import { initGuidedFlow } from './guidedFlow.js';
import { initSettingsModal } from './settingsModal.js';
import { initMenuSource } from './menuSource.js';
import { initOrderingWidgets } from './orderingWidgets.js';
import { initRewardsBlocks } from './rewardsBlocks.js';
import { initGhostPreview } from './ghostPreview.js';
import { initOrderingSetup } from './orderingSetup.js';
import { initAccessibility } from './accessibility.js';
import { initDraftPersistence } from './draftPersistence.js';
import { initResponsive } from './responsive.js';
import { initProductExperience } from './productExperience.js';
import { initReviewGallery } from './reviewGallery.js';
import { initAppScreenSlot } from './appScreenSlot.js';
import { initInbox } from './inbox.js';
import { initImageAdjust } from './imageAdjust.js';
import { initLaunchScreen } from './launchScreen.js';
import { initBuiltInPages } from './builtinPages.js';
import { initMyAccount } from './myAccount.js';
import { initPages } from './pages.js';
import { initPhoneLock } from './phoneLock.js';
import { initMoreTiles } from './moreTiles.js';
import { initMultiLanguage } from './multiLanguage.js';

let runtime;

/** Initialize the DOM-driven prototype once and return its shared feature API. */
export function initPrototype({ bridgeExperiment = false, fullJourney = false } = {}) {
  if (runtime) return runtime;
  runtime = { bridgeExperiment, fullJourney };
  Object.assign(runtime, initSystem(runtime));
  Object.assign(runtime, initCoreNavigation(runtime));
  Object.assign(runtime, initBindings(runtime));
  Object.assign(runtime, initBranding(runtime));
  Object.assign(runtime, initPromoWidgets(runtime));
  Object.assign(runtime, initRewards(runtime));
  Object.assign(runtime, initReordering(runtime));
  Object.assign(runtime, initSettingsModal(runtime));
  Object.assign(runtime, initMenuSource(runtime));
  Object.assign(runtime, initOrderingWidgets(runtime));
  Object.assign(runtime, initRewardsBlocks(runtime));
  Object.assign(runtime, initPages(runtime));
  Object.assign(runtime, initOrderingSetup(runtime));
  Object.assign(runtime, initGuidedFlow(runtime));
  Object.assign(runtime, initProductExperience(runtime));
  Object.assign(runtime, initImageAdjust(runtime));
  Object.assign(runtime, initGhostPreview(runtime));
  Object.assign(runtime, initResponsive(runtime));
  Object.assign(runtime, initLaunchScreen(runtime));
  if (!bridgeExperiment) Object.assign(runtime, initDraftPersistence(runtime));
  // Initialize last so keyboard and ARIA semantics reuse every feature's
  // existing click/drag handlers instead of creating parallel state paths.
  Object.assign(runtime, initAccessibility(runtime));
  if (!fullJourney) Object.assign(runtime, initAppScreenSlot(runtime));
  Object.assign(runtime, initInbox(runtime));
  if (!bridgeExperiment) Object.assign(runtime, initPhoneLock(runtime));
  Object.assign(runtime, initReviewGallery(runtime));
  Object.assign(runtime, initMyAccount(runtime));
  Object.assign(runtime, initBuiltInPages(runtime));
  Object.assign(runtime, initMoreTiles(runtime));
  Object.assign(runtime, initMultiLanguage(runtime));
  return runtime;
}

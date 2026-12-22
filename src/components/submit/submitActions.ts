// Barrel re-export for submit domain actions.
// Keeps existing call sites and tests working while implementation lives in focused modules.

export { getEditionFull } from '../../utils/editionReadActions';

export {
  getUserRole,
  buildPayload,
  attachTagsAndLinks,
  insertDirectly,
  insertNewEdition,
  queueNewEdition,
  updateExisting,
  queueCompletionSuggestions,
  linkEditionToWork,
  searchWorksForLinking,
  type WorkLinkSearchResult,
} from './editionSubmitActions';

export {
  buildProductionPayload,
  buildStagedPlayPayload,
  createStagedPlayDirect,
  queueStagedPlay,
  addStagedProduction,
  updateStagedProduction,
  deleteStagedProduction,
  reportEditionFlag,
} from './productionSubmitActions';

export {
  updateStagedPlayByOwner,
  fetchMyContributions,
  buildUnproducedPlayPayload,
  createUnproducedPlayDirect,
  queueUnproducedPlay,
  updateUnproducedPlayByOwner,
  type OwnerStagedPlayUpdateInput,
  type OwnerUnproducedPlayUpdateInput,
} from './unproducedSubmitActions';

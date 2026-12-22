import type { GuideCatalogData } from '../../../hooks/useGuideCatalogData';

export interface GuideStageProps {
  stepIndex: number;
  resetCounter: number;
  prefersReducedMotion: boolean;
  onUserInteract: () => void;
  catalogData: GuideCatalogData;
}

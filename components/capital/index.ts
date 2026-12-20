export {
  AlphaSequenceCanvas,
  type AlphaSequenceCanvasProps,
} from './AlphaSequenceCanvas';

export {
  HorizontalSpotlightTrack,
  type HorizontalSpotlightTrackProps,
  type SpotlightTrackItem,
  type SpotlightHudSpec,
} from './HorizontalSpotlightTrack';

export interface BotanicalBokehLayerProps {
  particleCount?: number;
  intensity?: number;
  progress: number;
  className?: string;
}

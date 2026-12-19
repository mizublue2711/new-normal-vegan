/**
 * Reserved adapter interfaces for future external modules
 * pulled from CAPITAL-RESOURCES (AlphaSequenceCanvas, BotanicalBokehLayer).
 * Kept intentionally decoupled so Stage 1 can swap layers seamlessly.
 */

export interface AlphaSequenceCanvasProps {
  sequenceId: string;
  frameCount: number;
  progress: number;
  fallbackPosterUrl: string;
  className?: string;
}

export interface BotanicalBokehLayerProps {
  particleCount?: number;
  intensity?: number;
  progress: number;
  className?: string;
}

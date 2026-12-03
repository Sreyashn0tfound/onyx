import React from "react";
import { AbsoluteFill, Audio, Composition, Series, registerRoot, staticFile } from "remotion";
import { FPS } from "./lib";
import { SceneHook, ScenePrompt } from "./scenes/Intro";
import { SceneChecklist, SceneComparing, SceneQuote, SceneShots } from "./scenes/Middle";
import { SceneCompanies, SceneEndCard, SceneEvery, SceneLogo, ScenePanel, SceneResult } from "./scenes/Outro";

export const TOTAL_FRAMES = 1237; // 41.233s @ 30fps (matches reference video)

export const OnyxPromo: React.FC<{ withVoiceover?: boolean }> = ({ withVoiceover = false }) => (
  <AbsoluteFill style={{ background: "#000" }}>
    <Audio src={staticFile("music.mp3")} volume={withVoiceover ? 0.38 : 1} />
    {withVoiceover && <Audio src={staticFile("voiceover.mp3")} volume={1} />}
    <Series>
      <Series.Sequence durationInFrames={140}><SceneHook /></Series.Sequence>
      <Series.Sequence durationInFrames={220}><ScenePrompt /></Series.Sequence>
      <Series.Sequence durationInFrames={80}><SceneShots /></Series.Sequence>
      <Series.Sequence durationInFrames={95}><SceneChecklist /></Series.Sequence>
      <Series.Sequence durationInFrames={95}><SceneQuote /></Series.Sequence>
      <Series.Sequence durationInFrames={50}><SceneComparing /></Series.Sequence>
      <Series.Sequence durationInFrames={95}><SceneResult /></Series.Sequence>
      <Series.Sequence durationInFrames={90}><ScenePanel /></Series.Sequence>
      <Series.Sequence durationInFrames={60}><SceneEvery /></Series.Sequence>
      <Series.Sequence durationInFrames={65}><SceneCompanies /></Series.Sequence>
      <Series.Sequence durationInFrames={125}><SceneLogo /></Series.Sequence>
      <Series.Sequence durationInFrames={122}><SceneEndCard /></Series.Sequence>
    </Series>
  </AbsoluteFill>
);

registerRoot(() => (
  <>
    <Composition id="OnyxPromo" component={OnyxPromo} durationInFrames={TOTAL_FRAMES} fps={FPS} width={1920} height={1080} defaultProps={{ withVoiceover: false }} />
    <Composition id="OnyxPromoVoiced" component={OnyxPromo} durationInFrames={TOTAL_FRAMES} fps={FPS} width={1920} height={1080} defaultProps={{ withVoiceover: true }} />
  </>
));

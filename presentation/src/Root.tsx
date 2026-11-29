import React from 'react';
import { AbsoluteFill, Audio, Composition, Sequence, interpolate, staticFile } from 'remotion';
import { Assemble, Built, Combat, Craft, Deploy, Explore, Land, Launch, Menu, Mobile, Multi, Pitch, Planets, Route, Space, Title, Outro } from './Scenes';

export const FPS = 30;
// [组件, 秒数]
const S: [React.FC<{ dur: number }>, number][] = [
  [Title, 14], [Pitch, 26], [Menu, 14], [Explore, 15], [Craft, 21], [Assemble, 27], [Launch, 24], [Space, 20], [Land, 22],
  [Route, 22], [Planets, 42], [Combat, 15], [Multi, 36], [Mobile, 22], [Deploy, 22], [Built, 24], [Outro, 18],
];
export const TOTAL = S.reduce((a, [, s]) => a + s * FPS, 0);

const Main: React.FC = () => {
  let t = 0;
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <Audio src={staticFile('music.mp3')} volume={(f) => interpolate(f, [0, 60, TOTAL - 150, TOTAL], [0, 0.9, 0.9, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })} />
      {S.map(([C, s], i) => { const from = t, d = s * FPS; t += d; return <Sequence key={i} from={from} durationInFrames={d} name={C.name || `scene${i}`}><C dur={d} /></Sequence>; })}
    </AbsoluteFill>
  );
};

export const Root: React.FC = () => <Composition id="Main" component={Main} durationInFrames={TOTAL} fps={FPS} width={1920} height={1080} />;

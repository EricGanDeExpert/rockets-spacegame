import { renderPlanetData, renderCloudData } from './planetgen.js';
self.onmessage = (e) => {
  const { id, clouds, W, H } = e.data;
  const px = clouds ? renderCloudData(W, H) : renderPlanetData(id, W, H);
  self.postMessage({ id, clouds, W, H, buf: px.buffer }, [px.buffer]);
};

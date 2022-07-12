import NodeCache from 'node-cache';

const memoryCache = new NodeCache({
  stdTTL: 300,
  checkperiod: 10,
  maxKeys: 100,
});

export default memoryCache;

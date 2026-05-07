const { Cluster } = require('puppeteer-cluster');
const StealthPlugin = require('puppeteer-extra-plugin-stealth');
const puppeteer = require('puppeteer-extra');
puppeteer.use(StealthPlugin());

let cluster: any = null;
let clusterPromise: any = null; // Promise-based lock to prevent concurrent launches

const proxies: any[] = [];
const getProxy = () => proxies.length
  ? proxies[Math.floor(Math.random() * proxies.length)]
  : null;

async function getCluster() {
  // If already initialized, return it
  if (cluster) return cluster;

  // If initialization is in progress, wait for the same promise
  // This prevents the race where 3 scrapers all call getCluster()
  // before the first Cluster.launch() resolves
  if (clusterPromise) return clusterPromise;

  clusterPromise = Cluster.launch({
    concurrency:    Cluster.CONCURRENCY_CONTEXT,
    maxConcurrency: 3,
    puppeteer,
    puppeteerOptions: {
      headless: true,
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-gpu',
        getProxy() ? `--proxy-server=${getProxy()}` : '',
      ].filter(Boolean),
    },
  }).then((c: any) => {
    cluster = c;
    clusterPromise = null;
    console.log('[BrowserPool] Cluster launched with maxConcurrency: 3');
    return c;
  }).catch((err: any) => {
    clusterPromise = null; // reset so next call can try again
    throw err;
  });

  return clusterPromise;
}

async function closeCluster() {
  if (cluster) {
    await cluster.idle();
    await cluster.close();
    cluster = null;
    clusterPromise = null;
  }
}

export { getCluster, closeCluster };

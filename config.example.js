// Copy this file to config.js and add your keys.
// config.js is optional and can be gitignored to keep keys out of the repo.
window.LEGO_CONFIG = {
  // Rebrickable API key (rebrickable.com): used for set details if needed.
  // Note: Rebrickable API does not include pricing data.
  rebrickableApiKey: "your-rebrickable-api-key",
  // Brickset API key (brickset.com/tools/webservices/requestkey). Used only when
  // you open a set modal (extra gallery photos + US retail if the sheet has none).
  //
  // Local: run with `python3 serve.py` (proxies /api/brickset/ for CORS) and set
  // bricksetApiKey here.
  //
  // Netlify: add site env var BRICKSET_API_KEY (Site settings → Environment
  // variables). The netlify/functions/brickset proxy injects it — you can leave
  // bricksetApiKey empty in a deployed config.js.
  bricksetApiKey: "your-brickset-api-key",
};

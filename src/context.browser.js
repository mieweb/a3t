/**
 * Browser-safe context management for a3t.
 *
 * This version avoids any process.env access so the browser bundle stays clean.
 */

let globalContext = {
  language: null,
  workspace: null,
  system: null,
  buildHash: 'default',
  nonce: 0,
};

function setA3tContext(context = {}) {
  globalContext = {
    ...globalContext,
    ...context,
  };
}

function getA3tContext() {
  return { ...globalContext };
}

function getCacheKey(key, contextOverride = {}) {
  const context = { ...globalContext, ...contextOverride };
  const { language, workspace, system, buildHash, nonce } = context;

  return JSON.stringify({
    key,
    language,
    workspace,
    system,
    buildHash,
    nonce,
  });
}

function getDbQueryHierarchy(key, contextOverride = {}) {
  const context = { ...globalContext, ...contextOverride };
  const { language, workspace, system } = context;

  const queries = [];

  if (workspace && language) {
    queries.push({ workspace, language, key });
  }
  if (workspace) {
    queries.push({ workspace, key });
  }
  if (language) {
    queries.push({ language, key });
  }
  if (system) {
    queries.push({ system, key });
  }
  queries.push({ key });

  return queries;
}

module.exports = {
  setA3tContext,
  getA3tContext,
  getCacheKey,
  getDbQueryHierarchy,
};
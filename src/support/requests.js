import { matchPattern } from './utils.js';

export function normalizeRequestMethod(method) {
  return (method || 'GET').toUpperCase();
}

export function getRequestPath(url, win) {
  if (!url) return null;

  try {
    const parsedUrl = new URL(url, win.location.href);
    return `${parsedUrl.pathname}${parsedUrl.search}`;
  } catch {
    return null;
  }
}

function matchesPatterns(value, patterns = []) {
  return patterns.some((pattern) => matchPattern(value, pattern));
}

export function shouldCaptureRequest(path, method, requestConfig = {}) {
  if (!path) return false;

  const normalizedMethod = normalizeRequestMethod(method);
  if (requestConfig.methods?.length && !requestConfig.methods.includes(normalizedMethod)) {
    return false;
  }

  if (requestConfig.excludePatterns?.length && matchesPatterns(path, requestConfig.excludePatterns)) {
    return false;
  }

  switch (requestConfig.mode) {
    case 'all':
      return true;
    case 'include':
      return matchesPatterns(path, requestConfig.includePatterns);
    case 'platform':
    default:
      return matchesPatterns(path, requestConfig.includePatterns);
  }
}

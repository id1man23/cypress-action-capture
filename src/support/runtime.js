import { actionCaptureState } from './state.js';
import { normalizeRequestMethod, getRequestPath, shouldCaptureRequest } from './requests.js';
import { resolveBestSelector } from './selectors.js';
import { elementText } from './utils.js';

const ACTION_CAPTURE_ATTACHED_KEY = '__actionCaptureAttached';
const HISTORY_PATCHED_KEY = '__actionCaptureHistoryPatched';
const REQUEST_HOOKS_PATCHED_KEY = '__actionCaptureRequestHooksPatched';

function pushCapturedAction(win, action) {
  actionCaptureState.actionsBuffer.push({
    ...action,
    source: 'action-capture',
    timestamp: Date.now(),
    pageUrl: win.location.href,
  });
}

function isActionCaptureEnabled() {
  return actionCaptureState.enabled;
}

function getCurrentConfig() {
  return actionCaptureState.currentConfig;
}

function installRequestHooks(win) {
  if (win[REQUEST_HOOKS_PATCHED_KEY]) return;
  win[REQUEST_HOOKS_PATCHED_KEY] = true;

  const originalFetch = win.fetch;
  if (typeof originalFetch === 'function') {
    win.fetch = function patchedFetch(input, init = {}) {
      const requestUrl = typeof input === 'string' ? input : input && 'url' in input ? input.url : null;
      const requestMethod =
        init.method || (input && typeof input === 'object' && 'method' in input ? input.method : null);
      const requestPath = getRequestPath(requestUrl, win);
      const method = normalizeRequestMethod(requestMethod);

      if (isActionCaptureEnabled() && shouldCaptureRequest(requestPath, method, getCurrentConfig().requests)) {
        pushCapturedAction(win, { action: 'request', method, path: requestPath });
      }

      return originalFetch.apply(this, arguments).then(
        (response) => {
          if (isActionCaptureEnabled() && shouldCaptureRequest(requestPath, method, getCurrentConfig().requests)) {
            pushCapturedAction(win, {
              action: 'response',
              method,
              path: requestPath,
              status: response.status,
            });
          }

          return response;
        },
        (error) => {
          if (isActionCaptureEnabled() && shouldCaptureRequest(requestPath, method, getCurrentConfig().requests)) {
            pushCapturedAction(win, {
              action: 'response',
              method,
              path: requestPath,
              status: 0,
            });
          }

          throw error;
        },
      );
    };
  }

  const xhrPrototype = win.XMLHttpRequest && win.XMLHttpRequest.prototype;
  const originalOpen = xhrPrototype && xhrPrototype.open;
  const originalSend = xhrPrototype && xhrPrototype.send;

  if (typeof originalOpen === 'function' && typeof originalSend === 'function') {
    xhrPrototype.open = function patchedOpen(method, url) {
      this.__actionCaptureMethod = normalizeRequestMethod(method);
      this.__actionCapturePath = getRequestPath(url, win);

      return originalOpen.apply(this, arguments);
    };

    xhrPrototype.send = function patchedSend() {
      if (
        isActionCaptureEnabled() &&
        shouldCaptureRequest(this.__actionCapturePath, this.__actionCaptureMethod, getCurrentConfig().requests)
      ) {
        pushCapturedAction(win, {
          action: 'request',
          method: this.__actionCaptureMethod,
          path: this.__actionCapturePath,
        });
      }

      this.addEventListener(
        'loadend',
        () => {
          if (
            isActionCaptureEnabled() &&
            shouldCaptureRequest(this.__actionCapturePath, this.__actionCaptureMethod, getCurrentConfig().requests)
          ) {
            pushCapturedAction(win, {
              action: 'response',
              method: this.__actionCaptureMethod,
              path: this.__actionCapturePath,
              status: this.status || 0,
            });
          }
        },
        { once: true },
      );

      return originalSend.apply(this, arguments);
    };
  }
}

function installHistoryHooks(win) {
  if (win[HISTORY_PATCHED_KEY]) return;
  win[HISTORY_PATCHED_KEY] = true;

  const originalPushState = win.history.pushState;
  const originalReplaceState = win.history.replaceState;

  win.history.pushState = function patchedPushState(...args) {
    const result = originalPushState.apply(this, args);
    if (isActionCaptureEnabled()) {
      pushCapturedAction(win, { action: 'navigate', trigger: 'pushState' });
    }
    return result;
  };

  win.history.replaceState = function patchedReplaceState(...args) {
    const result = originalReplaceState.apply(this, args);
    if (isActionCaptureEnabled()) {
      pushCapturedAction(win, { action: 'navigate', trigger: 'replaceState' });
    }
    return result;
  };
}

export function installActionCaptureListeners(win) {
  if (!win || win[ACTION_CAPTURE_ATTACHED_KEY]) return;
  win[ACTION_CAPTURE_ATTACHED_KEY] = true;

  installHistoryHooks(win);
  installRequestHooks(win);

  const onClick = (event) => {
    if (!isActionCaptureEnabled()) return;

    const target = event.target && event.target.closest ? event.target.closest('*') : event.target;
    pushCapturedAction(win, {
      action: 'click',
      selector: resolveBestSelector(target, getCurrentConfig().selectors),
      text: elementText(target),
    });
  };

  const onInput = (event) => {
    if (!isActionCaptureEnabled()) return;

    const target = event.target;
    if (!target || !('value' in target)) return;

    pushCapturedAction(win, {
      action: 'type',
      selector: resolveBestSelector(target, getCurrentConfig().selectors),
      value: target.value,
    });
  };

  const onChange = (event) => {
    if (!isActionCaptureEnabled()) return;

    const target = event.target;
    if (!target) return;

    const tagName = target.tagName ? target.tagName.toLowerCase() : '';
    if (tagName !== 'select') return;

    pushCapturedAction(win, {
      action: 'select',
      selector: resolveBestSelector(target, getCurrentConfig().selectors),
      value: target.value,
    });
  };

  const onKeydown = (event) => {
    if (!isActionCaptureEnabled()) return;

    pushCapturedAction(win, {
      action: 'keydown',
      key: event.key,
      code: event.code,
      altKey: !!event.altKey,
      ctrlKey: !!event.ctrlKey,
      shiftKey: !!event.shiftKey,
      metaKey: !!event.metaKey,
      selector: resolveBestSelector(event.target, getCurrentConfig().selectors),
    });
  };

  const onNavigate = (eventName) => {
    if (!isActionCaptureEnabled()) return;
    pushCapturedAction(win, { action: 'navigate', trigger: eventName });
  };

  win.document.addEventListener('click', onClick, true);
  win.document.addEventListener('input', onInput, true);
  win.document.addEventListener('change', onChange, true);
  win.document.addEventListener('keydown', onKeydown, true);
  win.addEventListener('popstate', () => onNavigate('popstate'));
  win.addEventListener('hashchange', () => onNavigate('hashchange'));
}

export function registerActionCaptureWindowHooks() {
  if (actionCaptureState.windowHooksRegistered) {
    return;
  }

  actionCaptureState.windowHooksRegistered = true;

  Cypress.on('window:before:load', (win) => {
    if (!isActionCaptureEnabled()) return;

    installActionCaptureListeners(win);
    pushCapturedAction(win, { action: 'navigate', trigger: 'window:before:load' });
  });
}

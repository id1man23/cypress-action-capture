import {
  elementText,
  escapeSelectorValue,
  getClosestAttributeValue,
  isElementNode,
  normalizeSelectorText,
} from './utils.js';

const SELECTOR_STRATEGIES = {
  testguid: (el) => {
    const match = getClosestAttributeValue(el, ['testguid']);
    return match ? `[testguid="${escapeSelectorValue(match.value)}"]` : null;
  },
  'data-cy': (el) => {
    const match = getClosestAttributeValue(el, ['data-cy']);
    return match ? `[data-cy="${escapeSelectorValue(match.value)}"]` : null;
  },
  'data-testid': (el) => {
    const match = getClosestAttributeValue(el, ['data-testid']);
    return match ? `[data-testid="${escapeSelectorValue(match.value)}"]` : null;
  },
  name: (el) => {
    const match = getClosestAttributeValue(el, ['name']);
    return match ? `[name="${escapeSelectorValue(match.value)}"]` : null;
  },
  text: (el) => {
    let current = el;

    while (isElementNode(current)) {
      const text = normalizeSelectorText(elementText(current));
      if (text) {
        return `${current.tagName.toLowerCase()}:contains("${escapeSelectorValue(text)}")`;
      }

      current = current.parentElement;
    }

    return null;
  },
  css: (el) => buildCssPath(el),
};

function buildCssSegment(el) {
  const tagName = el.tagName.toLowerCase();

  if (el.id) {
    return `${tagName}[id="${escapeSelectorValue(el.id)}"]`;
  }

  const match = getClosestAttributeValue(el, ['data-cy', 'data-testid', 'testguid', 'name']);
  if (match && match.element === el) {
    return `${tagName}[${match.attributeName}="${escapeSelectorValue(match.value)}"]`;
  }

  const parent = el.parentElement;
  if (!parent) {
    return tagName;
  }

  const siblings = Array.from(parent.children).filter((child) => child.tagName === el.tagName);
  if (siblings.length <= 1) {
    return tagName;
  }

  return `${tagName}:nth-of-type(${siblings.indexOf(el) + 1})`;
}

function buildCssPath(el) {
  if (!isElementNode(el)) return null;

  const segments = [];
  let current = el;

  while (isElementNode(current) && segments.length < 6) {
    const segment = buildCssSegment(current);
    segments.unshift(segment);

    if (segment.includes('[id=')) {
      break;
    }

    current = current.parentElement;
  }

  return segments.join(' > ') || null;
}

export function resolveBestSelector(el, selectorConfig = {}) {
  if (!el) return null;

  const strategyOrder = selectorConfig.strategyOrder || [];
  for (const strategyName of strategyOrder) {
    const resolver = SELECTOR_STRATEGIES[strategyName];
    if (!resolver) {
      continue;
    }

    const selector = resolver(el);
    if (selector) {
      return selector;
    }
  }

  return null;
}

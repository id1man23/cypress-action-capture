export function hasOwnProperty(obj, key) {
  return Object.prototype.hasOwnProperty.call(obj, key);
}

export function isConfigObject(configOrFn) {
  return typeof configOrFn === 'object' && configOrFn !== null;
}

export function escapeSelectorValue(value) {
  return String(value).replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

export function normalizeSelectorText(text) {
  if (!text) return null;
  return text.replace(/\s+/g, ' ').trim() || null;
}

export function elementText(el) {
  if (!el) return null;
  return (el.innerText || el.textContent || '').trim() || null;
}

export function isElementNode(node) {
  return !!node && node.nodeType === Node.ELEMENT_NODE;
}

export function getClosestAttributeValue(el, attributeNames) {
  let current = el;

  while (isElementNode(current)) {
    for (const attributeName of attributeNames) {
      const value = current.getAttribute(attributeName);
      if (value) {
        return { attributeName, value, element: current };
      }
    }

    current = current.parentElement;
  }

  return null;
}

export function matchPattern(value, pattern) {
  if (pattern instanceof RegExp) {
    return pattern.test(value);
  }

  if (typeof pattern === 'string') {
    return value.includes(pattern);
  }

  return false;
}

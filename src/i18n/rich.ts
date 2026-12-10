import { createElement, Fragment, type ReactNode } from 'react';
import { t } from './t';

/**
 * A translated sentence with elements inside it. Word order differs between
 * the languages, so the sentence is one key and the elements go where the
 * translation puts their placeholders:
 *
 *   tRich('Удалить {name} из меню?', { name: <b>{dish.name}</b> })
 */
export function tRich(text: string, nodes: Record<string, ReactNode>): ReactNode {
  const parts = t(text).split(/\{(\w+)\}/);
  return createElement(
    Fragment,
    null,
    ...parts.map((part, index) => {
      if (index % 2 === 0) return part;
      return part in nodes ? nodes[part] : `{${part}}`;
    }),
  );
}

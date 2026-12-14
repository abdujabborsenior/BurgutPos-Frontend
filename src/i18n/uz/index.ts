import type { Dict } from '../t';
import expenses from './expenses';
import halls from './halls';
import pos from './pos';
import reports from './reports';
import settings from './settings';
import shared from './shared';
import stock from './stock';
import sync from './sync';
import team from './team';

/**
 * Uzbek (Latin) for every Russian interface text, one shard per area of the
 * app. A text used in several areas sits in one shard only; `npm run i18n:check`
 * reports missing, unused and conflicting entries.
 */
const dictionary: Dict = {
  ...shared,
  ...pos,
  ...reports,
  ...stock,
  ...expenses,
  ...settings,
  ...team,
  ...halls,
  ...sync,
};

export default dictionary;

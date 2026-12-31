// What to do about names that Google Analytics hasn't been told about.
import { h } from './dom.js';
import { fold, group } from './parts.js';

export const missingNames = (missing) => (missing?.length ? group(null, null, fold('Google Analytics needs a few names', String(missing.length), 'Tap to see what to add.',
  h('p', {}, 'In Google Analytics, open Admin, Custom definitions, and create a dimension for each. The numbers start from the day you add them.'),
  h('ul', {}, missing.map((item) => h('li', {}, h('strong', {}, item.name), ` with ${item.scope} scope`))))) : null);

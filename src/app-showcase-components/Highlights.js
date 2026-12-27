// Info: Highlights: the first page of the showcase. The important
// components of the library on one page, each one live in its first sample
// states, with a link to the page of its family. The showcase keeps each
// family and each component: this page is a short way in.
import { useLib } from '../app-core/contexts/lib-context.js';
import Scene from '../app-core/Scene.js';
import AppHeader from '../app-core/AppHeader.js';
import createSafeCell from './SafeCell.js';
import EntryGrid from './EntryGrid.js';
import { getHref } from './catalog.js';

// The components of the page, in reading order
export const HIGHLIGHTS = Object.freeze([
  'Button', 'IconButton', 'TextInput', 'TextArea', 'Select', 'Dropdown', 'Checkbox', 'RadioButton', 'Toggle',
  'Tag', 'Tabs', 'Menu', 'Modal', 'ToastNotification', 'ProgressBar', 'Tooltip', 'DataTable', 'DatePicker'
]);

// The count of sample states that the page draws of each component
export const STATES_SHOWN = 3;


/********************************************************************
Highlights page.

@return {Object} - React element
*********************************************************************/
export default function Highlights () {

  // Init the container, the theme controller and the cell component once
  const Lib = useLib();
  const React = Lib.React;
  const { View, ScrollView } = Lib.ReactNative;
  const Link = Lib.Navigation.Link;
  const ctx = Lib.ThemeContext.useThemeController();
  const R = ctx.Registry;
  const SafeCell = React.useMemo(function () {
    // Return the cell component of this container
    return createSafeCell(Lib);
  }, [Lib]);

  // Take the catalog entry of each name, and leave a name that the library does not build
  const entries = HIGHLIGHTS.map(function (name) {
    // Return the entry of this name
    return Lib.Components.catalog.find(function (entry) {
      // Compare one entry
      return entry.name === name;
    });
  }).filter(function (entry) {
    // Keep a component that is built
    return entry !== undefined;
  });

  // Render one title, one link and one grid for each component
  return React.createElement(Scene, null,
    React.createElement(AppHeader, { title: 'Highlights', back: '/showcase', themeButton: false }),
    React.createElement(ScrollView, {
      testID: 'highlights',
      dataSet: { profile: ctx.profileName, scheme: ctx.schemeName, brand: ctx.brandName || '', count: String(entries.length) },
      contentContainerStyle: { padding: 24, gap: 24 }
    },
    entries.map(function (entry) {
      // Return the block of this component
      return React.createElement(View, { key: entry.name, testID: 'highlight-' + entry.name, style: { gap: 8 } },
        React.createElement(View, { style: { flexDirection: 'row', alignItems: 'baseline', gap: 12, flexWrap: 'wrap' } },
          React.createElement(R.Section, { level: 4 },
            React.createElement(R.Heading, { children: entry.name })),
          React.createElement(Link, { href: getHref('/showcase/' + entry.family, ctx) },
            React.createElement(R.Text, { testID: 'highlight-link-' + entry.name, children: 'Each state, in ' + entry.family }))),
        React.createElement(EntryGrid, { Lib: Lib, ctx: ctx, entry: entry, SafeCell: SafeCell, limit: STATES_SHOWN }));
    })));

}

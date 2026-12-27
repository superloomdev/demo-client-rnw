// Info: Launcher: the first screen of the super app. One card for each
// shape that this build can host. A lean build has one shape and opens it
// directly. Each control is a component of the library.
import { useLib } from '../app-core/contexts/lib-context.js';
import Scene from '../app-core/Scene.js';
import { getHref } from '../app-core/href.js';

// The room that the text of a card leaves for the arrow of the card
const ARROW_ROOM = 32;


/********************************************************************
Launcher screen.

@return {Object} - React element
*********************************************************************/
export default function Launcher () {

  // Init the container and the theme controller
  const Lib = useLib();
  const React = Lib.React;
  const { View, ScrollView } = Lib.ReactNative;
  const ctx = Lib.ThemeContext.useThemeController();
  const R = ctx.Registry;

  // Read what the entry opens
  const decision = Lib.SuperApp.determineApp();

  // Open the one shape of a lean build
  if (decision.mode === 'lean') {
    return React.createElement(Lib.Navigation.Redirect, { href: getHref(decision.shape.route, ctx) });
  }

  // Render one card for each shape
  return React.createElement(Scene, { testID: 'launcher', title: Lib.Config.APP_NAME, back: '' },
    React.createElement(ScrollView, { contentContainerStyle: { padding: 24, gap: 16, maxWidth: 640, width: '100%', alignSelf: 'center' } },
      React.createElement(R.Text, { testID: 'launcher-intro', children: 'One core, several apps. Open one.' }),
      Lib.SuperApp.listShapes().map(function (shape) {
        // Return the card of this shape
        return React.createElement(R.ClickableTile, {
          key: shape.key,
          testID: 'launcher-card-' + shape.key,
          icon: 'arrow_right',
          onPress: function () {

            // Open the app of the card
            Lib.Navigation.navigate(getHref(shape.route, ctx));
          }
        },
        React.createElement(View, { style: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingEnd: ARROW_ROOM } },
          React.createElement(R.Icon, { name: shape.icon, size: 24 }),
          React.createElement(View, { style: { flex: 1, gap: 4 } },
            React.createElement(R.Section, { level: 5 },
              React.createElement(R.Heading, { children: shape.label })),
            React.createElement(R.Text, { children: shape.tagline }))));
      })));

}

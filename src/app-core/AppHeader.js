// Info: AppHeader: the header of an app screen. A back button to the
// launcher (or to the path the screen names), the title, and a button that
// opens the theme bar with template, scheme and brand. Each control is a
// component of the library.
import { useLib } from './contexts/lib-context.js';
import ThemeBar from './ThemeBar.js';
import { getHref } from './href.js';

// The state of the theme bar of each container: open or closed. A change of
// the template builds each screen again, and the bar stays as the user left it
const BAR_OPEN = new WeakMap();


/********************************************************************
AppHeader - the header of an app screen.

@param {Object} props         - React props
@param {String} props.title   - The title of the screen
@param {String} [props.back]  - The path of the back button (default '/'). An empty string draws no back button
@param {Boolean} [props.themeButton] - Draw the button of the theme bar (default true). A showcase page has the full bar and passes false

@return {Object} - React element
*********************************************************************/
export default function AppHeader (props) {

  // Init the container, the theme controller and the state of the bar
  const Lib = useLib();
  const React = Lib.React;
  const { View } = Lib.ReactNative;
  const ctx = Lib.ThemeContext.useThemeController();
  const R = ctx.Registry;
  const [open, setOpen] = React.useState(BAR_OPEN.get(Lib) === true);
  const back = props.back === undefined ? '/' : props.back;

  // Init the style of the row
  const rowStyle = {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderColor: ctx.theme['color.border_subtle_00'],
    backgroundColor: ctx.theme['color.layer_01']
  };

  // Render the row, and the theme bar under it when it is open
  return React.createElement(View, { testID: 'app-header' },
    React.createElement(View, { style: rowStyle },
      Lib.Utils.isEmptyString(back) ? null : React.createElement(R.IconButton, {
        testID: 'app-back', icon: 'arrow_left', label: 'Back', kind: 'ghost', size: 'md',
        onPress: function () {

          // Open the page before this one
          Lib.Navigation.navigate(getHref(back, ctx));
        }
      }),
      React.createElement(View, { style: { flex: 1 } },
        React.createElement(R.Section, { level: 4 },
          React.createElement(R.Heading, { testID: 'app-title', children: props.title }))),
      props.themeButton === false ? null : React.createElement(R.Button, {
        testID: 'app-theme', kind: 'ghost', size: 'md', selected: open, children: 'Theme',
        onPress: function () {

          // Open or close the theme bar, and keep the state for the next build of the screen
          BAR_OPEN.set(Lib, !open);
          setOpen(!open);
        }
      })),
    open ? React.createElement(ThemeBar, { compact: true }) : null);

}

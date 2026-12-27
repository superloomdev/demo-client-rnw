// Info: Root layout - the app boot. Builds the Lib container (LibProvider),
// holds render until the host's fonts have loaded, and provides the theme.
// The URL (web) or deep link (native) may select the theme with
// ?profile= (or ?theme=, the walker's name for it), &scheme=, &brand=;
// the default profile is used otherwise.
import { Stack, useGlobalSearchParams } from 'expo-router';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { LibProvider, useLib } from '../../../src/app-core/contexts/lib-context.js';
import navigationAdapter from '../adapters/navigation.js';
import fontsAdapter from '../adapters/fonts.js';
import widgetsAdapter from '../adapters/widgets.js';

// The storage adapter has a `.native.js` file beside the `.js` file. Metro
// takes the file of the platform only for an import with no extension: with
// `.js` in the import, iOS and Android get the web file. The widgets adapter
// above still has that form, so a native build has the web widgets: gate G8
// names it as the one exception
import storageAdapter from '../adapters/storage';
import Autopilot from '../../../src/app-showcase-components/walk/Autopilot.js';
import Tour from '../../../src/app-core/Tour.js';

// Build-time flag (Expo inlines EXPO_PUBLIC_* at bundle time): when the
// native gate builds with EXPO_PUBLIC_WALK_SERVER set, the app boots into the
// autopilot instead of the router and takes its walk commands from that server
const WALK_SERVER = process.env.EXPO_PUBLIC_WALK_SERVER || null;

// Build-time flag of a capture run: with EXPO_PUBLIC_TOUR_SERVER set, the
// app is the app of each day, and it also opens each page that the server names
const TOUR_SERVER = process.env.EXPO_PUBLIC_TOUR_SERVER || null;

// Stable adapter set: LibProvider memoizes the container on this reference
const ADAPTERS = { Navigation: navigationAdapter, Fonts: fontsAdapter, Widgets: widgetsAdapter, Storage: storageAdapter };


// The native frame: the device's safe area and status bar themed to the
// selected scheme, so no route's content slides under the notch and the
// status text reads against the page. Renders below the ThemeProvider -
// under the autopilot's waiting state there is no theme and the frame
// draws a plain safe area
function NativeFrame (props) {

  // Read the theme and the template of the scheme
  const Lib = useLib();
  const React = Lib.React;
  const ctx = Lib.ThemeContext.useThemeController();
  const template = ctx ? Lib.Themes.profiles[ctx.profileName].schemes[ctx.schemeName] : null;

  // Return the safe area with the status bar over the page
  return React.createElement(SafeAreaView, {
    edges: ['top', 'right', 'bottom', 'left'],
    style: { flex: 1, backgroundColor: ctx ? ctx.theme['color.background'] : undefined }
  },
  React.createElement(StatusBar, { style: template && template.polarity === 'dark' ? 'light' : 'dark' }),
  props.children);

}


// The stack of the routes. iOS takes the style of the status bar from the
// screen that is in front, not from the `StatusBar` element, so each screen
// of the stack names the style of the selected scheme
function ThemedStack () {

  // Read the template of the selected scheme
  const Lib = useLib();
  const ctx = Lib.ThemeContext.useThemeController();
  const template = Lib.Themes.profiles[ctx.profileName].schemes[ctx.schemeName];

  // Return the stack: transparent, so that the themed Scene draws the page
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: 'transparent' }, statusBarStyle: template.polarity === 'dark' ? 'light' : 'dark' }} />
  );

}


// Inner boot: hold render until host fonts are ready, then provide the theme
function Boot () {

  // Read the container and the parameters of the route
  const Lib = useLib();
  const React = Lib.React;
  const params = useGlobalSearchParams();

  // Load fonts asynchronously via the font helper adapter
  const [fontsReady, setFontsReady] = React.useState(Lib.Fonts.isReady());

  // Load the fonts one time
  React.useEffect(function () {

    // Already ready (system-only build) - skip the async load
    if (Lib.Fonts.isReady()) {
      return;
    }

    // Trigger the async font load, then flip the ready flag
    Lib.Fonts.loadFonts().then(function () {
      // Draw the app with its fonts
      setFontsReady(true);
    });

  }, []);

  // Block render until every registered font family has loaded
  if (!fontsReady) {
    return null;
  }

  // A gate build walks under the server's command; nothing else renders.
  // The frame is injected so it can sit inside the autopilot's own
  // command ThemeProvider
  if (WALK_SERVER) {
    return <Autopilot server={WALK_SERVER} Frame={NativeFrame} />;
  }

  // Provide the selected theme to every route, inside the native frame;
  // the Stack itself stays transparent and the themed Scene draws the page
  const { ThemeProvider } = Lib.ThemeContext;

  // Return the themed app
  return (
    <ThemeProvider profile={params.profile || params.theme || params.template} scheme={params.scheme} brand={params.brand} form={params.form} adaptive={params.adaptive} textScale={params.textScale} dir={params.dir}>
      <NativeFrame>
        {Lib.Navigation.NavigationHooks ? <Lib.Navigation.NavigationHooks /> : null}
        {TOUR_SERVER ? <Tour server={TOUR_SERVER} /> : null}
        <ThemedStack />
      </NativeFrame>
    </ThemeProvider>
  );

}


export default function RootLayout () {

  // Return the container around the app
  return (
    <SafeAreaProvider>
      <LibProvider adapters={ADAPTERS}>
        <Boot />
      </LibProvider>
    </SafeAreaProvider>
  );
}

// Info: Web host entry. Renders the shared app source under Vite to prove the
// portability contract: src/ builds under a non-Expo bundler. Routes by path:
//   /                    the launcher
//   /tasks, /notes[/<id>] the Tasks app, the Notes app and one note
//   /showcase            showcase index, /showcase/highlights its first page
//   /showcase/<Family>   one family, every sample state
//   /walk[/<Family>]     the walker (?report=<url> POSTs its report)
// The query selects the theme: ?profile=|theme=default|carbon,
// &scheme=<s>, &brand=<b>.

import React from 'react';
import { createRoot } from 'react-dom/client';

import { LibProvider, useLib } from '../../src/app-core/contexts/lib-context.js';
import navigationAdapter from './adapters/navigation.js';
import fontsAdapter, { DECLARED_FACES } from './adapters/fonts.js';
import storageAdapter from './adapters/storage.js';

import Launcher from '../../src/app-launcher/Launcher.js';
import TasksScreen from '../../src/app-tasks/TasksScreen.js';
import NotesScreen from '../../src/app-notes/NotesScreen.js';
import NoteEditor from '../../src/app-notes/NoteEditor.js';
import Highlights from '../../src/app-showcase-components/Highlights.js';

import ShowcaseIndex from '../../src/app-showcase-components/ShowcaseIndex.js';
import FamilyPage from '../../src/app-showcase-components/FamilyPage.js';
import SystemWidgetsPage from '../../src/app-showcase-components/SystemWidgetsPage.js';
import SignIn from '../../src/app-showcase-components/samples/SignIn.js';
import Settings from '../../src/app-showcase-components/samples/Settings.js';
import Records from '../../src/app-showcase-components/samples/Records.js';
import Walker from '../../src/app-showcase-components/walk/Walker.js';

// Stable adapter set: LibProvider memoizes the container on this reference
const ADAPTERS = { Navigation: navigationAdapter, Fonts: fontsAdapter, Storage: storageAdapter };


// Pick the screen for the current path
function Screen () {

  // Read the path and the parameters
  const segments = window.location.pathname.split('/').filter(Boolean);
  const params = new URLSearchParams(window.location.search);

  // Open the Tasks app
  if (segments[0] === 'tasks') {
    return <TasksScreen />;
  }

  // Open one note in the editor. The key makes a new editor for each note
  if (segments[0] === 'notes' && segments[1]) {
    return <NoteEditor key={segments[1]} noteId={decodeURIComponent(segments[1])} />;
  }

  // Open the Notes app
  if (segments[0] === 'notes') {
    return <NotesScreen />;
  }

  // Open the first page of the showcase
  if (segments[0] === 'showcase' && segments[1] === 'highlights') {
    return <Highlights />;
  }

  // Open the page of the system widgets
  if (segments[0] === 'showcase' && segments[1] === 'system-widgets') {
    return <SystemWidgetsPage />;
  }

  // Open the page of a family
  if (segments[0] === 'showcase' && segments[1]) {
    return <FamilyPage family={decodeURIComponent(segments[1])} />;
  }

  // Open the walker
  if (segments[0] === 'walk') {
    return <Walker family={segments[1] ? decodeURIComponent(segments[1]) : undefined} report={params.get('report') || undefined} />;
  }

  // Open the sign-in sample
  if (segments[0] === 'samples' && segments[1] === 'sign-in') {
    return <SignIn />;
  }

  // Open the settings sample
  if (segments[0] === 'samples' && segments[1] === 'settings') {
    return <Settings />;
  }

  // Open the records sample
  if (segments[0] === 'samples' && segments[1] === 'records') {
    return <Records />;
  }

  // Open the index of the showcase
  if (segments[0] === 'showcase') {
    return <ShowcaseIndex />;
  }

  // Open the launcher for each other path
  return <Launcher />;

}


// Themed app: reads the selection from the URL once per load
function App () {

  // Read the theme provider and the parameters
  const Lib = useLib();
  const { ThemeProvider } = Lib.ThemeContext;
  const params = new URLSearchParams(window.location.search);

  // Draw again when the address changes: a link, the back button of the browser
  const [address, setAddress] = React.useState(window.location.pathname);
  React.useEffect(function () {

    // Keep the path of the new address
    const follow = function () {

      // Read the path of the page
      setAddress(window.location.pathname);
    };
    window.addEventListener('popstate', follow);

    // Stop at the unmount
    return function () {
      // Take the listener away
      window.removeEventListener('popstate', follow);
    };
  }, []);

  // Return the themed app
  return (
    <ThemeProvider
      profile={params.get('profile') || params.get('theme') || params.get('template') || undefined}
      scheme={params.get('scheme') || undefined}
      brand={params.get('brand') || undefined}
      form={params.get('form') || undefined}
      adaptive={params.get('adaptive') || undefined}
      textScale={params.get('textScale') || undefined}
      dir={params.get('dir') || undefined}
    >
      <Screen key={address} />
    </ThemeProvider>
  );

}


// Load every declared face, then render: measurements and the walker report
// see the theme's fonts, never the fallback the browser shows while they load.
// A face that fails stays unloaded and is reported by the fonts adapter.
const root = createRoot(document.getElementById('root'));
Promise.allSettled(DECLARED_FACES.map(function (face) {
  // Return the load of this face
  return document.fonts.load(face);
})).then(function () {
  // Draw the app after the faces are done
  root.render(
    <LibProvider adapters={ADAPTERS}>
      <App />
    </LibProvider>
  );
});

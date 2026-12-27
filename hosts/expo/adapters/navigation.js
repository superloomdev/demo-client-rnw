// Info: Expo adapter for the Navigation slot. Maps the navigation contract onto
// expo-router primitives. Shared source never imports expo-router directly.
import { Link, Redirect, useRouter } from 'expo-router';


export default function (Lib, config) { // eslint-disable-line no-unused-vars

  // Merge one or more query parameters into the current route without a
  // navigation: expo-router's setParams keeps every explorer combination
  // addressable. A null or empty value removes the key.
  // `useNavigation` is not used: setParams only needs the router object,
  // which React supplies through the component tree. The adapter cannot call
  // hooks itself, so it hands out a stable callback bound lazily on call.
  let router = null;

  // Change the parameters of the current route
  function setParams (updates) {

    // Leave when the router is not there yet
    if (router === null) {
      return;
    }

    // Pass the change to the router
    router.setParams(updates);
  }

  // Open an app page
  function navigate (href) {

    // Leave when the router is not there yet
    if (router === null) {
      return;
    }

    // Pass the address to the router
    router.push(href);
  }

  // Mounted once under the layout so the router reaches this closure
  function NavigationHooks () {

    // Keep the router for the adapter
    router = useRouter();

    // Draw nothing
    return null;
  }

  // Ready-to-use navigation surface; the loader assigns it to Lib.Navigation
  return {
    Link: Link,
    Redirect: Redirect,
    setParams: setParams,
    navigate: navigate,
    NavigationHooks: NavigationHooks
  };

};

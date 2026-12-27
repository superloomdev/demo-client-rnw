// Info: Web adapter for the Navigation slot.
// Maps the navigation contract onto simple web navigation primitives.
// This is a portability harness, not a production router.
import React from 'react';

function Link (props) {

  // Take the link and its child from the properties
  const { href, asChild, children, ...rest } = props;

  // Go to the address with no page load
  function navigate (e) {

    // Change the address and tell the page about it
    e.preventDefault();
    window.history.pushState({}, '', href);
    window.dispatchEvent(new PopStateEvent('popstate'));
  }

  // Give the press to a child that draws itself
  if (asChild && React.isValidElement(children)) {
    return React.cloneElement(children, { ...rest, onPress: navigate });
  }

  // Return a plain link
  return React.createElement('a', { href: href, onClick: navigate, ...rest }, children);
}

function Redirect (props) {

  // Change the page after the mount
  React.useEffect(function () {
    // Open the target in place of this page, with no page load
    window.history.replaceState({}, '', props.href);
    window.dispatchEvent(new PopStateEvent('popstate'));
  }, [props.href]);

  // Draw nothing
  return null;
}


export default function (Lib, config) { // eslint-disable-line no-unused-vars

  // Merge one or more query parameters into the current URL without a
  // navigation: the explorer keeps every combination addressable this way.
  // A null or empty value removes the key.
  function setParams (updates) {

    // Read the current parameters
    const params = new URLSearchParams(window.location.search);

    // Write each change
    for (const key of Object.keys(updates)) {
      const value = updates[key];

      // Remove an empty parameter, or set the value
      if (value === null || value === undefined || Lib.Utils.isEmptyString(value)) {
        params.delete(key);
      } else {
        params.set(key, String(value));
      }
    }

    // Put the new query into the address
    const query = params.toString();
    window.history.replaceState({}, '', window.location.pathname + (query ? '?' + query : '') + window.location.hash);
  }

  // Open an app page with no page load. The host draws again on the event
  function navigate (href) {

    // Change the address and tell the page about it
    window.history.pushState({}, '', href);
    window.dispatchEvent(new PopStateEvent('popstate'));
  }

  // Ready-to-use navigation surface; the loader assigns it to Lib.Navigation
  return {
    Link: Link,
    Redirect: Redirect,
    setParams: setParams,
    navigate: navigate
  };

};

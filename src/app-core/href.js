// Info: The address of an app page with the theme selection in effect, so
// that the selection goes from one page to the next.


/********************************************************************
Append the current theme selection to an app path.

@param {String} path - e.g. '/showcase/Icon'
@param {Object} ctx  - Theme controller (profileName, schemeName, brandName)

@return {String} - path?profile=..&scheme=..[&brand=..]
*********************************************************************/
export function getHref (path, ctx) {

  // Always carry profile and scheme; carry the explorer's other parameters
  // only when they diverge from the defaults
  const query = ['profile=' + encodeURIComponent(ctx.profileName), 'scheme=' + encodeURIComponent(ctx.schemeName)];

  // Add the brand when one is selected
  if (ctx.brandName) {
    query.push('brand=' + encodeURIComponent(ctx.brandName));
  }

  // Add the form when one is selected
  if (ctx.form) {
    query.push('form=' + encodeURIComponent(ctx.form));
  }

  // Add the fixed layout
  if (ctx.adaptive === 'fixed') {
    query.push('adaptive=fixed');
  }

  // Add a text scale that is not the normal one
  if (ctx.textScale !== undefined && ctx.textScale !== null && ctx.textScale !== 1) {
    query.push('textScale=' + encodeURIComponent(ctx.textScale));
  }

  // Add the direction from right to left
  if (ctx.dir === 'rtl') {
    query.push('dir=rtl');
  }

  // Return the path with its query
  return path + '?' + query.join('&');

}

// Info: The native parity cases use actual profile scheme IDs, not an
// implicit first scheme. Every producer and consumer shares this identity.

/* eslint-disable superloom/utils-primitives -- a script of the repository has no Lib.Utils in scope */

export const WALK_CASES = Object.freeze([
  Object.freeze({ theme: 'default', mode: 'light', scheme: 'light' }),
  Object.freeze({ theme: 'default', mode: 'dark', scheme: 'dark' }),
  Object.freeze({ theme: 'carbon', mode: 'light', scheme: 'white' }),
  Object.freeze({ theme: 'carbon', mode: 'dark', scheme: 'g100' })
]);

/********************************************************************
Select explicit parity cases; unknown names must never silently skip.

@param {Array} themes - Selected template names
@param {Array} modes  - light and/or dark
@return {Array} - Matching immutable cases
*********************************************************************/
export function walkCases (themes, modes) {

  // Refuse a theme that no case has
  for (const theme of themes) {
    // Stop at an unknown theme
    if (!WALK_CASES.some(item => item.theme === theme)) {
      throw new TypeError('walk: unknown theme ' + theme);
    }
  }

  // Refuse a mode that no case has
  for (const mode of modes) {
    // Stop at an unknown mode
    if (mode !== 'light' && mode !== 'dark') {
      throw new TypeError('walk: unknown scheme mode ' + mode);
    }
  }

  // Refuse an empty selection
  if (themes.length === 0 || modes.length === 0) {
    throw new TypeError('walk: the case selection must not be empty');
  }

  // Return the cases of the selection
  return WALK_CASES.filter(item => themes.includes(item.theme) && modes.includes(item.mode));
}

/********************************************************************
Name one report without mixing schemes or permitting path traversal.

@param {Object} report - platform, theme, scheme, optional brand/family
@return {String} - Evidence filename
*********************************************************************/
export function reportName (report) {

  // Start the name with the platform, the theme and the scheme
  const identity = [report.platform, report.theme, report.scheme];

  // Add the brand when the report has one
  if (report.brand) {
    identity.push(report.brand);
  }

  // Add the family when the report has one
  if (report.family) {
    identity.push(report.family);
  }

  // Refuse a part that is not a safe file name
  if (identity.some(value => typeof value !== 'string' || !/^[A-Za-z0-9_-]+$/.test(value))) {
    throw new TypeError('walk: report identity requires safe platform, theme and explicit scheme names');
  }

  // Return the name of the file
  return identity.join('-') + '.json';
}

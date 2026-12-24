// Info: Showcase helpers over the component library's catalog: group the
// built components by roster family, merge the roster's rows with the
// catalog, and carry the theme selection from one page to the next.

// The roster's JSON imports statically: the bundlers read .json natively,
// and the test host's resolve hook answers the attribute Node's ESM wants
import roster from '@superloomdev/rnw-components/data/roster.json';


/********************************************************************
Group catalog entries by family, keeping catalog (roster build) order.

@param {Array} catalog - The library's catalog

@return {Array} - [{ family, components: [entry] }]
*********************************************************************/
export function getFamilies (catalog) {

  // Collect each family in first-seen order
  const order = [];
  const byFamily = {};

  // Put each entry into its family
  for (const entry of catalog) {
    // Start a family at its first entry
    if (byFamily[entry.family] === undefined) {
      byFamily[entry.family] = [];
      order.push(entry.family);
    }
    byFamily[entry.family].push(entry);
  }

  // Return one group per family
  return order.map(function (family) {
    // Return the family with its components
    return { family: family, components: byFamily[family] };
  });

}


/********************************************************************
Merge the built catalog with the roster's rows: one group per family
in roster order, each row carrying the catalog entry when the component
is built.

@param {Array} catalog - The library's catalog

@return {Array} - [{ family, rows: [{ name, status, entry | null, row }], built, total }]
*********************************************************************/
export function getRoster (catalog) {

  // Index the catalog entries by name
  const byName = {};

  // Keep each entry under its name
  for (const entry of catalog) {
    byName[entry.name] = entry;
  }

  // Group every row in roster order
  const order = [];
  const byFamily = {};

  // Put each row into its family
  for (const row of roster.rows) {
    // Start a family at its first row
    if (byFamily[row.family] === undefined) {
      byFamily[row.family] = [];
      order.push(row.family);
    }

    // Add the row with its entry, when it is built
    const entry = byName[row.name] || null;
    byFamily[row.family].push({
      name: row.name,
      status: entry ? 'built' : 'pending',
      entry: entry,
      row: row
    });
  }

  // Return one group per family with its built and total counts
  return order.map(function (family) {
    // Read the rows of the family
    const rows = byFamily[family];

    // Return the family with its counts
    return {
      family: family,
      rows: rows,
      built: rows.filter(function (row) {
        // Return true for a component that is built
        return row.status === 'built';
      }).length,
      total: rows.length
    };
  });

}


/********************************************************************
Sum the built and total counts over the roster groups.

@param {Array} groups - getRoster output

@return {Object} - { built, total }
*********************************************************************/
export function getTotals (groups) {

  // Return both sums
  return {
    built: groups.reduce(function (sum, group) {
      // Return the sum with this family
      return sum + group.built;
    }, 0),
    total: groups.reduce(function (sum, group) {
      // Return the sum with this family
      return sum + group.total;
    }, 0)
  };

}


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

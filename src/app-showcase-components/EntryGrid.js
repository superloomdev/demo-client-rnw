// Info: The grid of sample states of one component, shared by the family
// pages and the Highlights page.
import { CELL_CHROME } from './cell-chrome.js';


/********************************************************************
One component's grid of cells. The grid holds its own width in state and
the cells render only once it is known: a staged or capped cell never
measures before its room is fixed.

@param {Object} props          - React props
@param {Object} props.Lib      - The container
@param {Object} props.ctx      - The theme controller
@param {Object} props.entry    - Catalog entry
@param {Object} props.SafeCell - The cell component
@param {Number} [props.limit] - Draw the first states only, this many

@return {Object} - React element
*********************************************************************/
export default function EntryGrid (props) {

  // Bind the container and hold the width of the grid
  const Lib = props.Lib;
  const React = Lib.React;
  const { View } = Lib.ReactNative;
  const [gridWidth, setGridWidth] = React.useState(0);

  // A state the sample marks `cell: false` mounts in the unit gates
  // but not the grids: its drawing escapes a cell by design
  return React.createElement(View, {
    testID: 'cell-grid',
    onLayout: function (event) {

      // Read the measured width of the grid
      const width = event.nativeEvent.layout.width;

      // Keep the width only when it changed
      if (width > 0 && width !== gridWidth) {
        setGridWidth(width);
      }
    },
    style: { flexDirection: 'row', flexWrap: 'wrap', gap: 16 }
  }, gridWidth > 0 ? props.entry.sample.filter(function (state) {
    // Keep only the states that a grid can hold
    return state.cell !== false;
  }).slice(0, props.limit === undefined ? undefined : props.limit).map(function (state) {
    // Return the cell of this state
    return React.createElement(props.SafeCell, {
      key: state.label,
      Component: props.ctx.Registry[props.entry.name],
      entry: props.entry,
      state: state,
      Registry: props.ctx.Registry,
      Host: props.ctx.Registry.OverlayHost,
      captionColor: props.ctx.theme['color.text_secondary'],
      borderColor: props.ctx.theme['color.border_subtle_01'],
      room: gridWidth - CELL_CHROME
    });
  }) : null);

}

import { computed } from "vue";
import { formatCoordinate } from "../lib/coordinates";
import type { GridPlanAxisFormatter } from "../config";
import type { GridPlanResolvedConfig, GridPlanPlacedItem } from "../types";

/** Neighboring units of an axis that share one label. */
export interface GridPlanAxisSpan {
  label: string | number;
  start: number;
  size: number;
}

function spansOf(labels: (string | number)[]) {
  const spans: GridPlanAxisSpan[] = [];
  // at[i] is the span that contains unit i.
  const at: GridPlanAxisSpan[] = [];
  labels.forEach((label, i) => {
    let span = spans[spans.length - 1];
    if (!span || span.label !== label) {
      span = { label, start: i, size: 0 };
      spans.push(span);
    }
    span.size++;
    at.push(span);
  });
  return { spans, at };
}

export function useGridCoordinates(config: () => GridPlanResolvedConfig) {
  const gridCoordinates = computed(() => {
    const c = config();
    // labels[i] is the label shown for zero-based position i. Reversing only
    // changes labels: positions always count from the top-left corner.
    const axis = (
      size: number,
      alphabetic: boolean,
      reverse: boolean,
      formatter: GridPlanAxisFormatter | null,
    ) => {
      const labels: (string | number)[] = [];
      for (let i = 0; i < size; i++) {
        const index = reverse ? size - 1 - i : i;
        labels.push(
          typeof formatter === "function"
            ? String(formatter(index))
            : alphabetic
              ? formatCoordinate(index, "alphabetic")
              : index + 1,
        );
      }
      return labels;
    };
    return {
      abs: axis(
        c.gridWidth,
        c.abscissaType === "alphabetic",
        c.reverseAbscissa === true,
        c.abscissaFormatter,
      ),
      ord: axis(
        c.gridHeight,
        c.ordinatesType === "alphabetic",
        c.reverseOrdinates === true,
        c.ordinatesFormatter,
      ),
    };
  });

  const axisSpans = computed(() => ({
    abs: spansOf(gridCoordinates.value.abs),
    ord: spansOf(gridCoordinates.value.ord),
  }));

  function itemCoordinates(item: GridPlanPlacedItem | null | undefined) {
    if (!item) return "";
    const { abs, ord } = gridCoordinates.value;
    const start = `${abs[item.x]}-${ord[item.y]}`;
    const end = `${abs[item.x + item.w - 1]}-${ord[item.y + item.h - 1]}`;
    return start === end ? start : `${start}, ${end}`;
  }

  function displayCoordinates(item: GridPlanPlacedItem) {
    const { abs, ord } = gridCoordinates.value;
    return {
      x: String(abs[item.x]),
      y: String(ord[item.y]),
      label: itemCoordinates(item),
    };
  }

  return { gridCoordinates, axisSpans, itemCoordinates, displayCoordinates };
}

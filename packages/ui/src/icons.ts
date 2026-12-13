/**
 * The icons of the design's set A: a 24px grid, 1.5px lines, square ends.
 * Each icon is a list of SVG shapes, copied from the design.
 */
export type IconShape =
  | { tag: 'path'; d: string }
  | { tag: 'circle'; cx: number; cy: number; r: number }
  | { tag: 'rect'; x: number; y: number; width: number; height: number; rx: number }

const path = (d: string): IconShape => ({ tag: 'path', d })
const circle = (cx: number, cy: number, r: number): IconShape => ({ tag: 'circle', cx, cy, r })

export const icons = {
  menu: [path('M3 8.25 H21'), path('M3 15.75 H21')],
  search: [circle(10.5, 10.5, 6.75), path('M15.4 15.4 L21 21')],
  account: [
    circle(12, 8, 3.75),
    path('M4.75 21 C4.75 17.2 7.9 14.75 12 14.75 C16.1 14.75 19.25 17.2 19.25 21'),
  ],
  bag: [
    path('M4.75 8.25 H19.25 V20.25 H4.75 Z'),
    path('M8.75 8.25 V7 C8.75 5.1 10.2 3.75 12 3.75 C13.8 3.75 15.25 5.1 15.25 7 V8.25'),
  ],
  close: [path('M5 5 L19 19'), path('M19 5 L5 19')],
  plus: [path('M12 5 V19'), path('M5 12 H19')],
  'pay-on-delivery': [path('M2.75 6.25 H21.25 V17.75 H2.75 Z'), circle(12, 12, 2.75)],
  delivery: [
    path('M2.75 6.25 H14.25 V16.75 H2.75 Z'),
    path('M14.25 9.75 H18.5 L21.25 13 V16.75 H14.25'),
    circle(7, 17.5, 1.75),
    circle(17.5, 17.5, 1.75),
  ],
  returns: [
    path('M9 5 L4.25 9.75 L9 14.5'),
    path('M4.75 9.75 H15 C17.9 9.75 19.75 12 19.75 14.75 C19.75 17.5 17.9 19.75 15 19.75 H11'),
  ],
  instagram: [
    { tag: 'rect', x: 3.75, y: 3.75, width: 16.5, height: 16.5, rx: 4.5 },
    circle(12, 12, 3.75),
    path('M16.9 6.9 H17.4'),
  ],
  orders: [
    path('M3.75 7.5 L12 3.5 L20.25 7.5 V16.5 L12 20.5 L3.75 16.5 Z'),
    path('M3.75 7.5 L12 11.5 L20.25 7.5'),
    path('M12 11.5 V20.5'),
  ],
  hoodies: [path('M3.75 3.75 H11.5 L20.25 12.5 L12.5 20.25 L3.75 11.5 Z'), path('M7.5 7.75 H8')],
  drops: [
    path('M3.75 5.75 H20.25 V20.25 H3.75 Z'),
    path('M3.75 10 H20.25'),
    path('M8 3.25 V7'),
    path('M16 3.25 V7'),
  ],
  settings: [
    path('M3 7 H13'),
    path('M17 7 H21'),
    path('M3 17 H7'),
    path('M11 17 H21'),
    circle(15, 7, 2),
    circle(9, 17, 2),
  ],
  more: [path('M5 12 H5.5'), path('M11.75 12 H12.25'), path('M18.5 12 H19')],
  filter: [path('M4 7 H20'), path('M7 12 H17'), path('M10 17 H14')],
  cash: [path('M2.75 6.25 H21.25 V17.75 H2.75 Z'), circle(12, 12, 2.75)],
  external: [
    path('M14 4.75 H19.25 V10'),
    path('M19.25 4.75 L11 13'),
    path('M17 13.5 V19.25 H4.75 V7 H10.5'),
  ],
  // Drawn for the dashboard in the set's way (24px grid, 1.5px lines, square ends): a door left behind
  'sign-out': [path('M10.5 4.75 H4.75 V19.25 H10.5'), path('M9.75 12 H20'), path('M16.25 8.25 L20 12 L16.25 15.75')],
  // From the design's dashboard: "Export", "Print delivery slips", "Call the customer", "Messages"
  download: [path('M12 4 V15'), path('M7.5 10.5 L12 15 L16.5 10.5'), path('M4.75 19.25 H19.25')],
  print: [path('M7 8 V3.75 H17 V8'), path('M7 17 H4 V8 H20 V17 H17'), path('M7 13.5 H17 V20.25 H7 Z')],
  phone: [
    path('M5 4 H9 L10.5 8.5 L8.3 10 C9.5 12.6 11.4 14.5 14 15.7 L15.5 13.5 L20 15 V19 C20 19.6 19.6 20 19 20 C11.3 20 4 12.7 4 5 C4 4.4 4.4 4 5 4 Z'),
  ],
  mail: [path('M3 6 H21 V18 H3 Z'), path('M3 6 L12 13 L21 6')],
  // Drawn in the set's way for the buttons: edit (a pencil), check, trash, refresh
  edit: [path('M4.75 19.25 V15.5 L15.5 4.75 L19.25 8.5 L8.5 19.25 Z'), path('M12.75 7.5 L16.5 11.25')],
  check: [path('M4.75 12.75 L9.5 17.5 L19.25 7.25')],
  trash: [
    path('M4.75 6.75 H19.25'),
    path('M9.25 6.75 V4.25 H14.75 V6.75'),
    path('M6.75 6.75 L7.5 19.75 H16.5 L17.25 6.75'),
    path('M10.25 10.25 V16.25'),
    path('M13.75 10.25 V16.25'),
  ],
  refresh: [path('M19.25 12 A7.25 7.25 0 1 1 16.4 6.25'), path('M17.25 3 V6.75 H13.5')],
} satisfies Record<string, IconShape[]>

export type TvIconName = keyof typeof icons

export const iconNames = Object.keys(icons) as readonly TvIconName[]

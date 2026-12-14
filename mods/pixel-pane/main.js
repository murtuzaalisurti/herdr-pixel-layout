// Modified from Herdr's shipped mod (Apache License 2.0, see LICENSE): pixel-art restyle.
// A pane's header, for layouts that frame their panes:
//   { "tab": "active", "pane": { "header": { "content": { "mod": "pixel-pane" } } } }
// Shows the program's icon (the app's program table), the agent's name or
// the terminal's title, the folder, and the agent's status; buttons split, zoom and close
// this pane. Props from the app: { pane, terminal }. Click: focus the pane.

import { View, div, svg, image } from "gpui-kit";
import { h_flex } from "gpui-base";
import { panes, props, run, theme, home } from "herdr";

// Pixel look (fonts ship in mods/pixel-spaces/fonts). Only the header changes:
// the terminal's own text, font and colors are left alone.
const PX = "PxPlus IBM VGA 8x16";
const PXS = "Pixelated MS Sans Serif";
const ORANGE = "#f0a04b";
const BADGE = { working: "BUSY", blocked: "NEEDS YOU", done: "DONE", idle: "IDLE" };

function icon(p, size, color) {
  if (!p?.icon) return null;
  return p.tint ? svg(p.icon).size(size).flex_none().text_color(color) : image(p.icon).w(size).h(size).flex_none();
}

function folder(cwd) {
  if (!cwd) return "";
  const h = home();
  return cwd === h ? "~" : (cwd.startsWith(h + "/") || cwd.startsWith(h + "\\")) ? "~" + cwd.slice(h.length) : cwd;
}

// Same as Herdr's sheet-pane: text colors that read on a full-screen program's background.
function programInk(theme, background) {
  const rgb = [1, 3, 5].map(i => parseInt(background.slice(i, i + 2), 16));
  const linear = channel => {
    const srgb = channel / 255;
    return srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
  };
  const light = 0.2126 * linear(rgb[0]) + 0.7152 * linear(rgb[1]) + 0.0722 * linear(rgb[2]);
  const ink = (light + 0.05) / 0.05 >= 1.05 / (light + 0.05) ? 0 : 255;
  const mix = weight => "#" + rgb.map(channel =>
    Math.round(channel + (ink - channel) * weight).toString(16).padStart(2, "0")
  ).join("");
  const foreground = mix(1);
  return { ...theme, foreground, muted: foreground, dim: mix(0.78), border: mix(0.3), working: foreground, blocked: foreground, done: foreground, idle: foreground };
}

export default class Pane extends View {
  init() { this.hovered = false; }

  button(t, id, icon, command, args) {
    return div()
      .id(id)
      .p(3)
      .border_1()
      .border_color(t.background + "00")
      .text_color(t.dim)
      .hover((s) => s.border_color(ORANGE).text_color(ORANGE))
      .on_click((_e, cx) => {
        cx.stop_propagation();
        run(command, args);
      })
      .child(svg(`mods/pixel-pane/${icon}.svg`).size(14));
  }

  render(cx) {
    const all = panes();
    const p = all.find((p) => p.pane === props()?.pane);
    if (!p) return div();
    const background = p.program_background;
    const t = background ? programInk(theme(), background) : theme();
    const accent = background ? t.foreground : ORANGE;
    // A program that sets no title leaves the terminal's address ("t16"): that isn't a name.
    const title = p.title && p.title !== p.terminal && !/^t\d+$/.test(p.title) ? p.title : null;
    const name = p.name || ((p.program?.agent || p.program?.shell) && p.program.name) || title || p.program?.name || "shell";
    const pic = icon(p.program, 14, t.dim);
    const st = p.status;
    const pane = p.pane;
    return h_flex()
      .id(`pane-head-${pane}`)
      .size_full()
      .px(10)
      .gap(8)
      .items_center()
      .when(!background, el => el.bg(t.background))
      .border_b(2)
      .border_color(p.focused ? accent + "66" : t.border)
      .on_hover((hovered, cx) => { this.hovered = hovered; cx.notify(); })
      .on_click(() => run("pane.focus", { pane }))
      .when(Boolean(pic), (el) => el.child(pic))
      .child(div().size(6).flex_none().bg(p.focused ? accent : t.border))
      .child(div().flex_none().truncate().max_w(260).font_family(PX).text_size(16).line_height("16px")
        .text_color(p.focused ? accent : t.muted).child(name.toUpperCase()))
      .when(p.zoomed, el => el.child(h_flex().id(`ph-zoomed-${pane}`).flex_none().px(4).h(15).gap(4).items_center()
        .border_1().border_color(accent).bg(accent + "1f").cursor_pointer()
        .font_family(PXS).font_weight(700).text_size(11).text_color(accent).tooltip("Show all panes")
        .on_click((_e, cx) => { cx.stop_propagation(); run("pane.zoom", { pane }); })
        .child(`ZOOMED · ${all.filter(o => o.tab === p.tab).length} PANES`)))
      .child(div().flex_1().truncate().font_family(PXS).text_size(11).text_color(t.dim).child(p.branch ? `${folder(p.cwd)} · ${p.branch}` : folder(p.cwd)))
      .when(Boolean(st), el => el.child(div().flex_none().px(4).h(15).flex().items_center().border_1().border_color(t[st] ?? t.dim)
        .font_family(PXS).font_weight(700).text_size(11).text_color(t[st] ?? t.dim).child(BADGE[st] ?? st.toUpperCase())))
      .when(this.hovered, el => el
        .child(this.button(t, `ph-r-${pane}`, "split-right", "pane.split", { direction: "right", pane }))
        .child(this.button(t, `ph-d-${pane}`, "split-down", "pane.split", { direction: "down", pane }))
        .child(this.button(t, `ph-z-${pane}`, p.zoomed ? "unzoom" : "zoom", "pane.zoom", { pane }))
        .child(this.button(t, `ph-x-${pane}`, "close", "pane.close", { pane })));
  }
}

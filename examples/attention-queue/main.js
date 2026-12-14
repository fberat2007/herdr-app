import { View, div } from "gpui-kit";
import { v_flex } from "gpui-base";
import { agents, terminals, run, theme } from "herdr";
import { createQueue, snapshot } from "./queue.js";

function elapsed(ms) {
  const sec = Math.floor(ms / 1000);
  return Math.floor(sec / 60) + "m " + sec % 60 + "s";
}

export default class AttentionQueue extends View {
  init(props, cx) {
    this.observe = createQueue();
    cx.timer.every(5000, cx => cx.notify());
  }

  render(cx) {
    const t = theme();
    const list = agents();
    const listed = new Set(list.map(a => a.address));
    const groups = this.observe(snapshot(terminals(), list), Date.now());
    const panel = v_flex().id("attention").size_full().overflow_y_scrollbar()
      .bg(t.surface).text_color(t.foreground).p(12).gap(10).text_size(13)
      .child(div().font_semibold().child("Attention queue  /  " + groups.length))
      .child(div().text_color(t.muted).child("Observed waits only. Select a terminal to inspect."));
    if (!groups.length) return panel.child("No blocked terminals");
    for (const g of groups) {
      const reason = g.overdue ? "5m+ / oldest first" : "by count, then age";
      const card = v_flex().flex_none().bg(t.background).p(10).rounded(8).gap(6)
        .child(div().font_semibold().truncate().child(g.root + "  /  " + g.members.length + " waiting"))
        .child(div().text_color(g.overdue ? t.blocked : t.muted).child(reason));
      for (const m of g.members) {
        const action = listed.has(m.id) ? "pane.focus" : "terminal.peek";
        const item = v_flex().id("wait-" + m.id).p(6).rounded(4)
          .hover(s => s.bg(t.hover))
          .on_click(() => run(action, {terminal: m.id}))
          .child(div().truncate().child(m.id + "  /  " + elapsed(m.waitMs)));
        if (m.repeat) item.child(div().text_color(t.blocked)
          .child(m.hits + " blocked entries in 120s"));
        card.child(item);
      }
      panel.child(card);
    }
    return panel;
  }
}

import test from "node:test";
import assert from "node:assert/strict";
import { question, add, prompt } from "../src/dialog.ts";
test("双语提问和普通陈述", () => {
  for (const s of ["为什么用 Rust", "请介绍自己", "HOW are you", "还有呢"])
    assert.ok(question(s));
  assert.equal(question("好的谢谢"), false);
});
test("相同回声优先保留对方，后续重复提问仍保留", () => {
  const x = { side: 0, text: "为什么？", time: 1 },
    y = { side: 1, text: "为什么", time: 900 };
  assert.deepEqual(add([x], y), [x]);
  assert.deepEqual(add([y], { ...x, time: 1100 }), [{ ...x, time: 1100 }]);
  assert.equal(add([x], { ...x, time: 4000 }).length, 2);
});
test("两种模式，保留最近背景，剔除过早内容", () => {
  const lines = Array.from({ length: 17 }, (_, i) => ({
    side: i % 2,
    time: i,
    text: "话题" + i,
  }));
  const p = prompt("Interview", lines, "然后呢", true);
  assert.ok(
    !p.includes("话题0") &&
      p.includes("我：话题15") &&
      p.includes("第一人称") &&
      p.endsWith("然后呢"),
  );
  assert.match(prompt("Meeting Q&A", lines, "原因", true), /证据缺口/);
});

import { translate } from "../src/locale.ts";
test("English defaults and Chinese selection", () => {
  assert.match(prompt("Interview", [], "为什么"), /Answer in English/);
  assert.match(prompt("Meeting Q&A", [], "Why?"), /missing evidence/);
  assert.match(prompt("Interview", [], "Why?", true), /简体中文/);
  assert.equal(translate("Listening", true), "听取中");
  assert.equal(
    translate("GPT 代理 HTTP 401 请检查代理密钥", false),
    "GPT proxy HTTP 401 Check your API key.",
  );
});

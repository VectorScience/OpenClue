import { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { add, question, prompt, type Line } from "./dialog.ts";
import { translate } from "./locale.ts";
import "./style.css";

type Speech = {
  session: number;
  data: {
    ready?: boolean;
    error?: string;
    side: number;
    text: string;
    final: boolean;
  };
};
type Reply = { id: number; delta?: string; done?: boolean; error?: string };
function App() {
  const [zh, setZh] = useState(
    () => localStorage.getItem("language") === "zh-CN",
  );
  const t = (english: string, chinese: string) => (zh ? chinese : english);
  useEffect(() => {
    const language = zh ? "zh-CN" : "en";
    document.documentElement.lang = language;
    localStorage.setItem("language", language);
  }, [zh]);
  const [mode, setMode] = useState("Interview"),
    [status, setStatus] = useState("Idle"),
    [error, setError] = useState(""),
    [draft, setDraft] = useState(""),
    [busy, setBusy] = useState(false),
    [answer, setAnswer] = useState(""),
    [asked, setAsked] = useState(""),
    [provider, setProvider] = useState(""),
    [key, setKey] = useState(false);
  const [lines, setLines] = useState<Line[]>([]),
    [partial, setPartial] = useState(["", ""]);
  const session = useRef(0),
    request = useRef(0),
    history = useRef<Line[]>([]),
    box = useRef<HTMLDivElement>(null);
  const active = status !== "Idle";
  function ask(q: string) {
    if (!q) return setError("还没有听到对方说话，请先输入问题。");
    const id = ++request.current;
    setError("");
    setBusy(true);
    setAnswer("");
    setAsked(q);
    invoke("ask", { id, prompt: prompt(mode, history.current, q, zh) }).catch(
      (e) => {
        if (id === request.current) {
          setError(String(e));
          setBusy(false);
        }
      },
    );
  }
  function manual() {
    const q =
      draft.trim() ||
      partial[0] ||
      history.current.findLast((x) => !x.side)?.text ||
      "";
    ask(q);
    setDraft("");
  }
  function end() {
    session.current++;
    request.current++;
    history.current = [];
    setLines([]);
    setPartial(["", ""]);
    setAsked("");
    setAnswer("");
    setBusy(false);
    setStatus("Idle");
    setError("");
    setDraft("");
    void invoke("stop");
  }
  function start() {
    const token = ++session.current;
    setError("");
    setStatus("Loading");
    invoke("listen_audio", { session: token }).catch((e) => {
      if (token === session.current) {
        end();
        setError(String(e));
      }
    });
  }
  const handlers = useRef({ manual, speech: (_s: Speech) => {} });
  handlers.current = {
    manual,
    speech: ({ session: id, data: d }) => {
      if (id !== session.current) return;
      if (d.error) {
        end();
        setError(d.error);
        return;
      }
      if (d.ready) {
        setStatus("Listening");
        return;
      }
      setPartial((p) =>
        p.map((s, i) => (i === d.side ? (d.final ? "" : d.text) : s)),
      );
      if (!d.final) return;
      const next = add(history.current, {
        side: d.side,
        text: d.text,
        time: Date.now(),
      });
      if (next === history.current) return;
      history.current = next;
      setLines(next);
      if (!d.side && question(d.text)) ask(d.text);
    },
  };
  useEffect(() => {
    const listeners = [
      listen<Speech>("speech", (e) => handlers.current.speech(e.payload)),
      listen("manual", () => handlers.current.manual()),
      listen<Reply>("reply", ({ payload: r }) => {
        if (r.id !== request.current) return;
        if (r.delta) setAnswer((a) => a + r.delta);
        if (r.done) setBusy(false);
        if (r.error) setError(r.error);
      }),
    ];
    invoke<boolean>("hotkey").then(setKey);
    invoke<string>("provider").then(setProvider);
    return () => listeners.forEach((p) => p.then((off) => off()));
  }, []);
  useEffect(() => {
    if (box.current) box.current.scrollTop = box.current.scrollHeight;
  }, [lines, partial]);
  return (
    <main>
      <header>
        <strong>
          <i>▮╽▮</i> OpenClue
        </strong>
        <small className={active ? "live" : ""}>
          ● {translate(status, zh)}
        </small>
        <button
          className="language"
          lang={zh ? "en" : "zh-CN"}
          onClick={() => setZh(!zh)}
        >
          {t("简体中文", "English")}
        </button>
      </header>
      <nav>
        {["Interview", "Meeting Q&A"].map((m) => (
          <button
            key={translate(m, zh)}
            className={mode === m ? "selected" : ""}
            onClick={() => setMode(m)}
          >
            {translate(m, zh)}
          </button>
        ))}
        <button className="start" onClick={active ? end : start}>
          {active
            ? t("Stop & clear", "结束并清空")
            : t("Start listening", "开始听取")}
        </button>
      </nav>
      <section>
        <label>{t("Live captions", "实时字幕")}</label>
        <div ref={box} className="lines">
          {!lines.length && !partial.some(Boolean) && (
            <p>
              {active
                ? t("Waiting for a question…", "等待对方提问…")
                : t(
                    "Get everyone’s consent first. Audio stays on this device. Recent text goes to the service below when you request an answer.",
                    "请先征得参与者同意。声音在本机识别，回答时会将近期文字发给下方所示的模型服务。",
                  )}
            </p>
          )}
          {lines.map((x, i) => (
            <div key={i}>
              <b>{x.side ? t("Me", "我") : t("Other", "对方")}</b>
              {x.text}
            </div>
          ))}
          {partial.map(
            (s, i) =>
              s && (
                <div key={i} className="muted">
                  <b>{i ? t("Me", "我") : t("Other", "对方")}</b>
                  {s}
                </div>
              ),
          )}
        </div>
      </section>
      <article>
        <label>
          {t("Suggested answer", "回答建议")}{" "}
          {busy ? t("Generating…", "正在生成…") : ""}
        </label>
        {asked && <h3>{asked}</h3>}
        {error && <aside role="alert">{translate(error, zh)}</aside>}
        {answer ||
          (!asked && (
            <p>
              {mode === "Interview"
                ? t(
                    "When someone asks a question, you’ll see a first-person answer here.",
                    "对方提问后，这里会显示可以直接说出口的回答。",
                  )
                : t(
                    "Get a response to the concern, evidence to check and a next step.",
                    "听到质疑后，这里会显示回应思路和需要补充的证据。",
                  )}
            </p>
          ))}
      </article>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          manual();
        }}
      >
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={t(
            "Ask a follow-up or leave blank",
            "输入追问，留空回答最近一句",
          )}
        />
        <button>{t("Answer", "回答")} ↵</button>
      </form>
      <footer>
        <span>{translate(provider, zh)}</span>
        {key
          ? "Ctrl + Shift + Space"
          : t("Shortcut unavailable", "快捷键不可用")}
        {!active && (asked || error) && (
          <button onClick={end}>{t("Clear", "清空")}</button>
        )}
      </footer>
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<App />);

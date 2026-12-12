export type Line = { side: number; text: string; time: number };
export function question(s: string) {
  return /[?？]|什么|哪|谁|怎么|怎样|为何|为什么|如何|是否|多少|几[个年次]|能否|能不能|请|谈谈|说说|介绍|解释|讲讲|描述|举例|原因|依据|吗|呢|怎么办|\b(what|why|how|when|where|who|which|could you|can you|tell me|explain|describe|do you|have you|is it)\b/i.test(
    s,
  );
}
export function add(lines: Line[], line: Line) {
  const key = (s: string) => s.toLowerCase().replace(/[\s\p{P}]/gu, "");
  const index = lines.findLastIndex(
    (x) => line.time - x.time < 2400 && key(x.text) === key(line.text),
  );
  if (index >= 0 && (line.side === 1 || lines[index].side === 0)) return lines;
  return [...lines.filter((_, i) => i !== index), line].slice(-60);
}
export function prompt(mode: string, lines: Line[], q: string, zh = false) {
  const interview = mode === "Interview";
  const task = zh
    ? interview
      ? "作为面试者，直接用第一人称回答，再给出简短依据。未知个人经历用待填提示。"
      : "作为会议答辩人，先回应质疑，再说明证据缺口和下一步。"
    : interview
      ? "Answer in the first person as the interviewee. Give a short reason and leave placeholders for unknown experience."
      : "Respond to the concern, identify missing evidence and suggest a next step.";
  const instructions = zh
    ? "用简体中文回答，先给一句可口述的结论。总长不超过180字，不要标题或 Markdown。\\n近期对话："
    : " Answer in English. Start with one sentence I can say aloud. Under 90 words, no headings or Markdown.\\nRecent conversation:";
  const context = lines
    .slice(-16)
    .map(
      (x) =>
        (zh ? (x.side ? "我：" : "对方：") : x.side ? "Me: " : "Other: ") +
        x.text,
    )
    .join("\\n")
    .slice(-3000);
  return (
    task +
    instructions +
    "\\n" +
    context +
    (zh ? "\\n当前问题：" : "\\nCurrent question: ") +
    q
  );
}

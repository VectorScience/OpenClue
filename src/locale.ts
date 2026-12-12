const labels: Record<string, string> = {
  Idle: "未开始",
  Loading: "正在加载",
  Listening: "听取中",
  Interview: "面试",
  "Meeting Q&A": "会议答辩",
};
const messages: Record<string, string> = {
  "还没有听到对方说话，请先输入问题。":
    "No question heard yet. Type a question first.",
  "请先运行 setup.ps1。": "Run setup.ps1 first. ",
  缺少测试音频: "Test audio is missing.",
  "扬声器无法使用，": "Speakers unavailable. ",
  "麦克风无法使用，": "Microphone unavailable. ",
  未找到默认音频设备: "No default audio device found.",
  "识别已退出，请检查模型和运行环境":
    "Transcription stopped. Check the speech model and Python setup.",
  取消: "Canceled",
  "Codex 连接中断": "Connection interrupted.",
  "等待超时，请重试": "Request timed out. Try again.",
  "GPT 代理": "GPT proxy",
  未返回完整回答: " returned an incomplete answer.",
  "Codex 调用失败": "Codex request failed.",
  无法创建临时对话: "Could not start a temporary conversation.",
  "没有收到回答，请检查 Codex 登录和模型权限":
    "No answer received. Check Codex sign-in and model access.",
  "Codex 已断开": "Codex disconnected.",
  "请提供不含凭据、查询参数或片段的代理地址":
    "Remove credentials, query parameters and fragments from the proxy URL.",
  "仅支持回环 HTTP 或 HTTPS": "Use HTTPS or a local loopback HTTP address.",
  未配置本地代理密钥: "Set the local proxy API key.",
  请检查代理密钥: "Check your API key.",
  请检查账号权限: "Check your account permissions.",
  请检查接口路径和模型是否可用: "Check the endpoint and model availability.",
  "请求过多或额度不足，请稍后重试":
    "Rate or quota limit reached. Try again later.",
  请检查代理服务: "Check the proxy service.",
  代理生成失败或回答不完整: "The proxy failed to complete the answer.",
  代理流意外中断: "The proxy stream ended unexpectedly.",
};
export function translate(value: string, zh: boolean) {
  if (zh) return Object.hasOwn(labels, value) ? labels[value] : value;
  for (const [source, target] of Object.entries(messages))
    value = value.replaceAll(source, target);
  return value;
}

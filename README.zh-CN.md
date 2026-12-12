# OpenClue

[English](README.md) · 简体中文

OpenClue 是一款 Windows 置顶桌面助手，适合模拟面试和会议答辩。它分别显示电脑播放的声音和麦克风里的发言。听到对方提问后，窗口会逐步显示回答建议。首次启动默认英文。点击右上角「简体中文」切换为中文，点击「English」可切回英文。应用会记住选择。新回答跟随界面语言，字幕保留原话。

**请在允许使用辅助工具且参与者知情同意的场合使用。** 共享屏幕时，其他人可能看见窗口。声音在本机识别。请求回答时，当前问题和近期文字会发给所选服务，其中包括你自己的发言。服务方可能根据自身设置保留记录。

## Windows 快速开始

需要 Windows 11、WebView2、Visual Studio C++ 构建工具及 Windows SDK、Rust MSVC、Node.js 22.12 以上、Python 3.12 和 PowerShell 7。准备已登录的 Codex CLI 或支持流式回答的 GPT 服务。模型权限与费用取决于你的账号。

```powershell
git clone https://github.com/VectorScience/OpenClue.git
Set-Location OpenClue
npm.cmd ci
.\setup.ps1
npm.cmd run tauri -- build --debug --no-bundle
```

安装脚本会创建 Python 虚拟环境，下载[中英双语 Zipformer 语音模型](https://k2-fsa.github.io/sherpa/onnx/pretrained_models/online-transducer/zipformer-transducer-models.html)，并在解压前核对 SHA-256。请保留项目目录。程序运行时仍需要其中的 Python 环境、脚本和模型。

### 使用本机 Sub2API

确认 Sub2API 在 `http://127.0.0.1:8080/v1` 运行。将 `.env.example` 复制为 `.env`，在本机填入 `OPENCLUE_API_KEY`，双击 `OpenClue-Sub2API.cmd`。启动器默认使用 `gpt-6.2-astra`。若账号没有权限，可用环境变量 `OPENCLUE_MODEL` 指定可用模型。请勿提交密钥。

### 使用 Codex 或其他代理

直接运行 `.\src-tauri\target\debug\openclue.exe` 会调用本机已登录的 Codex CLI。默认使用 `gpt-6.3-astra`。每次请求使用临时对话，不修改全局模型设置。

使用其他代理时，在启动程序的终端里设置 `OPENCLUE_API_URL`、`OPENCLUE_API_KEY` 和 `OPENCLUE_MODEL`。以 `/v1` 结尾的地址默认走 Responses。使用 Chat Completions 时填写以 `/v1/chat/completions` 结尾的完整地址。非本机地址需要 HTTPS。窗口底部显示当前服务与模型。请求失败时不会自动切换服务。

## 第一次使用

选择「面试」可以看到第一人称回答。选择「会议答辩」可以看到回应思路、待补证据和下一步。点「开始听取」后才会采音。建议戴耳机，暂停无关播放。「对方」和「我」按设备区分，同一台设备上的多人发言会归到一起。

输入追问，或按 **Ctrl + Shift + Space** 回答最近听到的对方发言。输入框中的文字优先。切换到其他窗口后快捷键仍然有效。新问题会替换上一条回答。点「结束并清空」即可停止听取并清除本次内容。

中英文提问靠常用问句识别，可能漏掉含蓄的提问，也可能把陈述当作问题。每次发送当前问题和最近 16 句话中最多 3000 个字符。应用不保存录音和字幕。回答速度取决于所选服务。

## 开发与测试

Rust 与 Tauri 2 通过 WASAPI 采集两路声音，Python 在本机运行 sherpa-onnx，React 与 TypeScript 显示字幕和回答。开发时运行 `npm.cmd run tauri dev`。

```powershell
npm.cmd test
.\.venv\Scripts\python.exe -m unittest discover -s tests
.\.venv\Scripts\python.exe test_speech.py
```

全量验证前关闭 OpenClue，在可交互桌面运行 `.\verify.ps1`。需要 Microsoft Huihui Desktop 中文语音、默认播放和录音设备、rustfmt 与 Clippy。测试会短暂打开设备并丢弃采样，向真实模型发送测试问题，会消耗额度。随后会回放合成语音、检查桌面操作并重新构建正常版本。回放计时截至界面出现回答关键词，完整回答可能稍后才显示完。

## 独立开发约定

根据用户需求、公开可观察的行为和接口文档独立实现。请勿复制竞品代码、提示词或素材。语音模型单独下载，再分发前请核对其授权条件。

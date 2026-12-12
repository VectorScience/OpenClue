# OpenClue

English · [简体中文](README.zh-CN.md)

OpenClue is an always-on-top Windows assistant for interview practice and meeting Q&A. It captions computer playback and microphone input separately. When it hears a question on the playback channel, it streams a suggested response into the window. English is the default. Select **简体中文** in the top right to switch to Simplified Chinese, or **English** to switch back. OpenClue remembers your choice. New answers follow the selected language. Captions stay in the original language.

**Use it only where assistance is allowed and everyone has agreed.** The window may appear in screen shares. Audio stays on the computer. Answer requests send the question and recent text, including your own speech, to the selected service. Its retention policies apply.

## Start on Windows

Use Windows 11 with WebView2, Visual Studio C++ Build Tools and Windows SDK, Rust MSVC, Node.js 22.12+, Python 3.12 and PowerShell 7. Choose a signed-in Codex CLI or a compatible streaming GPT service. Model access and usage charges depend on your account.

```powershell
git clone https://github.com/VectorScience/OpenClue.git
Set-Location OpenClue
npm.cmd ci
.\setup.ps1
npm.cmd run tauri -- build --debug --no-bundle
```

Setup creates a virtual environment and downloads the [bilingual Zipformer speech model](https://k2-fsa.github.io/sherpa/onnx/pretrained_models/online-transducer/zipformer-transducer-models.html). It checks the archive's SHA-256 before extraction. Keep the checkout intact. The executable depends on the Python environment, scripts and model.

### Local Sub2API

With Sub2API running at `http://127.0.0.1:8080/v1`, copy `.env.example` to `.env` and fill in `OPENCLUE_API_KEY` locally. Double-click `OpenClue-Sub2API.cmd`. This launcher defaults to `gpt-6.2-astra`. Set `OPENCLUE_MODEL` to a model available to your account if needed. Never commit your key.

### Codex or another endpoint

Run `.\src-tauri\target\debug\openclue.exe` directly for the signed-in Codex CLI. The default model is `gpt-6.3-astra`. The app uses temporary conversations and leaves your global model setting unchanged.

To call another proxy directly, set `OPENCLUE_API_URL`, `OPENCLUE_API_KEY` and `OPENCLUE_MODEL` in the launching shell. A base ending in `/v1` uses Responses. For Chat Completions supply the full `/v1/chat/completions` URL. Use HTTPS outside loopback. The footer shows the selected service and model. A failed request never switches services automatically.

## Try a conversation

Select **Interview** for a first-person answer or **Meeting Q&A** for a response to a challenge, missing evidence and next steps. Click **Start listening** to start. Use headphones and pause unrelated playback. The labels **Other** and **Me** identify audio devices, not individual people.

Type a follow-up and click **Answer**, or leave the field blank and press **Ctrl + Shift + Space** to answer the latest playback utterance. Typed text takes priority. The shortcut also works outside the window. A new question replaces the previous answer. Click **Stop & clear** to stop and clear the session.

Question detection uses Chinese and English phrases. It can miss indirect questions or react to a statement. Recent context is limited to 16 utterances and 3,000 characters, plus the current question. The app does not save recordings or transcripts. Response times vary with the provider.

## Development and tests

Rust and Tauri 2 capture Windows audio via WASAPI. A local Python worker runs sherpa-onnx. React and TypeScript display captions and answer text. Run `npm.cmd run tauri dev` for development.

```powershell
npm.cmd test
.\.venv\Scripts\python.exe -m unittest discover -s tests
.\.venv\Scripts\python.exe test_speech.py
```

For full verification, close OpenClue and run `.\verify.ps1` on an interactive desktop with Microsoft Huihui Desktop, default audio devices, rustfmt and Clippy. This opens the devices briefly, discards captured samples and submits test prompts to the selected live service. It also replays synthesized speech, checks the UI and rebuilds the normal executable. The replay timing measures when a relevant keyword becomes visible, not when the entire answer finishes.

## Clean-room development

Contribute original implementations based on user needs, public behavior and documented interfaces. Do not copy competitor code, prompts or assets. Speech models are downloaded separately. Check their terms before redistribution.

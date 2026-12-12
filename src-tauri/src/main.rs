#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
mod answer;
mod audio;
use serde_json::{json, Value};
use std::{
    io::{BufRead, BufReader, Write},
    os::windows::process::CommandExt,
    path::PathBuf,
    process::{Child, Command, Stdio},
    sync::{mpsc, Mutex},
    thread,
    time::Duration,
};
use tauri::{AppHandle, Emitter, Manager, State};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, ShortcutState};

#[derive(Default)]
struct Jobs {
    speech: Mutex<Option<Child>>,
    reply: Mutex<Option<Warm>>,
    spare: Mutex<Option<Warm>>,
}
fn cancel(job: &Mutex<Option<Child>>) {
    if let Some(mut child) = job.lock().unwrap().take() {
        let _ = child.kill();
        let _ = child.wait();
    }
}
#[tauri::command]
fn stop(jobs: State<Jobs>) {
    cancel(&jobs.speech);
    jobs.reply.lock().unwrap().take();
    jobs.spare.lock().unwrap().take();
}
fn pipe(cmd: &mut Command) -> Result<Child, String> {
    cmd.creation_flags(0x08000000)
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .spawn()
        .map_err(|e| e.to_string())
}
fn root() -> PathBuf {
    std::env::current_exe()
        .unwrap()
        .parent()
        .filter(|p| p.join("speech.py").is_file())
        .map(|p| p.to_owned())
        .unwrap_or_else(|| {
            PathBuf::from(env!("CARGO_MANIFEST_DIR"))
                .parent()
                .unwrap()
                .to_owned()
        })
}
#[tauri::command]
fn listen_audio(app: AppHandle, session: u32) -> Result<(), String> {
    let jobs = app.state::<Jobs>();
    cancel(&jobs.speech);
    let dir = root();
    let mut child = pipe(
        Command::new(dir.join(".venv/Scripts/python.exe"))
            .arg("-I")
            .arg(dir.join("speech.py")),
    )
    .map_err(|e| format!("请先运行 setup.ps1。{e}"))?;
    let output = child.stdout.take().unwrap();
    let mut input = child.stdin.take().unwrap();
    let pid = child.id();
    *jobs.speech.lock().unwrap() = Some(child);
    *jobs.spare.lock().unwrap() = prepare(app.clone()).ok();
    thread::spawn(move || {
        let emit = |data: Value| {
            let _ = app.emit("speech", json!({"session":session,"data":data}));
        };
        let (tx, rx) = mpsc::sync_channel::<Vec<u8>>(300);
        thread::spawn(move || {
            // WASAPI loopback may stop delivering packets when playback ends.
            // Advance the remote recognizer with silence using the mic clock.
            let mut remote_rate = 0;
            let mut gap = 0.0;
            for packet in rx {
                let rate = u32::from_le_bytes(packet[1..5].try_into().unwrap());
                if packet[0] == 0 {
                    remote_rate = rate;
                    gap = 0.0;
                } else if remote_rate != 0 {
                    gap += ((packet.len() - 9) / 4) as f64 / rate as f64;
                    if gap >= 0.10 {
                        let samples = (gap * remote_rate as f64).round() as u32;
                        let mut silence = vec![0];
                        silence.extend(remote_rate.to_le_bytes());
                        silence.extend(samples.to_le_bytes());
                        silence.resize(9 + samples as usize * 4, 0);
                        if input.write_all(&silence).is_err() {
                            break;
                        }
                        gap = 0.0;
                    }
                }
                if input.write_all(&packet).is_err() {
                    break;
                }
            }
        });
        let mut streams = vec![];
        for line in BufReader::new(output).lines().map_while(Result::ok) {
            let Ok(data) = serde_json::from_str::<Value>(&line) else {
                continue;
            };
            if data["ready"] == true {
                if cfg!(feature = "replay") {
                    let Ok(bytes) = std::fs::read(dir.join("models/question.pcm")) else {
                        emit(json!({"error":"缺少测试音频"}));
                        return;
                    };
                    emit(data);
                    let sender = tx.clone();
                    thread::spawn(move || {
                        for chunk in bytes.chunks(1280) {
                            let mut packet = vec![0];
                            packet.extend(16000u32.to_le_bytes());
                            packet.extend(((chunk.len() / 4) as u32).to_le_bytes());
                            packet.extend(chunk);
                            if sender.send(packet).is_err() {
                                break;
                            }
                            thread::sleep(Duration::from_millis(20));
                        }
                    });
                    continue;
                }
                for side in 0..2 {
                    let a = app.clone();
                    match audio::open(side, tx.clone(), move |error| {
                        let _ = a.emit("speech", json!({"session":session,"data":{"error":error}}));
                    }) {
                        Ok(s) => streams.push(s),
                        Err(e) => {
                            emit(
                                json!({"error":format!("{}无法使用，{}",if side==0{"扬声器"}else{"麦克风"},e)}),
                            );
                            return;
                        }
                    }
                }
            }
            emit(data);
        }
        if app
            .state::<Jobs>()
            .speech
            .lock()
            .unwrap()
            .as_ref()
            .map(Child::id)
            == Some(pid)
        {
            emit(json!({"error":"识别已退出，请检查模型和运行环境"}))
        }
    });
    Ok(())
}
struct Warm {
    child: Child,
    tx: mpsc::Sender<(u32, String)>,
}
impl Drop for Warm {
    fn drop(&mut self) {
        let _ = self.child.kill();
        let _ = self.child.wait();
    }
}
fn prepare(app: AppHandle) -> Result<Warm, String> {
    let mut child = pipe(&mut codex())?;
    let input = child.stdin.take().unwrap();
    let output = child.stdout.take().unwrap();
    let pid = child.id();
    let (tx, rx) = mpsc::channel::<(u32, String)>();
    thread::spawn(move || {
        let id = std::cell::Cell::new(None);
        let result = answer::respond(
            input,
            output,
            || {
                let (n, q) = rx.recv().map_err(|_| "取消".to_string())?;
                id.set(Some(n));
                Ok(q)
            },
            |delta| {
                let _ = app.emit("reply", json!({"id":id.get(),"delta":delta}));
            },
        );
        let n = match id.get() {
            Some(n) => n,
            None => match rx.recv() {
                Ok((n, _)) => n,
                Err(_) => return,
            },
        };
        let jobs = app.state::<Jobs>();
        let mut slot = jobs.reply.lock().unwrap();
        if slot.as_ref().map(|w| w.child.id()) == Some(pid) {
            slot.take();
            let _ = app.emit("reply", json!({"id":n,"done":true,"error":result.err()}));
        }
    });
    Ok(Warm { child, tx })
}
fn codex() -> Command {
    if std::env::var_os("OPENCLUE_API_URL").is_some() {
        let mut cmd = Command::new(root().join(".venv/Scripts/python.exe"));
        cmd.arg("-I").arg(root().join("proxy_api.py"));
        return cmd;
    }
    let mut cmd = Command::new("codex.exe");
    cmd.args([
        "app-server",
        "-c",
        "features.apps=false",
        "-c",
        "features.plugins=false",
        "-c",
        "model_reasoning_effort=\"low\"",
    ])
    .current_dir(std::env::temp_dir());
    cmd
}
#[tauri::command]
fn ask(app: AppHandle, id: u32, prompt: String) -> Result<(), String> {
    let jobs = app.state::<Jobs>();
    let mut slot = jobs.reply.lock().unwrap();
    slot.take();
    let mut spare = jobs.spare.lock().unwrap();
    let warm = match spare.take() {
        Some(w) => w,
        None => prepare(app.clone())?,
    };
    let pid = warm.child.id();
    warm.tx.send((id, prompt)).map_err(|_| "Codex 连接中断")?;
    *slot = Some(warm);
    if jobs.speech.lock().unwrap().is_some() {
        *spare = prepare(app.clone()).ok();
    }
    let timer = app.clone();
    thread::spawn(move || {
        thread::sleep(Duration::from_secs(60));
        let jobs = timer.state::<Jobs>();
        let mut slot = jobs.reply.lock().unwrap();
        if slot.as_ref().map(|w| w.child.id()) == Some(pid) {
            slot.take();
            let _ = timer.emit(
                "reply",
                json!({"id":id,"done":true,"error":"等待超时，请重试"}),
            );
        }
    });
    Ok(())
}
fn main() {
    tauri::Builder::default()
        .manage(Jobs::default())
        .plugin(
            tauri_plugin_global_shortcut::Builder::new()
                .with_handler(|app, _, event| {
                    if event.state() == ShortcutState::Pressed {
                        let _ = app.emit("manual", ());
                    }
                })
                .build(),
        )
        .setup(|app| {
            let ok = app.global_shortcut().register("Ctrl+Shift+Space").is_ok();
            app.manage(ok);
            Ok(())
        })
        .on_window_event(|w, e| {
            if matches!(e, tauri::WindowEvent::Destroyed) {
                stop(w.state::<Jobs>())
            }
        })
        .invoke_handler(tauri::generate_handler![
            listen_audio,
            ask,
            stop,
            hotkey,
            provider
        ])
        .run(tauri::generate_context!())
        .expect("OpenClue");
}
#[tauri::command]
fn hotkey(state: State<bool>) -> bool {
    *state
}

#[tauri::command]
fn provider() -> String {
    let route = if std::env::var_os("OPENCLUE_API_URL").is_some() {
        "GPT 代理"
    } else {
        "Codex"
    };
    format!(
        "{} · {}",
        route,
        std::env::var("OPENCLUE_MODEL").unwrap_or_else(|_| "gpt-6.3-astra".into())
    )
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    #[ignore = "requires signed-in local Codex"]
    fn astra() {
        let start = std::time::Instant::now();
        let mut child = pipe(&mut codex()).unwrap();
        let clock = std::cell::Cell::new(start);
        let mut text = String::new();
        let result = answer::respond(
            child.stdin.take().unwrap(),
            child.stdout.take().unwrap(),
            || {
                println!("warmup {:?}", clock.get().elapsed());
                clock.set(std::time::Instant::now());
                Ok("面试中，请用一句话回答：什么是缓存？".into())
            },
            |s| {
                if text.chars().count() < 10 {
                    println!("{:?} {s}", clock.get().elapsed());
                }
                text.push_str(s)
            },
        );
        let _ = child.kill();
        let _ = child.wait();
        result.unwrap();
        println!("{text}");
        assert!(text.contains("缓存"));
    }
    #[test]
    #[ignore = "opens default devices and discards samples"]
    fn devices() {
        let (tx, rx) = mpsc::sync_channel(300);
        let _system = audio::open(0, tx.clone(), |e| eprintln!("{e}")).unwrap();
        let _mic = audio::open(1, tx, |e| eprintln!("{e}")).unwrap();
        let mut counts = [0; 2];
        for packet in rx.iter().take(100) {
            counts[packet[0] as usize] += 1;
        }
        println!("packets {counts:?}");
        assert!(counts[1] > 0);
    }
}

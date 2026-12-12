$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
$env:PYTHONUTF8=1
function Confirm-Result($name){
 if($LASTEXITCODE){throw "$name failed ($LASTEXITCODE)"}
 Write-Output "$name passed"
}
npm.cmd test
Confirm-Result 'Frontend tests'
.\.venv\Scripts\python.exe -m unittest discover -s tests
Confirm-Result 'Proxy tests'
.\.venv\Scripts\python.exe test_speech.py
Confirm-Result 'Transcription'
$manifest='src-tauri/Cargo.toml'
cargo fmt --manifest-path $manifest --check
Confirm-Result 'Format'
cargo clippy --manifest-path $manifest --all-targets -- -D warnings
Confirm-Result 'Clippy'
cargo test --manifest-path $manifest -- --include-ignored --nocapture
Confirm-Result 'Device and Astra tests'
try {
 npm.cmd run tauri -- build --debug --no-bundle --features replay
 Confirm-Result 'Replay build'
 Copy-Item src-tauri/target/debug/openclue.exe src-tauri/target/debug/replay.exe
 & .\smoke.ps1 -Replay
} finally {
 npm.cmd run tauri -- build --debug --no-bundle
 Confirm-Result 'Desktop build'
}
& .\smoke.ps1

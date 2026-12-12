$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -i https://pypi.org/simple sherpa-onnx==2.0.4 numpy==2.5.5
if ($LASTEXITCODE) { throw 'pip failed' }
$name='sherpa-onnx-streaming-zipformer-bilingual-zh-en-2023-02-20'
New-Item -ItemType Directory -Force models | Out-Null
$hash='27FFBD9EE24AD186D99ACC2F6354D7992B27BCAB490812510665FA8F9389C5F8'
if (!(Test-Path models/model.tar.bz2) -or (Get-FileHash models/model.tar.bz2).Hash -ne $hash) {
 curl.exe -fLsS --retry 2 "https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/$name.tar.bz2" -o models/model.tar.bz2
 if ($LASTEXITCODE -or (Get-FileHash models/model.tar.bz2).Hash -ne $hash) { throw 'download failed' }
}
tar.exe -xf models/model.tar.bz2 -C models
if ($LASTEXITCODE) { throw 'extract failed' }

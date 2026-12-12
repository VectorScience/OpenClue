param([switch]$Replay)
$ErrorActionPreference='Stop'
$env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS='--force-renderer-accessibility'
Add-Type -AssemblyName UIAutomationClient
Add-Type -AssemblyName UIAutomationTypes
Set-Location $PSScriptRoot
$exe=Resolve-Path src-tauri/target/debug/openclue.exe
if($Replay){
 Add-Type -AssemblyName System.Speech
 $voice=New-Object System.Speech.Synthesis.SpeechSynthesizer
 $voice.SelectVoice('Microsoft Huihui Desktop')
 $fmt=[System.Speech.AudioFormat.SpeechAudioFormatInfo]::new(16000,16,1)
 $voice.SetOutputToWaveFile("$PSScriptRoot\models\question.wav",$fmt)
 $voice.Speak('请问，什么是缓存，为什么需要使用缓存')
 $voice.Dispose()
 .\.venv\Scripts\python.exe -c "import wave,numpy as n; w=wave.open('models/question.wav'); x=n.frombuffer(w.readframes(w.getnframes()),dtype='<i2').astype('f')/32768; n.concatenate((x,n.zeros(32000,dtype='f'))).tofile('models/question.pcm'); print('voice duration',len(x)/16000)"
 if($LASTEXITCODE){throw 'fixture failed'}
 $exe=Resolve-Path src-tauri/target/debug/replay.exe
}
$proc=Start-Process -FilePath $exe -WindowStyle Hidden -PassThru
try {
function Get-Elements {
 $proc.Refresh()
 if(!$proc.MainWindowHandle.ToInt64()){return}
 $win=[Windows.Automation.AutomationElement]::FromHandle($proc.MainWindowHandle)
 $win.FindAll([Windows.Automation.TreeScope]::Descendants,[Windows.Automation.Condition]::TrueCondition)
}
function Wait-ForElement($name) {
 for($n=0;$n -lt 65;$n++){
  $script:all=@(Get-Elements)
  foreach($el in $script:all){if($el.Current.Name -match $name){return $el}}
  Start-Sleep -Milliseconds 500
 }
 throw "Missing $name"
}
function Invoke-Button($name){
 $btn=Wait-ForElement $name
 $btn.GetCurrentPattern([Windows.Automation.InvokePattern]::Pattern).Invoke()
}
$switch=Wait-ForElement '^(English|简体中文)$'
if($switch.Current.Name -eq 'English'){Invoke-Button '^English$'}
$null=Wait-ForElement '^Start listening$'
$route=if($env:OPENCLUE_API_URL){'GPT proxy'}else{'Codex'}
$provider=Wait-ForElement "$route · gpt-6"
Write-Output $provider.Current.Name
if($Replay){
 Invoke-Button '^简体中文$'
 Invoke-Button '^开始听取'
 $null=Wait-ForElement '听取中'
 $start=Get-Date
 $null=Wait-ForElement '正在生成'
 Write-Output "Automatic question by $(((Get-Date)-$start).TotalSeconds)s"
 $result=Wait-ForElement '数据|内存|反复|读取|访问'
 Write-Output "Answer by $(((Get-Date)-$start).TotalSeconds)s"
 Write-Output $result.Current.Name.Substring(0,[Math]::Min(55,$result.Current.Name.Length))
 Invoke-Button '^结束并清空'
 $null=Wait-ForElement '未开始'
 Invoke-Button '^开始听取'
 $null=Wait-ForElement '听取中'
 Invoke-Button '^结束并清空'
 $null=Wait-ForElement '未开始'
 if($all.Current.Name -match '缓存|数据|正在生成'){throw 'Stale content'}
 Invoke-Button '^English$'
 $null=Wait-ForElement '^Start listening$'
 Write-Output 'Replay passed'
 return
}
$edit=$all | Where-Object {$_.Current.ControlType.ProgrammaticName -eq 'ControlType.Edit'} | Select-Object -First 1
$edit.GetCurrentPattern([Windows.Automation.ValuePattern]::Pattern).SetValue('What is a cache?')
$start=Get-Date
Invoke-Button '^Answer ↵'
$null=Wait-ForElement '(?i)cache.{6,}'
Write-Output "First text by $(((Get-Date)-$start).TotalSeconds)s"
Invoke-Button '^Clear$'
Invoke-Button '^Meeting Q&A$'
$null=Wait-ForElement 'evidence to check'
Invoke-Button '^简体中文$'
$null=Wait-ForElement '听到质疑'
Invoke-Button '^English$'
$null=Wait-ForElement 'evidence to check'
Invoke-Button '^Answer ↵'
$null=Wait-ForElement 'No question heard'
Invoke-Button '^简体中文$'
$null=Wait-ForElement '还没有听到'
Invoke-Button '^English$'
Write-Output 'UI passed'
} finally {
 if(!$proc.HasExited){$null=$proc.CloseMainWindow();if(!$proc.WaitForExit(5000)){$proc.Kill()}}
}

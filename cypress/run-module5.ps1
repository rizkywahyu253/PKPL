#Requires -Version 5.1
<#
.SYNOPSIS
Menjalankan suite Cypress dan merekam satu video desktop untuk bukti Modul 5.

.PARAMETER Browser
Browser Cypress. Default chrome. Pilihan chrome, edge, atau electron.

.PARAMETER FfmpegPath
Lokasi ffmpeg.exe untuk mengganti FFmpeg portabel atau FFmpeg dari PATH.

.PARAMETER SummarySeconds
Durasi terminal tetap direkam setelah Cypress selesai. Default 6 detik.
#>
[CmdletBinding()]
param(
    [ValidateSet('chrome', 'edge', 'electron')]
    [string]$Browser = 'chrome',
    [string]$FfmpegPath,
    [ValidateRange(3, 30)]
    [int]$SummarySeconds = 6
)

$ErrorActionPreference = 'Stop'
$project = $PSScriptRoot
$workspace = Split-Path -Parent $project
$store = Join-Path $workspace 'CultureSquared'
if (-not (Test-Path -LiteralPath (Join-Path $store 'orders.js') -PathType Leaf)) {
    $store = Join-Path $workspace 'PKPLPrak_Module4\CultureSquared'
}
$index = Join-Path $store 'index.html'
$cypressCli = Join-Path $project 'node_modules\cypress\bin\cypress'
$url = 'http://127.0.0.1:5500/'

function Find-Ffmpeg {
    if ($FfmpegPath) {
        return (Get-Item -LiteralPath $FfmpegPath).FullName
    }

    $portable = Join-Path $env:LOCALAPPDATA 'CultureSquaredPrelab\ffmpeg\ffmpeg.exe'
    if (Test-Path -LiteralPath $portable -PathType Leaf) { return $portable }

    $installed = Get-Command ffmpeg.exe -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($installed) { return $installed.Source }

    throw 'FFmpeg tidak ditemukan. Gunakan build FFmpeg Windows yang mendukung gdigrab dan libx264, lalu beri -FfmpegPath.'
}

function Write-RunLog {
    param([string]$Message)
    Write-Host $Message
    Add-Content -LiteralPath $log -Encoding UTF8 -Value $Message
}

function Get-Sha256 {
    param([System.IO.Stream]$InputStream)

    $sha = [System.Security.Cryptography.SHA256]::Create()
    try {
        return [Convert]::ToBase64String($sha.ComputeHash($InputStream))
    } finally {
        $sha.Dispose()
    }
}

function Get-PageHash {
    $response = $null
    try {
        $request = [System.Net.WebRequest]::Create($url)
        $request.Proxy = $null
        $request.Timeout = 2000
        $request.ReadWriteTimeout = 2000
        $response = $request.GetResponse()
        if ($response.StatusCode -eq 200) {
            return Get-Sha256 -InputStream $response.GetResponseStream()
        }
    } catch {
        # Server belum siap atau respons tidak dapat digunakan.
    } finally {
        if ($response) { $response.Dispose() }
    }
    return $null
}

function Find-AvailablePort {
    param([int]$PreferredPort)

    foreach ($candidate in @($PreferredPort, 0)) {
        $listener = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback, $candidate)
        try {
            $listener.Start()
            return $listener.LocalEndpoint.Port
        } catch [System.Net.Sockets.SocketException] {
            if ($candidate -eq 0) { throw }
        } finally {
            $listener.Stop()
        }
    }
}

if (-not (Test-Path -LiteralPath $index -PathType Leaf)) {
    throw "Halaman CultureSquared tidak ditemukan: $index"
}
if (-not (Test-Path -LiteralPath $cypressCli -PathType Leaf)) {
    throw "Cypress belum terpasang. Jalankan npm.cmd ci dari $project."
}

$node = (Get-Command node.exe -CommandType Application | Select-Object -First 1).Source
$python = (Get-Command python.exe -CommandType Application | Select-Object -First 1).Source
$ffmpeg = Find-Ffmpeg
$indexStream = [System.IO.File]::OpenRead($index)
try {
    $expectedHash = Get-Sha256 -InputStream $indexStream
} finally {
    $indexStream.Dispose()
}
$stamp = Get-Date -Format 'yyyyMMdd-HHmmss-fff'
$runDir = Join-Path $project "evidence\run-$stamp"
New-Item -ItemType Directory -Path $runDir -Force | Out-Null
$log = Join-Path $runDir 'cypress-run.txt'
$video = Join-Path $runDir 'module5.mp4'
$progress = Join-Path $runDir 'capture-progress.txt'

$server = $null
$recorder = $null
$recorderErrors = $null
$captureReady = $false
$videoOk = $false
$stopRequested = $false
$exitCode = 1
$pushedLocation = $false
$previousColor = $env:NO_COLOR
$previousEncoding = [Console]::OutputEncoding

try {
    $capture = New-Object System.Diagnostics.ProcessStartInfo
    $capture.FileName = $ffmpeg
    $capture.WorkingDirectory = $runDir
    $capture.UseShellExecute = $false
    $capture.CreateNoWindow = $true
    $capture.RedirectStandardInput = $true
    $capture.RedirectStandardError = $true
    $capture.Arguments = '-hide_banner -loglevel warning -nostats -progress capture-progress.txt -f gdigrab -framerate 15 -draw_mouse 1 -i desktop -an -vf pad=ceil(iw/2)*2:ceil(ih/2)*2 -c:v libx264 -preset veryfast -crf 21 -pix_fmt yuv420p -movflags +faststart module5.mp4'
    $recorder = [System.Diagnostics.Process]::Start($capture)
    $recorderErrors = $recorder.StandardError.ReadToEndAsync()

    $deadline = [DateTime]::UtcNow.AddSeconds(15)
    while (-not $recorder.HasExited -and [DateTime]::UtcNow -lt $deadline) {
        if (Test-Path -LiteralPath $progress) {
            $frames = Get-Content -Raw -LiteralPath $progress -ErrorAction SilentlyContinue
            if ($frames -match '(?m)^frame=\s*[1-9]\d*') {
                $captureReady = $true
                break
            }
        }
        Start-Sleep -Milliseconds 150
    }
    if (-not $captureReady) {
        throw 'Perekam belum menghasilkan frame. Periksa log, dukungan gdigrab/libx264, dan sesi desktop Windows.'
    }

    Write-RunLog "=== CultureSquared | Bukti Modul 5 | $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') ==="
    Write-RunLog "Browser: $Browser | Suite Cypress dengan backend fixture lokal"
    Write-RunLog "Folder bukti: $runDir"

    $pageHash = Get-PageHash
    if ($pageHash -ne $expectedHash) {
        $port = Find-AvailablePort -PreferredPort 5500
        if ($port -ne 5500) {
            Write-RunLog "Port 5500 sedang dipakai. Menggunakan port $port untuk workspace Modul 4."
        }
        $url = "http://127.0.0.1:$port/"
        $pageHash = $null
        Write-RunLog "Menyalakan server di $url"
        $server = Start-Process -FilePath $python -ArgumentList @('-m', 'http.server', [string]$port, '--bind', '127.0.0.1') -WorkingDirectory $store -PassThru -WindowStyle Hidden
        $deadline = [DateTime]::UtcNow.AddSeconds(15)
        while (-not $server.HasExited -and [DateTime]::UtcNow -lt $deadline) {
            $pageHash = Get-PageHash
            if ($pageHash) { break }
            Start-Sleep -Milliseconds 250
        }
    }
    if ($pageHash -ne $expectedHash) {
        throw "Server $url tidak menyajikan index.html CultureSquared yang diharapkan."
    }
    Write-RunLog "Server siap di $url"
    Write-RunLog 'Menjalankan suite Cypress. Ringkasan akhir akan tampil di terminal ini.'

    Push-Location -LiteralPath $project
    $pushedLocation = $true
    $env:NO_COLOR = '1'
    [Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)
    $PSNativeCommandUseErrorActionPreference = $false
    $ErrorActionPreference = 'Continue'
    try {
        $cypressOptions = "baseUrl=$url,video=false,screenshotOnRunFailure=false,trashAssetsBeforeRuns=false"
        & $node $cypressCli run --browser $Browser --headed --config $cypressOptions 2>&1 |
            ForEach-Object { Write-RunLog ([string]$_) }
        $exitCode = $LASTEXITCODE
    } finally {
        $ErrorActionPreference = 'Stop'
    }
    Write-RunLog "=== Cypress selesai | Exit code $exitCode ==="
} catch {
    Write-RunLog "ERROR: $($_.Exception.Message)"
    $exitCode = 1
} finally {
    if ($pushedLocation) { Pop-Location }
    $env:NO_COLOR = $previousColor

    if ($recorder) {
        if ($captureReady -and -not $recorder.HasExited) {
            Start-Sleep -Seconds $SummarySeconds
        }
        if (-not $recorder.HasExited) {
            try {
                $recorder.StandardInput.WriteLine('q')
                $recorder.StandardInput.Flush()
                $stopRequested = $true
            } catch {
                Write-RunLog "Perekam telah menutup stdin: $($_.Exception.Message)"
            }
            if (-not $recorder.WaitForExit(20000)) {
                try {
                    $recorder.Kill()
                    $null = $recorder.WaitForExit(5000)
                } catch {
                    Write-RunLog "Gagal menghentikan perekam: $($_.Exception.Message)"
                }
                Write-RunLog 'Perekam melewati batas waktu finalisasi.'
            }
        }
        if ($recorder.HasExited -and $recorderErrors) {
            $diagnostic = $recorderErrors.GetAwaiter().GetResult()
            if ($diagnostic) { Add-Content -LiteralPath $log -Encoding UTF8 -Value $diagnostic.Trim() }
            $videoOk = $captureReady -and $stopRequested -and $recorder.ExitCode -eq 0 -and
                (Test-Path -LiteralPath $video -PathType Leaf) -and (Get-Item -LiteralPath $video).Length -gt 0
        }
        $recorder.Dispose()
    }

    if ($server) {
        if (-not $server.HasExited) { Stop-Process -InputObject $server -ErrorAction SilentlyContinue }
        $server.Dispose()
    }
    if (Test-Path -LiteralPath $progress) { Remove-Item -LiteralPath $progress -ErrorAction SilentlyContinue }
    [Console]::OutputEncoding = $previousEncoding
}

Write-RunLog "Log: $log"
if ($videoOk) {
    Write-RunLog "Video: $video"
} else {
    Write-RunLog 'ERROR: Perekaman tidak selesai dengan sukses. Periksa log FFmpeg di atas.'
    if ($exitCode -eq 0) { $exitCode = 1 }
}
exit $exitCode

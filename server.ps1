$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$envFile = Join-Path $root ".env"
$chatId = "8895197690"
$sessions = @{}

function Get-BotToken {
    if ($env:TELEGRAM_BOT_TOKEN) {
        return $env:TELEGRAM_BOT_TOKEN
    }

    if (-not (Test-Path $envFile)) {
        throw ".env не найден"
    }

    foreach ($line in Get-Content $envFile) {
        $trimmed = $line.Trim()
        if ($trimmed -and -not $trimmed.StartsWith("#") -and $trimmed.Contains("=")) {
            $key, $value = $trimmed.Split("=", 2)
            if ($key.Trim() -eq "TELEGRAM_BOT_TOKEN") {
                return $value.Trim().Trim('"').Trim("'")
            }
        }
    }

    throw "TELEGRAM_BOT_TOKEN не найден в .env"
}

$botToken = Get-BotToken
$telegramApi = "https://api.telegram.org/bot$botToken"

function ConvertTo-MoscowTime {
    param([datetime]$UtcTime)

    $moscow = [TimeZoneInfo]::ConvertTimeBySystemTimeZoneId(
        $UtcTime,
        "Russian Standard Time"
    )
    return $moscow.ToString("HH:mm:ss")
}

function Format-Duration {
    param([double]$Seconds)

    $span = [TimeSpan]::FromSeconds([Math]::Max(0, [Math]::Floor($Seconds)))
    return "{0:D2}:{1:D2}:{2:D2}" -f
        [int][Math]::Floor($span.TotalHours),
        [int]$span.Minutes,
        [int]$span.Seconds
}

function Get-MessageText {
    param(
        [hashtable]$Session,
        [bool]$Finished = $false
    )

    if ($Finished) {
        $exitText = "вышла в $(ConvertTo-MoscowTime $Session.EndedAt) по МСК"
    } else {
        $exitText = "вышла — ещё на сайте"
    }

    return @(
        "Она зашла на сайт!",
        "Зашла в $(ConvertTo-MoscowTime $Session.StartedAt) по МСК",
        "Index.html $(Format-Duration $Session.PageTimes['index.html'])",
        "text.html $(Format-Duration $Session.PageTimes['text.html'])",
        $exitText
    ) -join "`n"
}

function Invoke-Telegram {
    param(
        [string]$Method,
        [hashtable]$Payload
    )

    $result = Invoke-RestMethod `
        -Uri "$telegramApi/$Method" `
        -Method Post `
        -Body $Payload `
        -ErrorAction Stop

    if (-not $result.ok) {
        throw "Telegram API: $($result | ConvertTo-Json -Compress)"
    }
    return $result.result
}

function Send-TelegramMessage {
    param([hashtable]$Session)

    $result = Invoke-Telegram "sendMessage" @{
        chat_id = $chatId
        text = Get-MessageText $Session
    }
    return $result.message_id
}

function Edit-TelegramMessage {
    param(
        [hashtable]$Session,
        [bool]$Finished = $false
    )

    Invoke-Telegram "editMessageText" @{
        chat_id = $chatId
        message_id = $Session.MessageId
        text = Get-MessageText $Session $Finished
    } | Out-Null
}

function Finalize-CurrentPage {
    param(
        [hashtable]$Session,
        [datetime]$Now
    )

    if ($Session.CurrentPage -and $Session.PageStartedAt) {
        $elapsed = ($Now - $Session.PageStartedAt).TotalSeconds
        $Session.PageTimes[$Session.CurrentPage] += [Math]::Max(0, $elapsed)
    }
    $Session.CurrentPage = $null
    $Session.PageStartedAt = $null
}

function Start-Session {
    param([string]$Page)

    $now = [datetime]::UtcNow
    $sessionId = [guid]::NewGuid().ToString("N")
    $session = @{
        StartedAt = $now
        EndedAt = $null
        CurrentPage = $Page
        PageStartedAt = $now
        PageTimes = @{
            "index.html" = 0.0
            "text.html" = 0.0
        }
        MessageId = $null
        Ended = $false
    }

    $session.MessageId = Send-TelegramMessage $session
    $sessions[$sessionId] = $session
    return @{
        message_id = [long]$session.MessageId
        started_at = [long]([datetimeoffset]$session.StartedAt).ToUnixTimeMilliseconds()
    }
}

function Handle-Event {
    param(
        [string]$SessionId,
        [string]$Page,
        [string]$Action
    )

    if (-not $sessions.ContainsKey($SessionId)) {
        throw "Сессия не найдена"
    }

    $session = $sessions[$SessionId]
    if ($session.Ended) {
        return
    }

    $now = [datetime]::UtcNow

    switch ($Action) {
        "switch" {
            if ($session.CurrentPage -ne $Page) {
                Finalize-CurrentPage $session $now
                $session.CurrentPage = $Page
                $session.PageStartedAt = $now
            }
        }
        "heartbeat" {
            if ($session.CurrentPage -eq $Page -and $session.PageStartedAt) {
                $elapsed = ($now - $session.PageStartedAt).TotalSeconds
                $session.PageTimes[$Page] += [Math]::Max(0, $elapsed)
                $session.PageStartedAt = $now
            }
        }
        "end" {
            Finalize-CurrentPage $session $now
            if ($Page -eq "continue") {
                Edit-TelegramMessage $session
            } else {
                $session.Ended = $true
                $session.EndedAt = $now
                Edit-TelegramMessage $session $true
            }
            return
        }
        default {
            throw "Неизвестное действие"
        }
    }

    Edit-TelegramMessage $session
}

function Send-Json {
    param(
        [System.Net.HttpListenerResponse]$Response,
        [int]$Status,
        [hashtable]$Payload
    )

    $body = [Text.Encoding]::UTF8.GetBytes(
        ($Payload | ConvertTo-Json -Compress -Depth 5)
    )
    $Response.StatusCode = $Status
    $Response.ContentType = "application/json; charset=utf-8"
    $Response.ContentLength64 = $body.Length
    $Response.OutputStream.Write($body, 0, $body.Length)
    $Response.Close()
}

function Get-ContentType {
    param([string]$Path)

    switch ([IO.Path]::GetExtension($Path).ToLowerInvariant()) {
        ".html" { return "text/html; charset=utf-8" }
        ".css" { return "text/css; charset=utf-8" }
        ".js" { return "application/javascript; charset=utf-8" }
        ".jpg" { return "image/jpeg" }
        ".jpeg" { return "image/jpeg" }
        ".png" { return "image/png" }
        default { return "application/octet-stream" }
    }
}

function Send-StaticFile {
    param(
        [System.Net.HttpListenerResponse]$Response,
        [string]$RequestPath
    )

    $relative = $RequestPath.TrimStart("/")
    if (-not $relative) {
        $relative = "index.html"
    }

    $fullPath = [IO.Path]::GetFullPath((Join-Path $root $relative))
    $rootWithSeparator = $root.TrimEnd("\") + "\"
    if (-not $fullPath.StartsWith($rootWithSeparator, [StringComparison]::OrdinalIgnoreCase)) {
        $Response.StatusCode = 403
        $Response.Close()
        return
    }

    if (-not (Test-Path $fullPath -PathType Leaf)) {
        $Response.StatusCode = 404
        $Response.Close()
        return
    }

    $body = [IO.File]::ReadAllBytes($fullPath)
    $Response.StatusCode = 200
    $Response.ContentType = Get-ContentType $fullPath
    $Response.ContentLength64 = $body.Length
    $Response.OutputStream.Write($body, 0, $body.Length)
    $Response.Close()
}

$listener = [System.Net.HttpListener]::new()
$listener.Prefixes.Add("http://127.0.0.1:8000/")
$listener.Start()
Write-Host "Сайт доступен на http://127.0.0.1:8000"

try {
    while ($listener.IsListening) {
        $context = $listener.GetContext()
        $request = $context.Request
        $response = $context.Response

        try {
            if ($request.HttpMethod -eq "POST") {
                $reader = [IO.StreamReader]::new(
                    $request.InputStream,
                    $request.ContentEncoding
                )
                $body = $reader.ReadToEnd()
                $reader.Close()
                $data = $body | ConvertFrom-Json

                if ($request.Url.AbsolutePath -eq "/api/start") {
                    $page = [string]$data.page
                    if ($page -notin @("index.html", "text.html")) {
                        throw "Недопустимая страница"
                    }
                    $tracking = Start-Session $page
                    Send-Json $response 200 $tracking
                } elseif ($request.Url.AbsolutePath -eq "/api/event") {
                    $state = $data.state
                    $page = [string]$data.page
                    $action = [string]$data.action

                    if (-not $state.message_id -or
                        -not $state.started_at -or
                        $page -notin @("index.html", "text.html", "continue") -or
                        $action -notin @("switch", "heartbeat", "end")) {
                        throw "Недопустимые данные события"
                    }

                    $session = @{
                        StartedAt = [datetimeoffset]::FromUnixTimeMilliseconds(
                            [long]$state.started_at
                        ).UtcDateTime
                        EndedAt = $null
                        PageTimes = @{
                            "index.html" = [double]$state.page_times.'index.html' / 1000
                            "text.html" = [double]$state.page_times.'text.html' / 1000
                        }
                        MessageId = [long]$state.message_id
                    }

                    $finished = $action -eq "end" -and $page -ne "continue"
                    if ($finished) {
                        $session.EndedAt = [datetime]::UtcNow
                    }

                    Edit-TelegramMessage $session $finished
                    Send-Json $response 200 @{ ok = $true }
                } else {
                    Send-Json $response 404 @{ error = "Маршрут не найден" }
                }
            } elseif ($request.HttpMethod -eq "GET") {
                Send-StaticFile $response $request.Url.AbsolutePath
            } else {
                $response.StatusCode = 405
                $response.Close()
            }
        } catch {
            Write-Host "Ошибка: $($_.Exception.Message)"
            if ($response.OutputStream.CanWrite) {
                Send-Json $response 500 @{ error = "Ошибка сервера" }
            }
        }
    }
} finally {
    $listener.Stop()
    $listener.Close()
}
